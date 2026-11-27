import { useState } from 'react'
import type { Note, Tag } from '../types'
import { actions } from '../store'
import { describeRepeat, extractUrls } from '../parse'

const fmt = (t: number) =>
  new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<>"')]+)/g)
  return <>{parts.map((p, i) => (/^https?:\/\//.test(p)
    ? <a key={i} href={p} target="_blank" rel="noreferrer noopener">{p}</a> : <span key={i}>{p}</span>))}</>
}

export default function NoteCard({ note, tags, allTags }: { note: Note; tags: Tag[]; allTags: Tag[] }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(note.text)
  const [menu, setMenu] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const urls = extractUrls(note.text)

  const save = () => { const t = text.trim(); if (t) actions.editNote(note.id, t); else setText(note.text); setEditing(false) }

  return (
    <article className={`note${note.pinned ? ' pinned' : ''}${note.done ? ' done' : ''}`}>
      <div className="note-body">
        {note.remindAt && (
          <button className="check" aria-label={note.done ? 'Mark not done' : 'Mark done'} onClick={() => actions.toggleDone(note)}>
            {note.done ? '✓' : ''}
          </button>
        )}
        <div className="grow">
          {editing ? (
            <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} onBlur={save}
              onKeyDown={(e) => { if (e.key === 'Escape') { setText(note.text); setEditing(false) } if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save() }} />
          ) : (
            <p className="text" onDoubleClick={() => setEditing(true)}><Linkified text={note.text} /></p>
          )}
          {urls.length > 0 && !editing && (
            <div className="links">{urls.map((u) => { let host = u; try { host = new URL(u).hostname.replace(/^www\./, '') } catch { /* keep raw */ }
              return <a key={u} className="linkcard" href={u} target="_blank" rel="noreferrer noopener">↗ {host}</a> })}</div>
          )}
          <div className="meta">
            <span>{fmt(note.createdAt)}</span>
            {note.remindAt && (
              <span className={`badge${!note.done && note.remindAt < Date.now() ? ' overdue' : ''}`}>
                ⏰ {fmt(note.remindAt)}{note.repeat ? ` · ${describeRepeat(note.repeat)}` : ''}
              </span>
            )}
            {tags.map((t) => <span key={t.id} className="chip" style={{ '--c': t.color } as React.CSSProperties}>{t.name}</span>)}
          </div>
        </div>
        <button className="kebab" aria-label="Note actions" onClick={() => { setMenu(!menu); setConfirm(false) }}>⋯</button>
      </div>
      {menu && (
        <div className="menu" role="menu">
          <button onClick={() => { actions.togglePin(note); setMenu(false) }}>{note.pinned ? 'Unpin' : 'Pin'}</button>
          <button onClick={() => { setEditing(true); setMenu(false) }}>Edit</button>
          <button onClick={() => { actions.toggleArchive(note); setMenu(false) }}>{note.archived ? 'Restore' : 'Archive'}</button>
          {note.remindAt && <button onClick={() => { actions.setReminder(note.id, null); setMenu(false) }}>Not a reminder</button>}
          <div className="menu-tags">
            {allTags.map((t) => {
              const on = note.tagIds.includes(t.id)
              return <button key={t.id} className={`chip${on ? '' : ' off'}`} style={{ '--c': t.color } as React.CSSProperties}
                onClick={() => actions.setNoteTags(note.id, on ? note.tagIds.filter((x) => x !== t.id) : [...note.tagIds, t.id])}>{t.name}</button>
            })}
          </div>
          {confirm
            ? <button className="danger" onClick={() => actions.deleteNote(note.id)}>Delete for good?</button>
            : <button className="danger" onClick={() => setConfirm(true)}>Delete</button>}
        </div>
      )}
    </article>
  )
}
