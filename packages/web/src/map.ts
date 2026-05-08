import type { LatLng } from '@navios-sdk/core'
import type {
  MapConfig,
  MarkerOptions,
  NaviosMarker,
  NaviosMap,
  RouteDisplayOptions,
} from './types'

const DEFAULT_STYLE =
  'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json'
const ROUTE_SOURCE = 'navios-route'
const ROUTE_LAYER = 'navios-route-line'
const OUTLINE_LAYER = 'navios-route-outline'

export async function createMap(config: MapConfig): Promise<NaviosMap> {
  const {
    Map,
    Marker,
    Popup,
    NavigationControl,
    LngLatBounds,
  } = await import('maplibre-gl')

  const map = new Map({
    container: config.container,
    style: config.style ?? DEFAULT_STYLE,
    center: config.center ? [config.center.lng, config.center.lat] : [0, 20],
    zoom: config.zoom ?? 12,
    pitch: config.pitch ?? 0,
    bearing: config.bearing ?? 0,
    attributionControl: {},
  })

  map.addControl(new NavigationControl(), 'top-right')

  const markers: InstanceType<typeof Marker>[] = []
  let routeAdded = false

  function addMarker(options: MarkerOptions): NaviosMarker {
    const opts: ConstructorParameters<typeof Marker>[0] = {
      color: options.color ?? '#22ff88',
      draggable: options.draggable ?? false,
    }

    if (options.element) opts.element = options.element

    const marker = new Marker(opts)
      .setLngLat([options.lng, options.lat])
      .addTo(map)

    if (options.label) {
      marker.setPopup(new Popup({ offset: 25 }).setText(options.label))
    }

    markers.push(marker)

    return {
      setPosition(latlng: LatLng) {
        marker.setLngLat([latlng.lng, latlng.lat])
      },
      remove() {
        marker.remove()
        const idx = markers.indexOf(marker)
        if (idx > -1) markers.splice(idx, 1)
      },
      getPosition(): LatLng {
        const pos = marker.getLngLat()
        return { lat: pos.lat, lng: pos.lng }
      },
    }
  }

  function drawRoute(polyline: LatLng[], options?: RouteDisplayOptions) {
    clearRoute()

    const geojson: GeoJSON.Feature<GeoJSON.LineString> = {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: polyline.map((p) => [p.lng, p.lat]),
      },
    }

    map.addSource(ROUTE_SOURCE, { type: 'geojson', data: geojson })

    map.addLayer({
      id: OUTLINE_LAYER,
      type: 'line',
      source: ROUTE_SOURCE,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': options?.outlineColor ?? '#000000',
        'line-width': (options?.width ?? 5) + (options?.outlineWidth ?? 3),
        'line-opacity': 0.3,
      },
    })

    map.addLayer({
      id: ROUTE_LAYER,
      type: 'line',
      source: ROUTE_SOURCE,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': options?.color ?? '#22ff88',
        'line-width': options?.width ?? 5,
        'line-opacity': options?.opacity ?? 0.9,
      },
    })

    routeAdded = true
  }

  function fitRoute(polyline: LatLng[], padding: number = 60) {
    if (!polyline.length) return
    const bounds = new LngLatBounds()
    for (const p of polyline) bounds.extend([p.lng, p.lat])
    map.fitBounds(bounds, { padding, duration: 1000 })
  }

  function clearRoute() {
    if (!routeAdded) return
    if (map.getLayer(ROUTE_LAYER)) map.removeLayer(ROUTE_LAYER)
    if (map.getLayer(OUTLINE_LAYER)) map.removeLayer(OUTLINE_LAYER)
    if (map.getSource(ROUTE_SOURCE)) map.removeSource(ROUTE_SOURCE)
    routeAdded = false
  }

  function clearMarkers() {
    for (const m of markers) m.remove()
    markers.length = 0
  }

  return {
    addMarker,
    drawRoute,
    fitRoute,
    clearRoute,
    clearMarkers,
    setCenter(latlng: LatLng) {
      map.setCenter([latlng.lng, latlng.lat])
    },
    setZoom(zoom: number) {
      map.setZoom(zoom)
    },
    flyTo(latlng: LatLng, zoom?: number) {
      map.flyTo({
        center: [latlng.lng, latlng.lat],
        zoom: zoom ?? map.getZoom(),
        duration: 1500,
      })
    },
    getCenter(): LatLng {
      const c = map.getCenter()
      return { lat: c.lat, lng: c.lng }
    },
    getZoom: () => map.getZoom(),
    resize: () => map.resize(),
    remove() {
      clearMarkers()
      clearRoute()
      map.remove()
    },
    getMapInstance: () => map,
  }
}
