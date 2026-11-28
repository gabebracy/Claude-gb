import { useRef, useState } from 'react'
import { actions, useData } from '../store'
import { parseCapture, describeRepeat } from '../parse'

export default function Composer({ activeTagId, onSaved, quick }: { activeTagId: string | null; onSaved?: () => void; quick?: boolean }) {
  const { tags } = useData()
  const [text, setText] = useState('')
  const [flash, setFlash] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)

  const preview = text.trim() ? parseCapture(text, tags) : null

  const submit = () => {
    if (!text.trim()) return
    const p = parseCapture(text, tags)
    if (!p.text) return
    if (activeTagId && !p.tagIds.includes(activeTagId)) p.tagIds.push(activeTagId)
    actions.addNote(p)
    if (p.remindAt && 'Notification' in window && Notification.permission === 'default') void Notification.requestPermission()
    setFlash(p.pastTime ? 'That time has passed — saved as a note, not a reminder' : p.remindAt ? 'Reminder set' : 'Saved')
    setTimeout(() => setFlash(''), 2200)
    setText('')
    ref.current?.focus()
    onSaved?.()
  }

  return (
    <div className="composer">
      <textarea ref={ref} rows={quick ? 4 : 2} value={text} autoFocus maxLength={10000} aria-label="New note"
        placeholder="What’s on your mind?  try “ideas a better inbox” or “remind me to call the vet tomorrow at 3pm”"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit() } }} />
      <div className="composer-row">
        <span className="hint">
          {flash || (preview && (
            <>
              {preview.tagIds.map((id) => <b key={id}>#{tags.find((t) => t.id === id)?.name} </b>)}
              {preview.remindAt && <b>⏰ {new Date(preview.remindAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}{preview.repeat ? ` · ${describeRepeat(preview.repeat)}` : ''}</b>}
            </>
          ))}
        </span>
        <button className="send" onClick={submit} disabled={!text.trim()} aria-label="Save note">Save</button>
      </div>
    </div>
  )
}
