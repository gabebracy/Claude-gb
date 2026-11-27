import { useState } from 'react'
import type { Note, Tag } from '../types'
import { actions, useData } from '../store'

/** Notes as cards in one column per chosen tag. Dragging moves a note between tags. */
export default function Kanban({ tags, notes }: { tags: Tag[]; notes: Note[] }) {
  const { boards } = useData()
  const [over, setOver] = useState<string | null>(null)
  const key = tags.map((t) => t.id).sort().join('|')
  const order = boards[key] ?? {}
  const colNotes = (t: Tag) => {
    const list = notes.filter((n) => n.tagIds.includes(t.id))
    const o = order[t.id] ?? []
    return [...list].sort((a, b) => {
      const ia = o.indexOf(a.id), ib = o.indexOf(b.id)
      return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib)
    })
  }

  const drop = (target: Tag, e: React.DragEvent) => {
    e.preventDefault(); setOver(null)
    const id = e.dataTransfer.getData('text/plain')
    const n = notes.find((x) => x.id === id)
    if (!n) return
    const ids = tags.map((t) => t.id)
    const nextTags = [...n.tagIds.filter((x) => !ids.includes(x)), target.id]
    actions.setNoteTags(n.id, nextTags)
    const next: Record<string, string[]> = {}
    for (const t of tags) next[t.id] = (order[t.id] ?? []).filter((x) => x !== id)
    next[target.id] = [id, ...(next[target.id] ?? [])]
    actions.setBoard(key, next)
  }

  return (
    <div className="board" style={{ gridTemplateColumns: `repeat(${tags.length}, minmax(220px, 1fr))` }}>
      {tags.map((t) => (
        <section key={t.id} className={`col${over === t.id ? ' over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setOver(t.id) }} onDragLeave={() => setOver(null)} onDrop={(e) => drop(t, e)}>
          <h4 style={{ '--c': t.color } as React.CSSProperties}>{t.name} <small>{colNotes(t).length}</small></h4>
          {colNotes(t).map((n) => (
            <div key={n.id} className="card" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', n.id)}>{n.text}</div>
          ))}
        </section>
      ))}
    </div>
  )
}
