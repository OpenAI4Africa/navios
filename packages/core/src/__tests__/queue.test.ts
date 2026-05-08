import { describe, it, expect } from 'vitest'
import { RequestQueue } from '../queue'

describe('RequestQueue', () => {
  it('starts empty', () => {
    const q = new RequestQueue()
    expect(q.size).toBe(0)
    expect(q.pending).toEqual([])
  })

  it('enqueues requests and returns an id', () => {
    const q = new RequestQueue()
    const id = q.enqueue('geocode', { address: 'Berlin' })
    expect(typeof id).toBe('string')
    expect(id.length).toBeGreaterThan(0)
    expect(q.size).toBe(1)
    expect(q.pending[0].method).toBe('geocode')
    expect(q.pending[0].params).toEqual({ address: 'Berlin' })
  })

  it('enqueues multiple requests in order', () => {
    const q = new RequestQueue()
    q.enqueue('geocode', { address: 'Berlin' })
    q.enqueue('route', { origin: {}, destination: {} })
    q.enqueue('autocomplete', { query: 'Par' })

    expect(q.size).toBe(3)
    expect(q.pending[0].method).toBe('geocode')
    expect(q.pending[1].method).toBe('route')
    expect(q.pending[2].method).toBe('autocomplete')
  })

  it('dequeueAll returns all items and empties the queue', () => {
    const q = new RequestQueue()
    q.enqueue('geocode', { address: 'Berlin' })
    q.enqueue('geocode', { address: 'Paris' })

    const items = q.dequeueAll()
    expect(items).toHaveLength(2)
    expect(q.size).toBe(0)
    expect(q.pending).toEqual([])
  })

  it('dequeueAll returns a copy, not the internal array', () => {
    const q = new RequestQueue()
    q.enqueue('geocode', { address: 'Berlin' })
    const items = q.dequeueAll()
    items.push({ id: 'fake', method: 'route', params: {}, timestamp: 0 })
    expect(q.size).toBe(0)
  })

  it('generates unique ids', () => {
    const q = new RequestQueue()
    const ids = new Set<string>()
    for (let i = 0; i < 100; i++) {
      ids.add(q.enqueue('geocode', { address: `addr-${i}` }))
    }
    expect(ids.size).toBe(100)
  })

  it('records timestamps', () => {
    const q = new RequestQueue()
    const before = Date.now()
    q.enqueue('geocode', { address: 'Berlin' })
    const after = Date.now()

    const item = q.pending[0]
    expect(item.timestamp).toBeGreaterThanOrEqual(before)
    expect(item.timestamp).toBeLessThanOrEqual(after)
  })

  it('clear removes all items', () => {
    const q = new RequestQueue()
    q.enqueue('geocode', { address: 'Berlin' })
    q.enqueue('route', { origin: {}, destination: {} })
    q.clear()
    expect(q.size).toBe(0)
  })
})
