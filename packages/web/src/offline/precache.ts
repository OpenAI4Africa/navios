export interface Bounds {
  north: number
  south: number
  east: number
  west: number
}

export interface PrecacheOptions {
  bounds: Bounds
  tileUrl: string
  minZoom?: number
  maxZoom?: number
  concurrency?: number
  onProgress?: (done: number, total: number) => void
}

export interface PrecacheResult {
  total: number
  cached: number
  skipped: number
  failed: number
}

const TILE_CACHE = 'navios-tiles-v1'

function lon2tile(lon: number, zoom: number): number {
  return Math.floor(((lon + 180) / 360) * (1 << zoom))
}

function lat2tile(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * (1 << zoom),
  )
}

function enumerateTiles(
  bounds: Bounds,
  minZoom: number,
  maxZoom: number,
): Array<{ z: number; x: number; y: number }> {
  const tiles: Array<{ z: number; x: number; y: number }> = []

  for (let z = minZoom; z <= maxZoom; z++) {
    const xMin = lon2tile(bounds.west, z)
    const xMax = lon2tile(bounds.east, z)
    const yMin = lat2tile(bounds.north, z)
    const yMax = lat2tile(bounds.south, z)

    for (let x = xMin; x <= xMax; x++) {
      for (let y = yMin; y <= yMax; y++) {
        tiles.push({ z, x, y })
      }
    }
  }

  return tiles
}

function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size))
  }
  return chunks
}

export async function precacheRegion(options: PrecacheOptions): Promise<PrecacheResult> {
  const {
    bounds,
    tileUrl,
    minZoom = 10,
    maxZoom = 14,
    concurrency = 6,
    onProgress,
  } = options

  const tiles = enumerateTiles(bounds, minZoom, maxZoom)
  const cache = await caches.open(TILE_CACHE)

  let done = 0
  let skipped = 0
  let failed = 0

  for (const batch of chunk(tiles, concurrency)) {
    await Promise.allSettled(
      batch.map(async ({ z, x, y }) => {
        const url = tileUrl
          .replace('{z}', String(z))
          .replace('{x}', String(x))
          .replace('{y}', String(y))

        const existing = await cache.match(url)
        if (existing) {
          skipped++
          return
        }

        try {
          const response = await fetch(url)
          if (response.ok) {
            await cache.put(url, response)
          } else {
            failed++
          }
        } catch {
          failed++
        }
      }),
    )

    done += batch.length
    onProgress?.(done, tiles.length)
  }

  return {
    total: tiles.length,
    cached: tiles.length - skipped - failed,
    skipped,
    failed,
  }
}

export function estimateTileCount(
  bounds: Bounds,
  minZoom = 10,
  maxZoom = 14,
): number {
  return enumerateTiles(bounds, minZoom, maxZoom).length
}
