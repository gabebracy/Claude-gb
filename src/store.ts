import { useSyncExternalStore } from 'react'
import type { Data, Note, Settings, Tag } from './types'
import { nextOccurrence, type ParsedCapture } from './parse'

const KEY = 'mindchuk.v1'
export const COLORS = ['#fbbf24', '#34c759', '#60a5fa', '#f472b6', '#a78bfa', '#fb923c', '#2dd4bf', '#f87171']
export const uid = () => crypto.randomUUID()

const defaults = (): Data => ({
  notes: [],
  tags: [
    { id: uid(), name: 'Ideas', keyword: 'ideas', color: COLORS[0] },
    { id: uid(), name: 'To-do', keyword: 'todo', color: COLORS[1] },
    { id: uid(), name: 'Read', keyword: 'read', color: COLORS[2] },
  ],
  settings: { theme: 'black', inkShade: 'light', swipeLeft: 'archive' },
  boards: {},
})

function load(): Data {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...defaults(), ...JSON.parse(raw) }
  } catch { /* private window or corrupt data: start fresh */ }
  return defaults()
}

let data: Data = load()
const listeners = new Set<() => void>()
function commit(next: Data) {
  data = next
  try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* quota/private: keep in memory */ }
  listeners.forEach((l) => l())
}
export const useData = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => data)

// Sync across tabs.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === KEY) { data = load(); listeners.forEach((l) => l()) } })
}

const patchNote = (id: string, p: Partial<Note>) =>
  commit({ ...data, notes: data.notes.map((n) => (n.id === id ? { ...n, ...p, updatedAt: Date.now() } : n)) })

export const actions = {
  addNote(p: ParsedCapture & { pin?: boolean }) {
    const now = Date.now()
    const note: Note = {
      id: uid(), text: p.text, createdAt: now, updatedAt: now, tagIds: p.tagIds,
      pinned: !!p.pin, archived: false, done: false, remindAt: p.remindAt, repeat: p.repeat, notified: false,
    }
    commit({ ...data, notes: [note, ...data.notes] })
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
  markNotified: (id: string) => patchNote(id, { notified: true }),
  setNoteTags: (id: string, tagIds: string[]) => patchNote(id, { tagIds }),
  deleteNote: (id: string) => commit({ ...data, notes: data.notes.filter((n) => n.id !== id) }),

  addTag(name: string, keyword?: string): Tag | string {
    const clean = name.trim().replace(/^#/, '')
    if (!/^[\p{L}\p{N}][\p{L}\p{N}_ -]*$/u.test(clean)) return 'Give the tag a name (letters and numbers).'
    if (data.tags.some((t) => t.name.toLowerCase() === clean.toLowerCase())) return 'That tag is already here. Try another name.'
    const tag: Tag = {
      id: uid(), name: clean, color: COLORS[data.tags.length % COLORS.length],
      keyword: (keyword || clean).trim().toLowerCase().replace(/\s+/g, ''),
    }
    commit({ ...data, tags: [...data.tags, tag] })
    return tag
  },
  updateTag: (id: string, p: Partial<Tag>) =>
    commit({ ...data, tags: data.tags.map((t) => (t.id === id ? { ...t, ...p } : t)) }),
  deleteTag: (id: string) =>
    commit({
      ...data,
      tags: data.tags.filter((t) => t.id !== id).map((t) => (t.parentId === id ? { ...t, parentId: null } : t)),
      notes: data.notes.map((n) => ({ ...n, tagIds: n.tagIds.filter((x) => x !== id) })),
    }),
  setSettings: (p: Partial<Settings>) => commit({ ...data, settings: { ...data.settings, ...p } }),
  setBoard: (key: string, cols: Record<string, string[]>) => commit({ ...data, boards: { ...data.boards, [key]: cols } }),

  exportJson: () => JSON.stringify(data, null, 2),
  importJson(json: string): string | null {
    try {
      const d = JSON.parse(json)
      if (!Array.isArray(d.notes) || !Array.isArray(d.tags)) return 'That file is not a MindChuk export.'
      commit({ ...defaults(), ...d })
      return null
    } catch { return 'Could not read that file.' }
  },
}
