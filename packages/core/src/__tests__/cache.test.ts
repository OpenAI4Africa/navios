import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { LRUCache } from '../cache'

function makeCache<T = string>(maxSize = 10, ttl = 60_000) {
  return new LRUCache<T>({ enabled: true, maxSize, ttl })
}

describe('LRUCache', () => {
  it('stores and retrieves values', () => {
    const cache = makeCache()
    cache.set('key', 'value')
    expect(cache.get('key')).toBe('value')
  })

  it('returns undefined for missing keys', () => {
    const cache = makeCache()
    expect(cache.get('nope')).toBeUndefined()
  })

  it('reports correct size', () => {
    const cache = makeCache()
    expect(cache.size).toBe(0)
    cache.set('a', '1')
    cache.set('b', '2')
    expect(cache.size).toBe(2)
  })

  describe('TTL expiration', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    it('returns value before TTL', () => {
      const cache = makeCache(10, 1000)
      cache.set('key', 'value')
      vi.advanceTimersByTime(999)
      expect(cache.get('key')).toBe('value')
    })

    it('evicts after TTL', () => {
      const cache = makeCache(10, 1000)
      cache.set('key', 'value')
      vi.advanceTimersByTime(1001)
      expect(cache.get('key')).toBeUndefined()
    })
  })

  describe('LRU eviction', () => {
    it('evicts oldest entry at capacity', () => {
      const cache = makeCache(2)
      cache.set('a', '1')
      cache.set('b', '2')
      cache.set('c', '3')

      expect(cache.get('a')).toBeUndefined()
      expect(cache.get('b')).toBe('2')
      expect(cache.get('c')).toBe('3')
    })

    it('refreshes position on read', () => {
      const cache = makeCache(2)
      cache.set('a', '1')
      cache.set('b', '2')
      cache.get('a') // refresh a → b is now oldest
      cache.set('c', '3')

      expect(cache.get('a')).toBe('1')
      expect(cache.get('b')).toBeUndefined()
      expect(cache.get('c')).toBe('3')
    })

    it('refreshes position on overwrite', () => {
      const cache = makeCache(2)
      cache.set('a', '1')
      cache.set('b', '2')
      cache.set('a', 'updated') // refresh a → b is now oldest
      cache.set('c', '3')

      expect(cache.get('a')).toBe('updated')
      expect(cache.get('b')).toBeUndefined()
      expect(cache.get('c')).toBe('3')
    })
  })

  it('clears all entries', () => {
    const cache = makeCache()
    cache.set('a', '1')
    cache.set('b', '2')
    cache.set('c', '3')
    cache.clear()
    expect(cache.size).toBe(0)
    expect(cache.get('a')).toBeUndefined()
  })
})
