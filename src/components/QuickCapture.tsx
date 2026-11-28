import { useEffect, useState } from 'react'
import Composer from './Composer'
import { flushSync, useSyncStatus } from '../sync'

/** Minimal capture window: type, Enter, saved + synced, window closes. Esc closes without saving. */
export default function QuickCapture() {
  const [phase, setPhase] = useState<'typing' | 'saving' | 'done'>('typing')
  const sync = useSyncStatus()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') window.close() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const saved = async () => {
    setPhase('saving')
    await flushSync()
    setPhase('done')
    window.close() // allowed for a window opened as a single-page app window
  }

  return (
    <div className="quick">
      <div className="quick-head"><span className="wordmark">MindChuk</span><span className="hint">Enter to save · Esc to cancel{sync.state === 'error' ? ' · offline, will sync later' : ''}</span></div>
      {phase === 'typing' ? <Composer activeTagId={null} quick onSaved={saved} /> : (
        <p className="quick-done">{phase === 'saving' ? 'Saving…' : 'Saved ✓ — you can close this window.'}</p>
      )}
    </div>
  )
}
