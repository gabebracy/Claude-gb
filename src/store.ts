import { useSyncExternalStore } from 'react'
import type { Data, Note, Settings, SyncMeta, Tag } from './types'
import { nextOccurrence, type ParsedCapture } from './parse'

// Storage key keeps its original name on purpose: renaming it would orphan every device's saved notes.
const KEY = 'mindchuk.v1'
export const COLORS = ['#fbbf24', '#34c759', '#60a5fa', '#f472b6', '#a78bfa', '#fb923c', '#2dd4bf', '#f87171']
export const uid = () => crypto.randomUUID()

const emptySync = (): SyncMeta => ({ userId: null, cursorNotes: null, cursorTags: null, dirty: {}, deleted: {} })

const defaults = (): Data => {
  const now = Date.now()
  const mk = (name: string, keyword: string, i: number): Tag => ({ id: uid(), name, keyword, color: COLORS[i], updatedAt: now })
  return {
    notes: [],
    tags: [mk('Ideas', 'ideas', 0), mk('To-do', 'todo', 1), mk('Read', 'read', 2)],
    settings: { theme: 'black', inkShade: 'light', swipeLeft: 'archive' },
    boards: {},
    sync: emptySync(),
  }
}

function load(): Data {
  const d = defaults()
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const p = JSON.parse(raw)
      const out: Data = { ...d, ...p, sync: { ...emptySync(), ...p.sync } }
      // Data saved before sync existed: treat everything as not yet uploaded.
      if (!p.sync) for (const n of out.notes) out.sync.dirty[n.id] = 'note'
      if (!p.sync) for (const t of out.tags) out.sync.dirty[t.id] = 'tag'
      return out
    }
  } catch { /* private window or corrupt data: start fresh */ }
  // Fresh install: the default tags are real records and should sync like any other.
  for (const t of d.tags) d.sync.dirty[t.id] = 'tag'
  return d
}

let data: Data = load()
const listeners = new Set<() => void>()
function commit(next: Data) {
  data = next
  try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* quota/private: keep in memory */ }
  listeners.forEach((l) => l())
}
export const getData = () => data
export const subscribeStore = (l: () => void) => (listeners.add(l), () => { listeners.delete(l) })
export const useData = () => useSyncExternalStore(subscribeStore, getData)

// Sync across tabs.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === KEY) { data = load(); listeners.forEach((l) => l()) } })
}

const withDirty = (s: SyncMeta, kind: 'note' | 'tag', ids: string[]): SyncMeta => {
  if (!ids.length) return s
  const dirty = { ...s.dirty }
  const deleted = { ...s.deleted }
  for (const id of ids) { dirty[id] = kind; delete deleted[id] }
  return { ...s, dirty, deleted }
}
const withDeleted = (s: SyncMeta, kind: 'note' | 'tag', id: string, at: number): SyncMeta => {
  const dirty = { ...s.dirty }
  delete dirty[id]
  return { ...s, dirty, deleted: { ...s.deleted, [id]: { kind, at } } }
}

const patchNote = (id: string, p: Partial<Note>) =>
  commit({
    ...data,
    notes: data.notes.map((n) => (n.id === id ? { ...n, ...p, updatedAt: Date.now() } : n)),
    sync: withDirty(data.sync, 'note', [id]),
  })

