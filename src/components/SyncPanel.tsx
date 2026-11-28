import { useState } from 'react'
import { signIn, signOut, signUp, syncNow, useSyncStatus } from '../sync'

export default function SyncPanel({ onClose }: { onClose: () => void }) {
  const s = useSyncStatus()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const go = async (fn: typeof signIn) => {
    setBusy(true); setMsg('')
    const e = await fn(email.trim(), pw)
    setBusy(false)
    if (e) setMsg(e)
  }
  const label = s.state === 'syncing' ? 'Syncing…' : s.state === 'error' ? 'Sync problem' : s.lastSync ? `Synced ${new Date(s.lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Signed in'

  return (
    <div className="modal" role="dialog" aria-label="Sync" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3>Sync</h3>
        {!s.configured ? (
          <p className="empty-s">Sync isn’t set up in this build. Your notes are saved on this device only. See <code>docs/SYNC.md</code> to connect Supabase.</p>
        ) : s.email ? (
          <>
            <p>Signed in as <b>{s.email}</b></p>
            <p className={s.state === 'error' ? 'err' : 'empty-s'}>{s.error ?? label}</p>
            <div className="row">
              <button className="send" onClick={() => void syncNow()} disabled={s.state === 'syncing'}>Sync now</button>
              <button className="ghost" onClick={() => void signOut()}>Sign out</button>
            </div>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void go(signIn) }}>
            <p className="empty-s">Sign in to keep your notes in sync across your devices.</p>
            <input type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <input type="password" autoComplete="current-password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={8} />
            {msg && <p className="err">{msg}</p>}
            <div className="row">
              <button className="send" type="submit" disabled={busy}>Sign in</button>
              <button className="ghost" type="button" disabled={busy || !email || pw.length < 8} onClick={() => void go(signUp)}>Create account</button>
            </div>
          </form>
        )}
        <button className="ghost close" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
