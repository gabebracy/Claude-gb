import type { Data, Note, Repeat, SyncMeta, Tag } from './types'

/** Row shapes of the `notes` / `tags` tables (see supabase/schema.sql). */
export interface RemoteNote {
  id: string; text: string; created_at: number; updated_at: number
  tag_ids: string[]; pinned: boolean; archived: boolean; done: boolean
  remind_at: number | null; repeat: Repeat | null; deleted_at: number | null
  synced_at?: string
}
export interface RemoteTag {
  id: string; name: string; keyword: string; color: string; parent_id: string | null
  updated_at: number; deleted_at: number | null; synced_at?: string
}

/** The network surface the engine needs. Implemented by Supabase, and by a fake in tests. */
export interface Remote {
  pullNotes(cursor: string | null): Promise<RemoteNote[]>
  pullTags(cursor: string | null): Promise<RemoteTag[]>
  pushNotes(rows: RemoteNote[]): Promise<void>
  pushTags(rows: RemoteTag[]): Promise<void>
}

export const noteToRow = (n: Note): RemoteNote => ({
  id: n.id, text: n.text, created_at: n.createdAt, updated_at: n.updatedAt, tag_ids: n.tagIds,
  pinned: n.pinned, archived: n.archived, done: n.done, remind_at: n.remindAt ?? null,
  repeat: n.repeat ?? null, deleted_at: null,
})
export const tagToRow = (t: Tag): RemoteTag => ({
  id: t.id, name: t.name, keyword: t.keyword, color: t.color, parent_id: t.parentId ?? null,
  updated_at: t.updatedAt ?? 0, deleted_at: null,
})
const noteTombstone = (id: string, at: number): RemoteNote => ({
  id, text: '', created_at: at, updated_at: at, tag_ids: [], pinned: false, archived: false,
  done: false, remind_at: null, repeat: null, deleted_at: at,
})
const tagTombstone = (id: string, at: number): RemoteTag => ({
  id, name: '', keyword: '', color: '', parent_id: null, updated_at: at, deleted_at: at,
})

const rowToNote = (r: RemoteNote, prev?: Note): Note => ({
  id: r.id, text: r.text, createdAt: r.created_at, updatedAt: r.updated_at, tagIds: r.tag_ids ?? [],
  pinned: r.pinned, archived: r.archived, done: r.done, remindAt: r.remind_at, repeat: r.repeat,
  // "Already announced" is per device; keep it only while it is the same reminder.
  notified: prev && (prev.remindAt ?? null) === r.remind_at ? prev.notified : false,
})
const rowToTag = (r: RemoteTag): Tag => ({
  id: r.id, name: r.name, keyword: r.keyword, color: r.color, parentId: r.parent_id, updatedAt: r.updated_at,
})

const maxCursor = (cur: string | null, rows: { synced_at?: string }[]) =>
  rows.reduce<string | null>((m, r) => (r.synced_at && (!m || r.synced_at > m) ? r.synced_at : m), cur)

/**
 * Last-write-wins merge of pulled rows into local data. Pure.
 * A remote record that wins is no longer dirty; a local one that wins stays dirty and gets pushed.
 */
export function applyRemote(d: Pick<Data, 'notes' | 'tags'> & { sync: SyncMeta }, notes: RemoteNote[], tags: RemoteTag[]) {
  const sync: SyncMeta = { ...d.sync, dirty: { ...d.sync.dirty }, deleted: { ...d.sync.deleted } }
  const noteMap = new Map(d.notes.map((n) => [n.id, n]))
  const tagMap = new Map(d.tags.map((t) => [t.id, t]))
  const removedTags = new Set<string>()

  for (const r of tags) {
    const local = tagMap.get(r.id)
    const localAt = local?.updatedAt ?? (sync.deleted[r.id]?.at ?? -1)
    if (r.updated_at < localAt || (local && r.updated_at === localAt)) continue // local is newer or identical
    if (!local && sync.deleted[r.id] && r.updated_at <= sync.deleted[r.id].at) continue // we deleted it later
    delete sync.dirty[r.id]
    delete sync.deleted[r.id]
    if (r.deleted_at) { tagMap.delete(r.id); removedTags.add(r.id) } else tagMap.set(r.id, rowToTag(r))
  }
  for (const r of notes) {
    const local = noteMap.get(r.id)
    const localAt = local?.updatedAt ?? (sync.deleted[r.id]?.at ?? -1)
    if (r.updated_at < localAt || (local && r.updated_at === localAt)) continue
    if (!local && sync.deleted[r.id] && r.updated_at <= sync.deleted[r.id].at) continue
    delete sync.dirty[r.id]
    delete sync.deleted[r.id]
    if (r.deleted_at) noteMap.delete(r.id); else noteMap.set(r.id, rowToNote(r, local))
  }
  let outNotes = [...noteMap.values()]
  if (removedTags.size) {
    outNotes = outNotes.map((n) => (n.tagIds.some((t) => removedTags.has(t)) ? { ...n, tagIds: n.tagIds.filter((t) => !removedTags.has(t)) } : n))
  }
  outNotes.sort((a, b) => b.createdAt - a.createdAt)
  return { notes: outNotes, tags: [...tagMap.values()], sync }
}

export interface Store {
  get(): Data
  applySynced(next: Pick<Data, 'notes' | 'tags'> & { sync: SyncMeta }): void
  setSyncMeta(p: Partial<SyncMeta>): void
}

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))

/** One full cycle: pull remote changes, merge, then push what is still dirty. */
export async function syncOnce(remote: Remote, store: Store): Promise<void> {
  // 1. pull (tags first so notes never reference a missing tag)
  const [rn, rt] = await Promise.all([remote.pullNotes(store.get().sync.cursorNotes), remote.pullTags(store.get().sync.cursorTags)])
  {
    const d = store.get()
    const merged = applyRemote(d, rn, rt)
    merged.sync.cursorNotes = maxCursor(d.sync.cursorNotes, rn)
    merged.sync.cursorTags = maxCursor(d.sync.cursorTags, rt)
    store.applySynced(merged)
  }

  // 2. push
  const d = store.get()
  const notes = d.notes.filter((n) => d.sync.dirty[n.id] === 'note')
  const tags = d.tags.filter((t) => d.sync.dirty[t.id] === 'tag')
  const gone = Object.entries(d.sync.deleted)
  const noteRows = [...notes.map(noteToRow), ...gone.filter(([, v]) => v.kind === 'note').map(([id, v]) => noteTombstone(id, v.at))]
  const tagRows = [...tags.map(tagToRow), ...gone.filter(([, v]) => v.kind === 'tag').map(([id, v]) => tagTombstone(id, v.at))]
  // tags before notes
  for (const c of chunk(tagRows, 200)) await remote.pushTags(c)
  for (const c of chunk(noteRows, 200)) await remote.pushNotes(c)

  // 3. clear only what has not changed again while we were uploading
  const now = store.get()
  const dirty = { ...now.sync.dirty }
  const deleted = { ...now.sync.deleted }
  const sentNote = new Map(notes.map((n) => [n.id, n.updatedAt]))
  const sentTag = new Map(tags.map((t) => [t.id, t.updatedAt ?? 0]))
  for (const n of now.notes) if (sentNote.get(n.id) === n.updatedAt) delete dirty[n.id]
  for (const t of now.tags) if (sentTag.get(t.id) === (t.updatedAt ?? 0)) delete dirty[t.id]
  for (const [id, v] of gone) if (now.sync.deleted[id]?.at === v.at) delete deleted[id]
  store.setSyncMeta({ dirty, deleted })
}
