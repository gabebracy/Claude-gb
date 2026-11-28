import { describe, it, expect } from 'vitest'
import { syncOnce, noteToRow, type Remote, type RemoteNote, type RemoteTag, type Store } from './syncCore'
import type { Data, Note, Tag } from './types'

/** In-memory stand-in for Supabase: server-stamped synced_at and the stale-write guard trigger. */
function fakeServer() {
  let clock = 0
  const notes = new Map<string, RemoteNote>(), tags = new Map<string, RemoteTag>()
  const stamp = () => String(++clock).padStart(8, '0')
  const upsert = <T extends { id: string; updated_at: number }>(m: Map<string, T>, rows: T[]) => {
    for (const r of rows) {
      const old = m.get(r.id)
      if (old && r.updated_at < old.updated_at) continue // guard trigger: ignore stale writes
      m.set(r.id, { ...r, synced_at: stamp() })
    }
  }
  const since = <T extends { synced_at?: string }>(m: Map<string, T>, c: string | null) =>
    [...m.values()].filter((r) => !c || r.synced_at! >= c).sort((a, b) => a.synced_at!.localeCompare(b.synced_at!))
  const remote: Remote = {
    pullNotes: async (c) => since(notes, c), pullTags: async (c) => since(tags, c),
    pushNotes: async (r) => upsert(notes, r), pushTags: async (r) => upsert(tags, r),
  }
  return { remote, notes, tags }
}

function device(now: () => number) {
  const d: Data = { notes: [], tags: [], settings: { theme: 'black', inkShade: 'light', swipeLeft: 'archive' }, boards: {},
    sync: { userId: 'u', cursorNotes: null, cursorTags: null, dirty: {}, deleted: {} } }
  const store: Store = {
    get: () => d,
    applySynced: (n) => { d.notes = n.notes; d.tags = n.tags; d.sync = n.sync },
    setSyncMeta: (p) => { d.sync = { ...d.sync, ...p } },
  }
  const ops = {
    add(id: string, text: string, tagIds: string[] = []) {
      const t = now(); d.notes.unshift({ id, text, createdAt: t, updatedAt: t, tagIds, pinned: false, archived: false, done: false })
      d.sync.dirty[id] = 'note'
    },
    edit(id: string, p: Partial<Note>) {
      d.notes = d.notes.map((n) => (n.id === id ? { ...n, ...p, updatedAt: now() } : n)); d.sync.dirty[id] = 'note'
    },
    del(id: string) { d.notes = d.notes.filter((n) => n.id !== id); delete d.sync.dirty[id]; d.sync.deleted[id] = { kind: 'note', at: now() } },
    addTag(id: string, name: string) { const tag: Tag = { id, name, keyword: name, color: '#fff', updatedAt: now() }; d.tags.push(tag); d.sync.dirty[id] = 'tag' },
  }
  return { d, store, ops }
}

let t = 1000
const tick = () => ++t

