import type { NaviosCore, QueuedRequest } from '@navios-sdk/core'
import type { PrecacheOptions, PrecacheResult } from './precache'

export interface ReplayResult {
  request: QueuedRequest
  result: unknown
  error: unknown
}

type Handler = (...args: any[]) => void

export class OfflineManager {
  private core: NaviosCore
  private swRegistration: ServiceWorkerRegistration | null = null
  private handlers = new Map<string, Set<Handler>>()

  constructor(core: NaviosCore) {
    this.core = core

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.emit('online')
        if (this.core.queue.size > 0) this.replayQueue()
      })
      window.addEventListener('offline', () => this.emit('offline'))
    }
  }

  get isOnline(): boolean {
    return typeof navigator !== 'undefined' ? navigator.onLine : true
  }

  async enable(options?: { swUrl?: string }): Promise<void> {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
    const url = options?.swUrl ?? '/navios-sw.global.js'
    this.swRegistration = await navigator.serviceWorker.register(url)
    await navigator.serviceWorker.ready
  }

  async disable(): Promise<void> {
    if (this.swRegistration) {
      await this.swRegistration.unregister()
      this.swRegistration = null
    }
  }

  async precacheRegion(options: PrecacheOptions): Promise<PrecacheResult> {
    const { precacheRegion } = await import('./precache')
    return precacheRegion({
      ...options,
      onProgress: (done, total) => {
        options.onProgress?.(done, total)
        this.emit('precache:progress', done, total)
      },
    })
  }

  async replayQueue(): Promise<ReplayResult[]> {
    const pending = this.core.queue.dequeueAll()
    const results: ReplayResult[] = []

    for (const req of pending) {
      try {
        const result = await this.execute(req)
        results.push({ request: req, result, error: null })
      } catch (error) {
        results.push({ request: req, result: null, error })
      }
    }

    if (results.length > 0) this.emit('replayed', results)
    return results
  }

  async tileStats(): Promise<{ tileCount: number }> {
    if (!this.swRegistration?.active) return { tileCount: 0 }
    return this.messageWorker({ type: 'CACHE_STATS' })
  }

  async clearTiles(): Promise<void> {
    if (!this.swRegistration?.active) return
    await this.messageWorker({ type: 'CLEAR_TILES' })
  }

  async clearAll(): Promise<void> {
    this.core.clearCache()
    this.core.queue.clear()
    if (this.swRegistration?.active) {
      await this.messageWorker({ type: 'CLEAR_ALL' })
    }
  }

  async storageEstimate(): Promise<{ used: number; quota: number }> {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
      return { used: 0, quota: 0 }
    }
    const est = await navigator.storage.estimate()
    return { used: est.usage ?? 0, quota: est.quota ?? 0 }
  }

  on(event: string, handler: Handler): void {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set())
    this.handlers.get(event)!.add(handler)
  }

  off(event: string, handler: Handler): void {
    this.handlers.get(event)?.delete(handler)
  }

  private emit(event: string, ...args: unknown[]): void {
    this.handlers.get(event)?.forEach((h) => h(...args))
  }

  private async execute(req: QueuedRequest): Promise<unknown> {
    switch (req.method) {
      case 'geocode':
        return this.core.geocode(req.params as { address: string })
      case 'reverseGeocode':
        return this.core.reverseGeocode(req.params as { lat: number; lng: number })
      case 'autocomplete':
        return this.core.autocomplete(req.params as { query: string; limit?: number })
      case 'route':
        return this.core.route(req.params as any)
    }
  }

  private messageWorker(message: unknown): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.swRegistration?.active) return reject(new Error('No active service worker'))
      const channel = new MessageChannel()
      channel.port1.onmessage = (e) => resolve(e.data)
      this.swRegistration.active.postMessage(message, [channel.port2])
    })
  }
}
