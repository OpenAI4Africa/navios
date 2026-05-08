export interface LatLng {
  lat: number
  lng: number
}

export type TravelMode = 'drive' | 'walk' | 'bicycle'

export interface RouteOptions {
  origin: LatLng
  destination: LatLng
  mode?: TravelMode
}

export interface RouteStep {
  instruction: string
  distance: number
  distanceText: string
  duration: number
  durationText: string
}

export interface RouteResult {
  durationSeconds: number
  durationText: string
  distanceMeters: number
  distanceText: string
  polyline: LatLng[]
  steps: RouteStep[]
  mode: TravelMode
}

export interface GeocodeResult {
  lat: number
  lng: number
  displayName: string
}

export interface AutocompleteResult {
  lat: number
  lng: number
  displayName: string
  type?: string
  city?: string
  country?: string
}

export interface StorageAdapter {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
  delete(key: string): Promise<void>
  clear(): Promise<void>
}

export interface NaviosConfig {
  valhallaUrl?: string | string[]
  nominatimUrl?: string | string[]
  photonUrl?: string | string[]
  retry?: {
    maxRetries?: number
    baseDelay?: number
    maxDelay?: number
  }
  cache?: {
    enabled?: boolean
    maxSize?: number
    ttl?: number
  }
  offline?: {
    enabled?: boolean
    storage?: StorageAdapter
    storageTtl?: number
    staleWhileOffline?: boolean
    queueRequests?: boolean
  }
}
