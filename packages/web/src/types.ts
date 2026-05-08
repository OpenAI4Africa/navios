import type { LatLng } from '@navios-sdk/core'
import type { Map as MaplibreMap } from 'maplibre-gl'

export interface MapConfig {
  container: string | HTMLElement
  center?: LatLng
  zoom?: number
  style?: string
  pitch?: number
  bearing?: number
}

export interface MarkerOptions {
  lat: number
  lng: number
  color?: string
  label?: string
  draggable?: boolean
  element?: HTMLElement
}

export interface NaviosMarker {
  setPosition(latlng: LatLng): void
  remove(): void
  getPosition(): LatLng
}

export interface RouteDisplayOptions {
  color?: string
  width?: number
  opacity?: number
  outlineColor?: string
  outlineWidth?: number
}

export interface NaviosMap {
  addMarker(options: MarkerOptions): NaviosMarker
  drawRoute(polyline: LatLng[], options?: RouteDisplayOptions): void
  fitRoute(polyline: LatLng[], padding?: number): void
  clearRoute(): void
  clearMarkers(): void
  setCenter(latlng: LatLng): void
  setZoom(zoom: number): void
  flyTo(latlng: LatLng, zoom?: number): void
  getCenter(): LatLng
  getZoom(): number
  resize(): void
  remove(): void
  getMapInstance(): MaplibreMap
}
