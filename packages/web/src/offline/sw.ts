declare const self: any

const TILE_CACHE = 'navios-tiles-v1'
const STYLE_CACHE = 'navios-styles-v1'

const TILE_RE = /\.(pbf|mvt|png|jpg|jpeg|webp)(\?|$)/i
const STYLE_RE = /style\.json(\?|$)/i

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event: any) => {
  event.waitUntil(
    caches
      .keys()
      .then((names: string[]) =>
        Promise.all(
          names
            .filter((n) => n.startsWith('navios-') && n !== TILE_CACHE && n !== STYLE_CACHE)
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event: any) => {
  const url: string = event.request.url

  if (TILE_RE.test(url)) {
    event.respondWith(cacheFirst(event.request, TILE_CACHE))
  } else if (STYLE_RE.test(url)) {
    event.respondWith(networkFirst(event.request, STYLE_CACHE))
  }
})

async function cacheFirst(request: Request, cacheName: string): Promise<Response> {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  if (cached) return cached

  try {
    const response = await fetch(request)
    if (response.ok) cache.put(request, response.clone())
    return response
  } catch {
    return new Response('', { status: 503, statusText: 'Offline' })
  }
}

async function networkFirst(request: Request, cacheName: string): Promise<Response> {
  const cache = await caches.open(cacheName)

  try {
    const response = await fetch(request)
    if (response.ok) cache.put(request, response.clone())
    return response
  } catch {
    const cached = await cache.match(request)
    if (cached) return cached
    return new Response('', { status: 503, statusText: 'Offline' })
  }
}

self.addEventListener('message', (event: any) => {
  const { type } = event.data || {}

  if (type === 'CACHE_STATS') {
    caches.open(TILE_CACHE).then(async (cache: any) => {
      const keys = await cache.keys()
      event.ports[0]?.postMessage({ tileCount: keys.length })
    })
  } else if (type === 'CLEAR_TILES') {
    caches.delete(TILE_CACHE).then(() => {
      event.ports[0]?.postMessage({ cleared: true })
    })
  } else if (type === 'CLEAR_ALL') {
    caches
      .keys()
      .then((names: string[]) =>
        Promise.all(names.filter((n: string) => n.startsWith('navios-')).map((n: string) => caches.delete(n))),
      )
      .then(() => {
        event.ports[0]?.postMessage({ cleared: true })
      })
  }
})