export const actions = {
  addNote(p: ParsedCapture & { pin?: boolean }) {
    const now = Date.now()
    const note: Note = {
      id: uid(), text: p.text, createdAt: now, updatedAt: now, tagIds: p.tagIds,
      pinned: !!p.pin, archived: false, done: false, remindAt: p.remindAt, repeat: p.repeat, notified: false,
    }
    commit({ ...data, notes: [note, ...data.notes], sync: withDirty(data.sync, 'note', [note.id]) })
    return note
  },
  editNote: (id: string, text: string) => patchNote(id, { text }),
  togglePin: (n: Note) => patchNote(n.id, { pinned: !n.pinned }),
  toggleArchive: (n: Note) => patchNote(n.id, { archived: !n.archived, pinned: false }),
  toggleDone(n: Note) {
    if (!n.done && n.repeat && n.remindAt) {
      return patchNote(n.id, { remindAt: nextOccurrence(n.remindAt, n.repeat), notified: false })
    }
    patchNote(n.id, { done: !n.done })
  },
  setReminder: (id: string, remindAt: number | null) =>
    patchNote(id, { remindAt, notified: false, ...(remindAt ? {} : { repeat: null, done: false }) }),
  /** Local-only bookkeeping: each device announces a reminder itself, so this must not sync. */
  markNotified: (id: string) =>
    commit({ ...data, notes: data.notes.map((n) => (n.id === id ? { ...n, notified: true } : n)) }),
  setNoteTags: (id: string, tagIds: string[]) => patchNote(id, { tagIds }),
  deleteNote(id: string) {
    commit({ ...data, notes: data.notes.filter((n) => n.id !== id), sync: withDeleted(data.sync, 'note', id, Date.now()) })
  },

  addTag(name: string, keyword?: string): Tag | string {
    const clean = name.trim().replace(/^#/, '')
    if (!/^[\p{L}\p{N}][\p{L}\p{N}_ -]*$/u.test(clean)) return 'Give the tag a name (letters and numbers).'
    if (data.tags.some((t) => t.name.toLowerCase() === clean.toLowerCase())) return 'That tag is already here. Try another name.'
    const tag: Tag = {
      id: uid(), name: clean, color: COLORS[data.tags.length % COLORS.length], updatedAt: Date.now(),
      keyword: (keyword || clean).trim().toLowerCase().replace(/\s+/g, ''),
    }
    commit({ ...data, tags: [...data.tags, tag], sync: withDirty(data.sync, 'tag', [tag.id]) })
    return tag
  },
  updateTag: (id: string, p: Partial<Tag>) =>
    commit({
      ...data,
      tags: data.tags.map((t) => (t.id === id ? { ...t, ...p, updatedAt: Date.now() } : t)),
      sync: withDirty(data.sync, 'tag', [id]),
    }),
  deleteTag(id: string) {
    const now = Date.now()
    const touchedNotes = data.notes.filter((n) => n.tagIds.includes(id)).map((n) => n.id)
    const touchedTags = data.tags.filter((t) => t.parentId === id).map((t) => t.id)
    let sync = withDeleted(data.sync, 'tag', id, now)
    sync = withDirty(sync, 'note', touchedNotes)
    sync = withDirty(sync, 'tag', touchedTags)
    commit({
      ...data,
      tags: data.tags.filter((t) => t.id !== id).map((t) => (t.parentId === id ? { ...t, parentId: null, updatedAt: now } : t)),
      notes: data.notes.map((n) => (n.tagIds.includes(id) ? { ...n, tagIds: n.tagIds.filter((x) => x !== id), updatedAt: now } : n)),
      sync,
    })
  },
  setSettings: (p: Partial<Settings>) => commit({ ...data, settings: { ...data.settings, ...p } }),
  setBoard: (key: string, cols: Record<string, string[]>) => commit({ ...data, boards: { ...data.boards, [key]: cols } }),

  /** Used by the sync engine. Replaces content without marking anything dirty. */
  applySynced: (next: Pick<Data, 'notes' | 'tags'> & { sync: SyncMeta }) => commit({ ...data, ...next }),
  setSyncMeta: (p: Partial<SyncMeta>) => commit({ ...data, sync: { ...data.sync, ...p } }),
  /** New login on this device: everything local needs uploading and old cursors are meaningless. */
  resetSyncFor(userId: string) {
    const dirty: SyncMeta['dirty'] = {}
    for (const n of data.notes) dirty[n.id] = 'note'
    for (const t of data.tags) dirty[t.id] = 'tag'
    commit({ ...data, sync: { userId, cursorNotes: null, cursorTags: null, dirty, deleted: {} } })
  },

  exportJson() {
    const { sync: _sync, ...rest } = data
    return JSON.stringify(rest, null, 2)
  },
  importJson(json: string): string | null {
    try {
      const d = JSON.parse(json)
      if (!Array.isArray(d.notes) || !Array.isArray(d.tags)) return 'That file is not a Notable export.'
      // Merge by id (never drop what is already here), and stamp imports as fresh edits.
      const now = Date.now()
      const impNotes = (d.notes as Note[]).map((n) => ({ ...n, updatedAt: now }))
      const impTags = (d.tags as Tag[]).map((t) => ({ ...t, updatedAt: now }))
      const noteIds = new Set(impNotes.map((n) => n.id)), tagIds = new Set(impTags.map((t) => t.id))
      const next: Data = {
        ...data,
        notes: [...impNotes, ...data.notes.filter((n) => !noteIds.has(n.id))],
        tags: [...impTags, ...data.tags.filter((t) => !tagIds.has(t.id))],
        sync: { ...data.sync, dirty: { ...data.sync.dirty } },
      }
      for (const n of impNotes) next.sync.dirty[n.id] = 'note'
      for (const t of impTags) next.sync.dirty[t.id] = 'tag'
      commit(next)
      return null
    } catch { return 'Could not read that file.' }
  },
}
