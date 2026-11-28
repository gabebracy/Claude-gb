import { useEffect, useState } from 'react'
import Composer from './Composer'
import { flushSync, useSyncStatus, type FlushResult } from '../sync'

/** Minimal capture window: type, Enter, saved + synced, window closes. Esc closes without saving. */
export default function QuickCapture() {
  const [phase, setPhase] = useState<'typing' | 'saving' | 'done'>('typing')
  const [result, setResult] = useState<FlushResult>('synced')
  const sync = useSyncStatus()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') window.close() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const saved = async () => {
    setPhase('saving')
    const r = await flushSync()
    setResult(r)
    setPhase('done')
    // Only vanish when we know the note is safe everywhere. Otherwise stay and say what happened.
    if (r === 'synced' || r === 'not-configured') setTimeout(() => window.close(), 3000)
    else if (r === 'timeout' || r === 'error') setTimeout(() => window.close(), 2500)
  }

  const msg: Record<FlushResult, string> = {
    synced: `Saved ✓ and synced${sync.email ? ` to ${sync.email}` : ''}`,
    'not-configured': 'Saved ✓ on this device only (sync is not set up in this build)',
    'no-session': 'Saved in this Chrome profile only — you are not signed in to sync here, so it will not appear in your other windows or devices.',
    timeout: 'Saved on this device. Sync is slow; it will upload next time the app is open.',
    error: `Saved on this device. Sync failed${sync.error ? `: ${sync.error}` : ''}. It will retry later.`,
  }
  const warn = result === 'no-session' || result === 'error'

  return (
    <div className="quick">
      <div className="quick-head"><span className="wordmark">MindChuk</span><span className="hint">Enter to save · Esc to cancel · build {__BUILD__}</span></div>
      {phase === 'typing' ? <Composer activeTagId={null} quick onSaved={saved} /> : (
        <div className="quick-done">
          <p className={warn ? 'err' : ''}>{phase === 'saving' ? 'Saving…' : msg[result]}</p>
          {phase === 'done' && result === 'no-session' && (
            <p className="hint">Open this address in the Chrome profile where you use MindChuk, or sign in here: <a href={location.pathname} target="_blank" rel="noreferrer">open the app</a>.</p>
          )}
          {phase === 'done' && <button className="ghost" onClick={() => window.close()}>Close</button>}
        </div>
      )}
    </div>
  )
}
