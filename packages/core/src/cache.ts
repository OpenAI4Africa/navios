export interface CacheConfig {
  enabled: boolean
  maxSize: number
  ttl: number
}

export const DEFAULT_CACHE: CacheConfig = {
  enabled: true,
  maxSize: 100,
  ttl: 5 * 60 * 1000,
}

interface CacheEntry<T> {
  value: T
  expires: number
}

export class LRUCache<T> {
  private map = new Map<string, CacheEntry<T>>()
  private maxSize: number
  private ttl: number

  constructor(config: CacheConfig) {
    this.maxSize = config.maxSize
    this.ttl = config.ttl
  }

  get(key: string): T | undefined {
    const entry = this.map.get(key)
    if (!entry) return undefined

    if (Date.now() > entry.expires) {
      this.map.delete(key)
      return undefined
    }

    this.map.delete(key)
    this.map.set(key, entry)
    return entry.value
  }

  set(key: string, value: T): void {
    this.map.delete(key)

    if (this.map.size >= this.maxSize) {
      const oldest = this.map.keys().next().value!
      this.map.delete(oldest)
    }

    this.map.set(key, { value, expires: Date.now() + this.ttl })
  }

  clear(): void {
    this.map.clear()
  }

  get size(): number {
    return this.map.size
  }
}
