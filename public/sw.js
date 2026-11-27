// Offline shell: serve cached app instantly, refresh in the background.
const CACHE = 'mindchuk-v2'
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE)
    const res = await fetch('/', { cache: 'reload' })
    const html = await res.clone().text()
    await c.put('/', res)
    // Precache the hashed JS/CSS the page references so the first offline visit works.
    const assets = [...html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css|svg|png|webmanifest))"/g)].map((m) => m[1])
    await Promise.all([...new Set([...assets, '/manifest.webmanifest', '/icon.svg'])].map((u) => c.add(u).catch(() => {})))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return
  const isNav = req.mode === 'navigate'
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(isNav ? '/' : req, { ignoreVary: true })
      const net = fetch(req).then((r) => { if (r.ok) c.put(isNav ? '/' : req, r.clone()); return r }).catch(() => hit)
      return hit || net
    })
  )
})
