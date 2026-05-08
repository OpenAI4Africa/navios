export interface QueuedRequest {
  id: string
  method: 'geocode' | 'reverseGeocode' | 'autocomplete' | 'route'
  params: Record<string, unknown>
  timestamp: number
}

export class RequestQueue {
  private items: QueuedRequest[] = []

  enqueue(method: QueuedRequest['method'], params: Record<string, unknown>): string {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    this.items.push({ id, method, params, timestamp: Date.now() })
    return id
  }

  dequeueAll(): QueuedRequest[] {
    const items = [...this.items]
    this.items = []
    return items
  }

  get pending(): ReadonlyArray<QueuedRequest> {
    return this.items
  }

  get size(): number {
    return this.items.length
  }

  clear(): void {
    this.items = []
  }
}
