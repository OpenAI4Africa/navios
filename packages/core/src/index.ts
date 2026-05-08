import type {
  LatLng,
  GeocodeResult,
  RouteResult,
  RouteOptions,
  AutocompleteResult,
  NaviosConfig,
  TravelMode,
  RouteStep,
  StorageAdapter,
} from './types'
import { getRoute } from './route'
import { geocode as geocodeAddress, reverseGeocode as reverseGeocodeCoords } from './geocode'
import { autocomplete as autocompleteSearch } from './autocomplete'
import { NaviosError, NaviosErrorCode } from './errors'
import { withRetry, DEFAULT_RETRY, type RetryConfig } from './utils/retry'
import { withFallback, normalizeUrls } from './utils/fallback'
import { LRUCache, DEFAULT_CACHE, type CacheConfig } from './cache'
import { RequestQueue, type QueuedRequest } from './queue'

const DEFAULT_STORAGE_TTL = 24 * 60 * 60 * 1000

export class NaviosCore {
  private valhallaUrls: string[]
  private nominatimUrls: string[]
  private photonUrls: string[]
  private retryConfig: RetryConfig
  private geocodeCache: LRUCache<GeocodeResult> | null
  private autocompleteCache: LRUCache<AutocompleteResult[]> | null
  private routeCache: LRUCache<RouteResult> | null
  private storage: StorageAdapter | null
  private storageTtl: number
  private staleWhileOffline: boolean
  private queueEnabled: boolean
  readonly queue: RequestQueue

  constructor(config?: NaviosConfig) {
    this.valhallaUrls = normalizeUrls(config?.valhallaUrl, 'https://valhalla1.openstreetmap.de')
    this.nominatimUrls = normalizeUrls(config?.nominatimUrl, 'https://nominatim.openstreetmap.org')
    this.photonUrls = normalizeUrls(config?.photonUrl, 'https://photon.komoot.io')

    this.retryConfig = {
      maxRetries: config?.retry?.maxRetries ?? DEFAULT_RETRY.maxRetries,
      baseDelay: config?.retry?.baseDelay ?? DEFAULT_RETRY.baseDelay,
      maxDelay: config?.retry?.maxDelay ?? DEFAULT_RETRY.maxDelay,
    }

    const cacheEnabled = config?.cache?.enabled ?? DEFAULT_CACHE.enabled
    const cacheConfig: CacheConfig = {
      enabled: cacheEnabled,
      maxSize: config?.cache?.maxSize ?? DEFAULT_CACHE.maxSize,
      ttl: config?.cache?.ttl ?? DEFAULT_CACHE.ttl,
    }

    this.geocodeCache = cacheEnabled ? new LRUCache(cacheConfig) : null
    this.autocompleteCache = cacheEnabled ? new LRUCache(cacheConfig) : null
    this.routeCache = cacheEnabled ? new LRUCache(cacheConfig) : null

    const offline = config?.offline
    this.storage = offline?.storage ?? null
    this.storageTtl = offline?.storageTtl ?? DEFAULT_STORAGE_TTL
    this.staleWhileOffline = offline?.staleWhileOffline ?? true
    this.queueEnabled = offline?.queueRequests ?? true
    this.queue = new RequestQueue()
  }

  async route(params: RouteOptions): Promise<RouteResult> {
    const { origin, destination, mode = 'drive' } = params
    const key = `route:${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}:${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}:${mode}`

    return this.withPersistentCache(
      key,
      this.routeCache,
      () =>
        withFallback(this.valhallaUrls, (url) =>
          withRetry(() => getRoute(params, url), this.retryConfig),
        ),
      'route',
      params as unknown as Record<string, unknown>,
      'valhalla',
    )
  }

  async geocode(params: { address: string }): Promise<GeocodeResult> {
    const key = `fwd:${params.address.toLowerCase().trim()}`

    return this.withPersistentCache(
      key,
      this.geocodeCache,
      () =>
        withFallback(this.nominatimUrls, (url) =>
          withRetry(() => geocodeAddress(params.address, url), this.retryConfig),
        ),
      'geocode',
      params,
      'nominatim',
    )
  }

  async reverseGeocode(params: { lat: number; lng: number }): Promise<GeocodeResult> {
    const key = `rev:${params.lat.toFixed(5)},${params.lng.toFixed(5)}`

    return this.withPersistentCache(
      key,
      this.geocodeCache,
      () =>
        withFallback(this.nominatimUrls, (url) =>
          withRetry(() => reverseGeocodeCoords(params.lat, params.lng, url), this.retryConfig),
        ),
      'reverseGeocode',
      params,
      'nominatim',
    )
  }

  async autocomplete(params: { query: string; limit?: number }): Promise<AutocompleteResult[]> {
    if (!params.query.trim()) return []

    const key = `ac:${params.query.toLowerCase().trim()}:${params.limit ?? 5}`

    return this.withPersistentCache(
      key,
      this.autocompleteCache,
      () =>
        withFallback(this.photonUrls, (url) =>
          withRetry(
            () => autocompleteSearch(params.query, { limit: params.limit, photonUrl: url }),
            this.retryConfig,
          ),
        ),
      'autocomplete',
      params,
      'photon',
    )
  }

  clearCache(): void {
    this.geocodeCache?.clear()
    this.autocompleteCache?.clear()
    this.routeCache?.clear()
    this.storage?.clear().catch(() => {})
  }

  private async withPersistentCache<T>(
    key: string,
    memCache: LRUCache<T> | null,
    fetchFn: () => Promise<T>,
    method: QueuedRequest['method'],
    params: Record<string, unknown>,
    service: 'valhalla' | 'nominatim' | 'photon',
  ): Promise<T> {
    const memHit = memCache?.get(key)
    if (memHit) return memHit

    const stored = await this.readStorage<T>(key)
    if (stored && !stored.stale) {
      memCache?.set(key, stored.value)
      return stored.value
    }

    try {
      const result = await fetchFn()
      memCache?.set(key, result)
      this.writeStorage(key, result)
      return result
    } catch (err) {
      if (stored && this.staleWhileOffline) {
        memCache?.set(key, stored.value)
        return stored.value
      }

      if (this.queueEnabled && err instanceof NaviosError && err.code === NaviosErrorCode.NETWORK_ERROR) {
        this.queue.enqueue(method, params)
        throw new NaviosError({
          message: `${method} request queued — will retry when online`,
          code: NaviosErrorCode.OFFLINE,
          service,
        })
      }

      throw err
    }
  }

  private async readStorage<T>(key: string): Promise<{ value: T; stale: boolean } | null> {
    if (!this.storage) return null
    try {
      const raw = await this.storage.get(key)
      if (!raw) return null
      const entry = JSON.parse(raw) as { value: T; expires: number }
      return { value: entry.value, stale: Date.now() > entry.expires }
    } catch {
      return null
    }
  }

  private writeStorage<T>(key: string, value: T): void {
    if (!this.storage) return
    const entry = { value, expires: Date.now() + this.storageTtl }
    this.storage.set(key, JSON.stringify(entry)).catch(() => {})
  }
}

export { NaviosError, NaviosErrorCode } from './errors'
export { RequestQueue } from './queue'
export type { QueuedRequest } from './queue'
export type { ServiceName } from './errors'

export type {
  LatLng,
  GeocodeResult,
  RouteResult,
  RouteOptions,
  AutocompleteResult,
  NaviosConfig,
  TravelMode,
  RouteStep,
  StorageAdapter,
}
