// Offline shell. Pages: network first (so a new deploy shows up on the very next open), cache only
// as the offline fallback. Hashed assets never change, so they are cache first.
const CACHE = 'mindchuk-v4'
const ROOT = self.registration.scope // e.g. https://host/claude-gb/
const NAV_TIMEOUT = 3000

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE)
    const res = await fetch(ROOT, { cache: 'reload' })
    const html = await res.clone().text()
    await c.put(ROOT, res)
    // Precache the hashed JS/CSS the page references so the first offline visit works.
    const assets = [...html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css|svg|png|webmanifest))"/g)].map((m) => m[1])
    await Promise.all([...new Set([...assets, ROOT + 'manifest.webmanifest', ROOT + 'icon.svg'])].map((u) => c.add(u).catch(() => {})))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const c = await caches.open(CACHE)
      try {
        const ctl = new AbortController()
        const t = setTimeout(() => ctl.abort(), NAV_TIMEOUT)
        // Always ask the network for the page itself (query strings like ?quick=1 are irrelevant to the cached shell).
        const res = await fetch(ROOT, { signal: ctl.signal, cache: 'no-cache' })
        clearTimeout(t)
        if (res.ok) { e.waitUntil(c.put(ROOT, res.clone())); return res }
      } catch { /* offline or slow: fall through to the cached shell */ }
      return (await c.match(ROOT, { ignoreVary: true })) || fetch(req)
    })())
    return
  }

  e.respondWith((async () => {
    const c = await caches.open(CACHE)
    const hit = await c.match(req, { ignoreVary: true })
    if (hit) return hit
    const res = await fetch(req)
    if (res.ok) e.waitUntil(c.put(req, res.clone()))
    return res
  })())
})