describe('sync', () => {
  it('propagates add, edit and delete between two devices', async () => {
    const s = fakeServer(), a = device(tick), b = device(tick)
    a.ops.add('n1', 'hello'); a.ops.add('n2', 'second')
    await syncOnce(s.remote, a.store); await syncOnce(s.remote, b.store)
    expect(b.d.notes.map((n) => n.text).sort()).toEqual(['hello', 'second'])
    expect(a.d.sync.dirty).toEqual({})

    b.ops.edit('n1', { text: 'hello (edited)', pinned: true })
    await syncOnce(s.remote, b.store); await syncOnce(s.remote, a.store)
    expect(a.d.notes.find((n) => n.id === 'n1')).toMatchObject({ text: 'hello (edited)', pinned: true })

    a.ops.del('n2')
    await syncOnce(s.remote, a.store); await syncOnce(s.remote, b.store)
    expect(b.d.notes.map((n) => n.id)).toEqual(['n1'])
    expect(a.d.sync.deleted).toEqual({})
  })

  it('last write wins on conflicting edits, regardless of sync order', async () => {
    const s = fakeServer(), a = device(tick), b = device(tick)
    a.ops.add('n', 'base'); await syncOnce(s.remote, a.store); await syncOnce(s.remote, b.store)
    a.ops.edit('n', { text: 'from A' })   // earlier
    b.ops.edit('n', { text: 'from B' })   // later -> should win
    await syncOnce(s.remote, b.store)
    await syncOnce(s.remote, a.store)     // A pulls B's newer edit, drops its own
    await syncOnce(s.remote, b.store)
    expect(a.d.notes[0].text).toBe('from B'); expect(b.d.notes[0].text).toBe('from B')
    expect(s.notes.get('n')!.text).toBe('from B')
  })

  it('a stale push cannot overwrite a newer server row', async () => {
    const s = fakeServer(), a = device(tick)
    a.ops.add('n', 'old'); const old = noteToRow(a.d.notes[0])
    s.notes.set('n', { ...old, text: 'newer', updated_at: old.updated_at + 50, synced_at: '1' })
    await s.remote.pushNotes([old])
    expect(s.notes.get('n')!.text).toBe('newer')
  })

  it('edit after a remote delete resurrects; delete after a remote edit stays deleted', async () => {
    const s = fakeServer(), a = device(tick), b = device(tick)
    a.ops.add('x', 'x'); await syncOnce(s.remote, a.store); await syncOnce(s.remote, b.store)
    a.ops.del('x'); b.ops.edit('x', { text: 'x2' })   // B edits later than A's delete
    await syncOnce(s.remote, a.store); await syncOnce(s.remote, b.store); await syncOnce(s.remote, a.store)
    expect(a.d.notes[0]?.text).toBe('x2')

    b.ops.edit('x', { text: 'x3' }); a.ops.del('x')   // A deletes later
    await syncOnce(s.remote, b.store); await syncOnce(s.remote, a.store); await syncOnce(s.remote, b.store)
    expect(a.d.notes).toHaveLength(0); expect(b.d.notes).toHaveLength(0)
  })

  it('removing a tag elsewhere strips it from notes here', async () => {
    const s = fakeServer(), a = device(tick), b = device(tick)
    a.ops.addTag('tg', 'Ideas'); a.ops.add('n', 'idea', ['tg'])
    await syncOnce(s.remote, a.store); await syncOnce(s.remote, b.store)
    expect(b.d.notes[0].tagIds).toEqual(['tg'])
    // B deletes the tag (and strips it from the note, as the store does)
    b.d.tags = []; b.d.sync.deleted['tg'] = { kind: 'tag', at: tick() }
    b.ops.edit('n', { tagIds: [] })
    await syncOnce(s.remote, b.store); await syncOnce(s.remote, a.store)
    expect(a.d.tags).toHaveLength(0); expect(a.d.notes[0].tagIds).toEqual([])
  })

  it('keeps the per-device notified flag only for the same reminder', async () => {
    const s = fakeServer(), a = device(tick), b = device(tick)
    a.ops.add('r', 'ring'); a.ops.edit('r', { remindAt: 5000 })
    await syncOnce(s.remote, a.store); await syncOnce(s.remote, b.store)
    b.d.notes[0].notified = true
    a.ops.edit('r', { pinned: true }); await syncOnce(s.remote, a.store); await syncOnce(s.remote, b.store)
    expect(b.d.notes[0].notified).toBe(true)
    a.ops.edit('r', { remindAt: 9000 }); await syncOnce(s.remote, a.store); await syncOnce(s.remote, b.store)
    expect(b.d.notes[0].notified).toBe(false)
  })

  it('does not lose an edit made while a push is in flight', async () => {
    const s = fakeServer(), a = device(tick)
    a.ops.add('n', 'v1')
    const slow: Remote = { ...s.remote, pushNotes: async (r) => { await s.remote.pushNotes(r); a.ops.edit('n', { text: 'v2' }) } }
    await syncOnce(slow, a.store)
    expect(a.d.sync.dirty['n']).toBe('note')       // still dirty
    await syncOnce(s.remote, a.store)
    expect(s.notes.get('n')!.text).toBe('v2')
  })
})
