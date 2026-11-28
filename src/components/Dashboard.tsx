import { useEffect, useMemo, useRef, useState } from 'react'
import { actions, useData } from '../store'
import Composer from './Composer'
import NoteCard from './NoteCard'
import Kanban from './Kanban'
import SyncPanel from './SyncPanel'
import { useSyncStatus } from '../sync'
import { useDrawerSwipe } from '../swipe'

type View = 'feed' | 'reminders' | 'archive' | 'board'

export default function Dashboard() {
  const { notes, tags, settings } = useData()
  const [view, setView] = useState<View>('feed')
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [boardTags, setBoardTags] = useState<string[]>([])
  const [q, setQ] = useState('')
  const [newTag, setNewTag] = useState('')
  const [err, setErr] = useState('')
  const [nav, setNav] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [syncOpen, setSyncOpen] = useState(false)
  const sync = useSyncStatus()

  useDrawerSwipe(nav, setNav)
  useEffect(() => {
    if (!nav) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNav(false) }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [nav])

  // In-app reminder notifications while the tab is open.
  useEffect(() => {
    const tick = () => {
      const now = Date.now()
      for (const n of notes) {
        if (n.remindAt && !n.done && !n.notified && n.remindAt <= now && now - n.remindAt < 6 * 3600e3) {
          actions.markNotified(n.id)
          if ('Notification' in window && Notification.permission === 'granted') new Notification('Notable', { body: n.text })
        }
      }
    }
    tick()
    const id = setInterval(tick, 15000)
    return () => clearInterval(id)
  }, [notes])

  const tagById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags])
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return notes
      .filter((n) => (view === 'archive' ? n.archived : !n.archived))
      .filter((n) => (view === 'reminders' ? !!n.remindAt : true))
      .filter((n) => (activeTag ? n.tagIds.includes(activeTag) : true))
      .filter((n) => !needle || n.text.toLowerCase().includes(needle) ||
        new Date(n.createdAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }).toLowerCase().includes(needle) ||
        n.tagIds.some((id) => tagById.get(id)?.name.toLowerCase().includes(needle)))
      .sort((a, b) => view === 'reminders'
        ? Number(a.done) - Number(b.done) || (a.remindAt ?? 0) - (b.remindAt ?? 0)
        : Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt)
  }, [notes, view, activeTag, q, tagById])

  const addTag = () => {
    if (!newTag.trim()) return
    const r = actions.addTag(newTag)
    if (typeof r === 'string') setErr(r); else { setErr(''); setNewTag('') }
  }
  const go = (v: View, tag: string | null = null) => { setView(v); setActiveTag(tag); setNav(false) }
  const toggleBoardTag = (id: string) => setBoardTags((b) => (b.includes(id) ? b.filter((x) => x !== id) : [...b, id]))

  const download = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([actions.exportJson()], { type: 'application/json' }))
    a.download = `notable-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const onImport = async (f?: File) => { if (!f) return; const e = actions.importJson(await f.text()); if (e) alert(e) }

  const rootTags = tags.filter((t) => !t.parentId)
  const TagRow = ({ t, depth = 0 }: { t: typeof tags[number]; depth?: number }) => (
    <>
      <div className={`tagrow${view !== 'board' && activeTag === t.id ? ' active' : ''}`} style={{ paddingLeft: 12 + depth * 14 }}>
        {view === 'board'
          ? <label><input type="checkbox" checked={boardTags.includes(t.id)} onChange={() => toggleBoardTag(t.id)} /> <i style={{ background: t.color }} />{t.name}</label>
          : <button onClick={() => go('feed', t.id)}><i style={{ background: t.color }} />{t.name}<small>{notes.filter((n) => !n.archived && n.tagIds.includes(t.id)).length}</small></button>}
        <button className="x" aria-label={`Delete tag ${t.name}`} title="Delete tag"
          onClick={() => { if (confirm(`Delete the tag “${t.name}”? Notes are kept.`)) actions.deleteTag(t.id) }}>×</button>
      </div>
      {tags.filter((c) => c.parentId === t.id).map((c) => <TagRow key={c.id} t={c} depth={depth + 1} />)}
    </>
  )

  return (
    <div className="app">
      <button className="burger" aria-label="Open menu" aria-expanded={nav} onClick={() => setNav(true)}>☰</button>
      {nav && <div className="scrim" aria-hidden="true" onClick={() => setNav(false)} />}
      <aside className={nav ? 'open' : ''}>
        <div className="side-head"><span className="wordmark">Notable</span><button className="navclose" aria-label="Hide sidebar" onClick={() => setNav(false)}>‹</button></div>
        <nav>
          {([['feed', 'Feed'], ['reminders', 'Reminders'], ['board', 'Board'], ['archive', 'Archive']] as [View, string][]).map(([v, label]) => (
            <button key={v} className={view === v && !activeTag ? 'active' : ''} onClick={() => go(v)}>
              {label}{v === 'reminders' && <small>{notes.filter((n) => n.remindAt && !n.done && !n.archived).length || ''}</small>}
            </button>
          ))}
        </nav>
        <h5>Tags</h5>
        {rootTags.length === 0 && <p className="empty-s">No tags yet. Make one below.</p>}
        {rootTags.map((t) => <TagRow key={t.id} t={t} />)}
        <div className="addtag">
          <input value={newTag} placeholder="New tag" onChange={(e) => setNewTag(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTag()} />
          <button onClick={addTag} aria-label="Add tag">+</button>
        </div>
        {err && <p className="err">{err}</p>}
        <p className="empty-s">Start a note with a tag’s name, or put #tag anywhere in it, to file it automatically.</p>
        <div className="foot">
          <button onClick={() => actions.setSettings({ theme: settings.theme === 'black' ? 'ink' : 'black' })}>Look: {settings.theme === 'black' ? 'Black' : 'Ink'}</button>
          {settings.theme === 'ink' && <button onClick={() => actions.setSettings({ inkShade: settings.inkShade === 'light' ? 'dark' : 'light' })}>Shade: {settings.inkShade}</button>}
          <button onClick={() => setSyncOpen(true)}>{sync.state === 'syncing' ? 'Sync…' : sync.state === 'error' ? 'Sync ⚠' : sync.email ? 'Sync ✓' : 'Sync'}</button>
          <button onClick={download}>Export</button>
          <button onClick={() => fileRef.current?.click()}>Import</button>
          <span className="empty-s" style={{ width: '100%', margin: 0 }}>build {__BUILD__}</span>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
        </div>
      </aside>
      <main>
        {view !== 'board' && view !== 'archive' && <Composer activeTagId={activeTag} />}
        <div className="searchbar">
          <input type="search" value={q} placeholder="Search by text, tag or date…" onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          {activeTag && <button className="chip" style={{ '--c': tagById.get(activeTag)?.color } as React.CSSProperties} onClick={() => setActiveTag(null)}>{tagById.get(activeTag)?.name} ×</button>}
        </div>
        {view === 'board' ? (
          boardTags.length < 2
            ? <p className="empty">Pick two or more tags in the sidebar to compare them side by side.</p>
            : <Kanban tags={boardTags.map((id) => tagById.get(id)!).filter(Boolean)} notes={filtered} />
        ) : filtered.length === 0 ? (
          <p className="empty">{q ? 'No notes match that search.' : view === 'archive' ? 'Nothing archived yet.' : view === 'reminders' ? 'No reminders yet. Try “remind me to follow up with Dana on Friday at 10am”.' : 'Nothing here yet. What’s on your mind?'}</p>
        ) : (
          <div className="feed">{filtered.map((n) => <NoteCard key={n.id} note={n} allTags={tags} tags={n.tagIds.map((id) => tagById.get(id)).filter(Boolean) as typeof tags} />)}</div>
        )}
      </main>
      {syncOpen && <SyncPanel onClose={() => setSyncOpen(false)} />}
    </div>
  )
}
