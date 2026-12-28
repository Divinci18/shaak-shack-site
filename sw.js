// Opens the app without a connection. Pages are fetched fresh first; hashed files never change.
const CACHE = 'shaak-shack-v1'
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE)
  const page = await fetch('./', { cache: 'reload' })
  const files = [...(await page.clone().text()).matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1])
  await cache.put('./', page)
  await Promise.all(['./library.json', './photos.json', './products.json', './img/dabba-small.webp'].map((f) => cache.add(f).catch(() => {})))
  await cache.addAll(files)
  for (const css of files.filter((f) => f.endsWith('.css'))) {
    const text = await (await cache.match(css)).text()
    const fonts = [...text.matchAll(/url\(["']?([^"')]+-latin-\d[^"')]+\.woff2)/g)].map((m) => new URL(m[1], new URL(css, location.href)).href)
    await cache.addAll([...new Set(fonts)])
  }
  await self.skipWaiting()
})()))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  // Which version is out can only be told by the site itself. A new page that was only looked at isn't kept either: without its scripts it couldn't open offline.
  if (url.pathname.endsWith('/version.json') || e.request.cache === 'reload') return
  // Something shared to the app from another one arrives in the address. It stays on the phone: only the plain page is asked for.
  const ask = e.request.mode === 'navigate' && ['url', 'text', 'title'].some((k) => url.searchParams.has(k)) ? new Request('./') : e.request
  const keep = (res) => { if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(ask, copy))) } return res }
  const fixed = /\/(assets|ocr)\//.test(url.pathname)
  e.respondWith(fixed ? caches.match(e.request).then((hit) => hit || fetch(e.request).then(keep)) : fetch(ask, e.request.mode === 'navigate' ? { cache: 'no-cache' } : undefined).then(keep).catch(() => caches.match(e.request).then((hit) => hit || caches.match('./'))))
})
