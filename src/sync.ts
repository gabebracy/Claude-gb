import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { actions, getData, subscribeStore } from './store'
import { syncOnce, type Remote, type RemoteNote, type RemoteTag } from './syncCore'

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY_ = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const syncConfigured = !!(URL_ && KEY_)

export interface SyncStatus {
  configured: boolean
  email: string | null
  state: 'off' | 'idle' | 'syncing' | 'error'
  lastSync: number | null
  error: string | null
}
let status: SyncStatus = { configured: syncConfigured, email: null, state: 'off', lastSync: null, error: null }
const subs = new Set<() => void>()
const setStatus = (p: Partial<SyncStatus>) => { status = { ...status, ...p }; subs.forEach((l) => l()) }
export const useSyncStatus = () => useSyncExternalStore((l) => (subs.add(l), () => { subs.delete(l) }), () => status)

const client: SupabaseClient | null = syncConfigured
  ? createClient(URL_!, KEY_!, { auth: { persistSession: true, autoRefreshToken: true } })
  : null

const PAGE = 1000
async function pull<T extends { synced_at?: string }>(table: 'notes' | 'tags', cursor: string | null): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    let q = client!.from(table).select('*').order('synced_at', { ascending: true }).order('id').range(from, from + PAGE - 1)
    if (cursor) q = q.gte('synced_at', cursor) // inclusive: re-reading the boundary row is harmless
    const { data, error } = await q
    if (error) throw error
    out.push(...(data as T[]))
    if (!data || data.length < PAGE) return out
  }
}
const remote: Remote = {
  pullNotes: (c) => pull<RemoteNote>('notes', c),
  pullTags: (c) => pull<RemoteTag>('tags', c),
  pushNotes: async (rows) => { if (rows.length) { const { error } = await client!.from('notes').upsert(rows.map(strip)); if (error) throw error } },
  pushTags: async (rows) => { if (rows.length) { const { error } = await client!.from('tags').upsert(rows.map(strip)); if (error) throw error } },
}
// synced_at is server-owned.
const strip = <T extends { synced_at?: string }>(r: T): T => { const { synced_at: _s, ...rest } = r; return rest as T }

let running: Promise<void> | null = null
let again = false
export function syncNow(): Promise<void> {
  if (!client || !status.email) return Promise.resolve()
  if (running) { again = true; return running }
  running = (async () => {
    do {
      again = false
      setStatus({ state: 'syncing', error: null })
      try {
        await syncOnce(remote, { get: getData, applySynced: actions.applySynced, setSyncMeta: actions.setSyncMeta })
        setStatus({ state: 'idle', lastSync: Date.now() })
      } catch (e) {
        const msg = e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Sync failed'
        setStatus({ state: 'error', error: navigator.onLine ? msg : 'Offline — will sync when you are back online.' })
        return
      }
    } while (again)
  })().finally(() => { running = null })
  return running
}

let timer: ReturnType<typeof setTimeout> | undefined
const schedule = (ms: number) => { clearTimeout(timer); timer = setTimeout(() => void syncNow(), ms) }
let started = false
let channel: ReturnType<SupabaseClient['channel']> | null = null

function onSignedIn(userId: string, email: string) {
  // A different account (or first login) on this device: re-upload everything and pull from scratch.
  if (getData().sync.userId !== userId) actions.resetSyncFor(userId)
  setStatus({ email, state: 'idle', error: null })
  if (channel) void client!.removeChannel(channel)
  channel = client!.channel('mc-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notes', filter: `user_id=eq.${userId}` }, () => schedule(300))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tags', filter: `user_id=eq.${userId}` }, () => schedule(300))
    .subscribe()
  void syncNow()
}

export function startSync() {
  if (!client || started) return
  started = true
  client.auth.onAuthStateChange((_e, session) => {
    if (session?.user) onSignedIn(session.user.id, session.user.email ?? '')
    else {
      if (channel) { void client!.removeChannel(channel); channel = null }
      setStatus({ email: null, state: 'off' })
    }
  })
  // Push soon after local edits.
  let lastDirty = ''
  subscribeStore(() => {
    const s = getData().sync
    const sig = Object.keys(s.dirty).length + ':' + Object.keys(s.deleted).length
    if (sig !== lastDirty) { lastDirty = sig; if (status.email && sig !== '0:0') schedule(1500) }
  })
  addEventListener('online', () => schedule(500))
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(300) })
  setInterval(() => { if (document.visibilityState === 'visible') void syncNow() }, 60_000)
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await client!.auth.signInWithPassword({ email, password })
  return error ? error.message : null
}
export async function signUp(email: string, password: string): Promise<string | null> {
  const { data, error } = await client!.auth.signUp({ email, password })
  if (error) return error.message
  if (!data.session) return 'Account created. Check your email to confirm it, then sign in.'
  return null
}
export async function signOut() { await client?.auth.signOut() }

const hasStoredSession = () => {
  try { for (let i = 0; i < localStorage.length; i++) if (/^sb-.+-auth-token$/.test(localStorage.key(i) ?? '')) return true } catch { /* ignore */ }
  return false
}
export type FlushResult = 'synced' | 'not-configured' | 'no-session' | 'timeout' | 'error'
/** Upload pending edits before a short-lived window closes. Never waits longer than `ms`. */
export async function flushSync(ms = 4000): Promise<FlushResult> {
  if (!syncConfigured) return 'not-configured'
  if (!hasStoredSession()) return 'no-session'
  const end = Date.now() + ms
  while (!status.email && Date.now() < end) await new Promise((r) => setTimeout(r, 100)) // session restoring
  if (!status.email) return 'timeout'
  const done = await Promise.race([syncNow().then(() => true), new Promise<false>((r) => setTimeout(() => r(false), Math.max(0, end - Date.now())))])
  if (!done) return 'timeout'
  return status.state === 'error' ? 'error' : 'synced'
}
