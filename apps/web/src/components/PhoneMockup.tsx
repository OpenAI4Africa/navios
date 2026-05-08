'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'

interface LatLng {
  lat: number
  lng: number
}

interface SearchResult extends LatLng {
  displayName: string
  shortName: string
}

type ActiveField = 'origin' | 'destination' | null
type Phase = 'search' | 'choose_route' | 'en_route' | 'arrived'

interface RouteOption {
  label: string
  costing: string
  durationMins: number
  durationText: string
  distanceKm: number
  polyline: LatLng[]
}

const DEFAULT_ORIGIN = {
  lat: 5.6404,
  lng: -0.1527,
  label: 'East Legon',
}
const DEFAULT_PREVIEW = {
  lat: 5.6326,
  lng: -0.1564,
  label: 'East Legon',
}
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty'
const ROUTE_SOURCE = 'phone-route'
const ROUTE_OUTLINE = 'phone-route-outline'
const ROUTE_LINE = 'phone-route-line'
const INITIAL_VIEW = {
  lng: -0.176,
  lat: 5.61,
  zoom: 11.9,
}
const SIM_DURATION_MS = 45000

function makeBluePinElement(): HTMLDivElement {
  const el = document.createElement('div')
  el.innerHTML = `<svg width="34" height="46" viewBox="0 0 34 46" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g filter="url(#shadow)">
        <path d="M17 2C10.0964 2 4.5 7.59644 4.5 14.5C4.5 24.2656 17 39 17 39C17 39 29.5 24.2656 29.5 14.5C29.5 7.59644 23.9036 2 17 2Z" fill="#52B5E8"/>
        <circle cx="17" cy="14.5" r="5.5" fill="white"/>
      </g>
      <defs>
        <filter id="shadow" x="0.5" y="0" width="33" height="45" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
          <feFlood flood-opacity="0" result="BackgroundImageFix"/>
          <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/>
          <feOffset dy="2"/>
          <feGaussianBlur stdDeviation="2"/>
          <feComposite in2="hardAlpha" operator="out"/>
          <feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.22 0"/>
          <feBlend mode="normal" in2="BackgroundImageFix" result="effect1_dropShadow_1_1"/>
          <feBlend mode="normal" in="SourceGraphic" in2="effect1_dropShadow_1_1" result="shape"/>
        </filter>
      </defs>
    </svg>`
  el.style.width = '34px'
  el.style.height = '46px'
  return el
}

function makeGreenPinElement(): HTMLDivElement {
  const el = document.createElement('div')
  el.innerHTML = `<svg width="28" height="38" viewBox="0 0 28 38" fill="none" xmlns="http://www.w3.org/2000/svg">
    <g filter="url(#gps)">
      <path d="M14 2C8.477 2 4 6.477 4 12c0 8 10 20 10 20s10-12 10-20c0-5.523-4.477-10-10-10z" fill="#22c55e"/>
      <circle cx="14" cy="12" r="4.5" fill="white"/>
    </g>
    <defs>
      <filter id="gps" x="0" y="0" width="28" height="38" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feFlood flood-opacity="0" result="bg"/>
        <feColorMatrix in="SourceAlpha" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="a"/>
        <feOffset dy="2"/><feGaussianBlur stdDeviation="2"/>
        <feComposite in2="a" operator="out"/>
        <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.22 0"/>
        <feBlend in2="bg" result="s"/><feBlend in="SourceGraphic" in2="s"/>
      </filter>
    </defs>
  </svg>`
  el.style.width = '28px'
  el.style.height = '38px'
  return el
}

function makeRedPinElement(): HTMLDivElement {
  const el = document.createElement('div')
  el.innerHTML = `<svg width="28" height="38" viewBox="0 0 28 38" fill="none" xmlns="http://www.w3.org/2000/svg">
    <g filter="url(#rps)">
      <path d="M14 2C8.477 2 4 6.477 4 12c0 8 10 20 10 20s10-12 10-20c0-5.523-4.477-10-10-10z" fill="#ef4444"/>
      <circle cx="14" cy="12" r="4.5" fill="white"/>
    </g>
    <defs>
      <filter id="rps" x="0" y="0" width="28" height="38" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feFlood flood-opacity="0" result="bg"/>
        <feColorMatrix in="SourceAlpha" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="a"/>
        <feOffset dy="2"/><feGaussianBlur stdDeviation="2"/>
        <feComposite in2="a" operator="out"/>
        <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.22 0"/>
        <feBlend in2="bg" result="s"/><feBlend in="SourceGraphic" in2="s"/>
      </filter>
    </defs>
  </svg>`
  el.style.width = '28px'
  el.style.height = '38px'
  return el
}

function makeGreenDotElement(): HTMLDivElement {
  const el = document.createElement('div')
  el.style.width = '18px'
  el.style.height = '18px'
  el.style.borderRadius = '50%'
  el.style.backgroundColor = '#00FF94'
  el.style.border = '3px solid white'
  el.style.boxShadow = '0 0 14px rgba(0,255,148,0.5), 0 2px 4px rgba(0,0,0,0.3)'
  return el
}

function toGeoJSON(points: LatLng[]): GeoJSON.Feature<GeoJSON.LineString> {
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates: points.map((point) => [point.lng, point.lat]),
    },
  }
}

function fitInitialView(map: maplibregl.Map) {
  map.jumpTo({
    center: [INITIAL_VIEW.lng, INITIAL_VIEW.lat],
    zoom: INITIAL_VIEW.zoom,
    pitch: 0,
    bearing: 0,
  })
}

function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = []
  const factor = 1e6
  let index = 0
  let lat = 0
  let lng = 0

  while (index < encoded.length) {
    let shift = 0
    let result = 0
    let byte: number

    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)
    lat += result & 1 ? ~(result >> 1) : result >> 1

    shift = 0
    result = 0
    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)
    lng += result & 1 ? ~(result >> 1) : result >> 1

    points.push({ lat: lat / factor, lng: lng / factor })
  }

  return points
}

function fmtDuration(mins: number): string {
  if (mins < 60) return `${mins} min`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

function ModeIcon({ costing, className }: { costing: string; className?: string }) {
  const cls = className || 'h-5 w-5'

  if (costing === 'auto') {
    return (
      <svg viewBox="0 0 16 16" fill="none" className={cls}>
        <path d="M4.2 5.4L5.15 3.55C5.38 3.1 5.85 2.81 6.36 2.81H9.64C10.15 2.81 10.62 3.1 10.85 3.55L11.8 5.4C12.48 5.49 13 6.07 13 6.78V10.3C13 10.69 12.69 11 12.3 11H11.95C11.56 11 11.25 10.69 11.25 10.3V9.95H4.75V10.3C4.75 10.69 4.44 11 4.05 11H3.7C3.31 11 3 10.69 3 10.3V6.78C3 6.07 3.52 5.49 4.2 5.4Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
        <path d="M4.85 5.25H11.15" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
        <circle cx="5.1" cy="7.8" r="0.75" fill="currentColor" />
        <circle cx="10.9" cy="7.8" r="0.75" fill="currentColor" />
      </svg>
    )
  }

  if (costing === 'pedestrian') {
    return (
      <svg viewBox="0 0 16 16" fill="none" className={cls}>
        <circle cx="8.35" cy="3.1" r="1.2" fill="currentColor" />
        <path d="M7.15 6.15L8.4 4.95L9.95 5.9M8.35 6.05L7.75 8.15L6 9.55M8.05 6.95L9.55 8.35L10.35 11.05M7.55 8.2L8.75 10.95M6.65 11.3L5.45 13.2M10.7 11.2L11.8 13.2" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 16 16" fill="none" className={cls}>
      <circle cx="4.2" cy="10.5" r="2.1" stroke="currentColor" strokeWidth="1.35" />
      <circle cx="11.8" cy="10.5" r="2.1" stroke="currentColor" strokeWidth="1.35" />
      <path d="M4.2 10.5L6.4 6.35H8.85M7.15 10.5L8.45 7.85L10.05 10.5M8.9 6.35L11.05 6.35M10.1 4.5L11.2 6.35" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SimProgressBar({ durationMs }: { durationMs: number }) {
  const barRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = barRef.current
    if (!el) return
    requestAnimationFrame(() => {
      el.style.width = '100%'
    })
  }, [])
  return (
    <div className="mt-2.5 h-[3px] overflow-hidden rounded-full bg-white/10">
      <div
        ref={barRef}
        className="h-full rounded-full bg-white/40"
        style={{
          width: '0%',
          transition: `width ${durationMs}ms linear`,
        }}
      />
    </div>
  )
}

export default function PhoneMockup() {
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markerRef = useRef<maplibregl.Marker | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const resizeObserverRef = useRef<ResizeObserver | null>(null)
  const animFrameRef = useRef<number | null>(null)
  const simMarkerRef = useRef<maplibregl.Marker | null>(null)
  const simStartRef = useRef(0)
  const originPinRef = useRef<maplibregl.Marker | null>(null)
  const destPinRef = useRef<maplibregl.Marker | null>(null)
  const phaseRef = useRef<Phase>('search')

  const [ready, setReady] = useState(false)
  const [origin, setOrigin] = useState(DEFAULT_ORIGIN.label)
  const [destination, setDestination] = useState('')
  const [originCoords, setOriginCoords] = useState<LatLng>({
    lat: DEFAULT_ORIGIN.lat,
    lng: DEFAULT_ORIGIN.lng,
  })
  const [destinationCoords, setDestinationCoords] = useState<LatLng | null>(null)
  const [previewCoords, setPreviewCoords] = useState<LatLng>({
    lat: DEFAULT_PREVIEW.lat,
    lng: DEFAULT_PREVIEW.lng,
  })
  const [results, setResults] = useState<SearchResult[]>([])
  const [activeField, setActiveField] = useState<ActiveField>(null)
  const [searching, setSearching] = useState(false)
  const [routing, setRouting] = useState(false)
  const [phase, setPhase] = useState<Phase>('search')
  const [routes, setRoutes] = useState<RouteOption[]>([])
  const [selectedRoute, setSelectedRoute] = useState(0)

  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  useEffect(() => {
    setOrigin(DEFAULT_ORIGIN.label)
    setOriginCoords({ lat: DEFAULT_ORIGIN.lat, lng: DEFAULT_ORIGIN.lng })
    setPreviewCoords({ lat: DEFAULT_PREVIEW.lat, lng: DEFAULT_PREVIEW.lng })
    setDestination('')
    setDestinationCoords(null)
  }, [])

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: mapEl.current,
      style: MAP_STYLE,
      center: [DEFAULT_PREVIEW.lng, DEFAULT_PREVIEW.lat],
      zoom: 12.4,
      pitch: 0,
      bearing: 0,
      attributionControl: false,
    })
    map.dragRotate.disable()
    map.touchZoomRotate.disableRotation()
    map.doubleClickZoom.disable()

    markerRef.current = new maplibregl.Marker({
      element: makeBluePinElement(),
      anchor: 'bottom',
    })
      .setLngLat([previewCoords.lng, previewCoords.lat])
      .addTo(map)

    map.on('click', (event) => {
      if (phaseRef.current !== 'search') return
      const clicked = { lat: event.lngLat.lat, lng: event.lngLat.lng }
      setDestination('Pinned location')
      setDestinationCoords(clicked)
      setPreviewCoords(clicked)
      setResults([])
      setActiveField(null)
    })

    const syncSize = () => map.resize()

    mapRef.current = map
    map.on('load', () => {
      fitInitialView(map)
      setReady(true)
      syncSize()
      requestAnimationFrame(syncSize)
      setTimeout(syncSize, 150)
      setTimeout(syncSize, 500)
      setTimeout(syncSize, 1000)

      if (mapEl.current) {
        resizeObserverRef.current = new ResizeObserver(syncSize)
        resizeObserverRef.current.observe(mapEl.current)
      }

      window.addEventListener('resize', syncSize)
    })

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
      simMarkerRef.current?.remove()
      originPinRef.current?.remove()
      destPinRef.current?.remove()
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect()
        resizeObserverRef.current = null
      }
      window.removeEventListener('resize', syncSize)
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const marker = markerRef.current
    if (!map || !marker) return

    marker.setLngLat([previewCoords.lng, previewCoords.lat])
  }, [previewCoords])

  const clearRoute = useCallback(() => {
    const map = mapRef.current
    if (!map) return

    if (map.getLayer(ROUTE_LINE)) map.removeLayer(ROUTE_LINE)
    if (map.getLayer(ROUTE_OUTLINE)) map.removeLayer(ROUTE_OUTLINE)
    if (map.getSource(ROUTE_SOURCE)) map.removeSource(ROUTE_SOURCE)
  }, [])

  const clearPins = useCallback(() => {
    originPinRef.current?.remove()
    originPinRef.current = null
    destPinRef.current?.remove()
    destPinRef.current = null
  }, [])

  const searchPlaces = useCallback(async (query: string): Promise<SearchResult[]> => {
    const res = await fetch(`https://photon.komoot.io/api?q=${encodeURIComponent(query)}&limit=5`)
    if (!res.ok) return []

    const data = await res.json()
    return data.features.map((feature: any) => {
      const props = feature.properties ?? {}
      const shortName =
        props.name ||
        props.city ||
        props.street ||
        props.country ||
        'Pinned location'

      return {
        lat: feature.geometry.coordinates[1],
        lng: feature.geometry.coordinates[0],
        shortName,
        displayName: [props.name, props.city, props.state, props.country].filter(Boolean).join(', ') || shortName,
      }
    })
  }, [])

  useEffect(() => {
    const query = activeField === 'origin' ? origin : destination
    if (!activeField || query.trim().length < 2) {
      setResults([])
      setSearching(false)
      return
    }

    if (debounceRef.current) clearTimeout(debounceRef.current)

    debounceRef.current = setTimeout(async () => {
      setSearching(true)
      try {
        const next = await searchPlaces(query.trim())
        setResults(next)
      } catch {
        setResults([])
      } finally {
        setSearching(false)
      }
    }, 220)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [activeField, destination, origin, searchPlaces])

  const drawRoute = useCallback((points: LatLng[], bottomPad = 40) => {
    const map = mapRef.current
    if (!map || points.length === 0) return

    clearRoute()
    if (!map.isStyleLoaded()) return

    map.addSource(ROUTE_SOURCE, {
      type: 'geojson',
      data: toGeoJSON(points),
    })

    map.addLayer({
      id: ROUTE_OUTLINE,
      type: 'line',
      source: ROUTE_SOURCE,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#5c6773',
        'line-width': 7,
        'line-opacity': 0.22,
      },
    })

    map.addLayer({
      id: ROUTE_LINE,
      type: 'line',
      source: ROUTE_SOURCE,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#00FF94',
        'line-width': 4,
        'line-opacity': 0.96,
      },
    })

    const bounds = new maplibregl.LngLatBounds()
    points.forEach((point) => bounds.extend([point.lng, point.lat]))
    map.fitBounds(bounds, {
      padding: { top: 90, right: 30, bottom: bottomPad, left: 30 },
      duration: 700,
      pitch: 0,
      bearing: 0,
    })
  }, [clearRoute])

  const calculateRoute = useCallback(async (nextOrigin: LatLng, nextDestination: LatLng) => {
    const map = mapRef.current
    if (!map) return

    setRouting(true)

    const modes = [
      { label: 'Drive', costing: 'auto' },
      { label: 'Walk', costing: 'pedestrian' },
      { label: 'Bike', costing: 'bicycle' },
    ] as const

    try {
      const settled = await Promise.allSettled(
        modes.map(async ({ label, costing }) => {
          const res = await fetch('/api/route', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              locations: [
                { lat: nextOrigin.lat, lon: nextOrigin.lng, type: 'break' },
                { lat: nextDestination.lat, lon: nextDestination.lng, type: 'break' },
              ],
              costing,
              directions_options: { units: 'km' },
            }),
          })
          if (!res.ok) return null
          const data = await res.json()
          const trip = data?.trip
          const leg = trip?.legs?.[0]
          if (!leg?.shape) return null

          const mins = Math.round(trip.summary.time / 60)
          return {
            label,
            costing,
            durationMins: mins,
            durationText: fmtDuration(mins),
            distanceKm: Math.round(trip.summary.length * 10) / 10,
            polyline: decodePolyline(leg.shape),
          } as RouteOption
        })
      )

      const allRoutes = settled
        .filter((r): r is PromiseFulfilledResult<RouteOption | null> => r.status === 'fulfilled')
        .map((r) => r.value)
        .filter((r): r is RouteOption => r !== null)

      if (allRoutes.length === 0) {
        clearRoute()
        return
      }

      const avgSpeedKmh: Record<string, number> = { auto: 35, pedestrian: 5, bicycle: 15 }
      const present = new Set(allRoutes.map((r) => r.costing))
      const ref = allRoutes[0]

      for (const { label, costing } of modes) {
        if (!present.has(costing)) {
          const estMins = Math.max(1, Math.round((ref.distanceKm / avgSpeedKmh[costing]) * 60))
          allRoutes.push({
            label,
            costing,
            durationMins: estMins,
            durationText: fmtDuration(estMins),
            distanceKm: ref.distanceKm,
            polyline: ref.polyline,
          })
        }
      }

      const order = ['auto', 'pedestrian', 'bicycle']
      allRoutes.sort((a, b) => order.indexOf(a.costing) - order.indexOf(b.costing))

      setRoutes(allRoutes)
      setSelectedRoute(0)
      setPhase('choose_route')
      markerRef.current?.remove()
      markerRef.current = null
      drawRoute(allRoutes[0].polyline, 260)

      clearPins()
      originPinRef.current = new maplibregl.Marker({
        element: makeGreenPinElement(),
        anchor: 'bottom',
      }).setLngLat([nextOrigin.lng, nextOrigin.lat]).addTo(map)

      destPinRef.current = new maplibregl.Marker({
        element: makeRedPinElement(),
        anchor: 'bottom',
      }).setLngLat([nextDestination.lng, nextDestination.lat]).addTo(map)
    } catch {
      clearRoute()
    } finally {
      setRouting(false)
    }
  }, [clearRoute, clearPins, drawRoute])

  useEffect(() => {
    if (phase !== 'search') return

    if (!destinationCoords) {
      clearRoute()
      const map = mapRef.current
      if (map?.isStyleLoaded()) fitInitialView(map)
      return
    }

    void calculateRoute(originCoords, destinationCoords)
  }, [calculateRoute, clearRoute, destinationCoords, originCoords, phase])

  const selectRouteOption = useCallback((index: number) => {
    setSelectedRoute(index)
    const route = routes[index]
    if (route) drawRoute(route.polyline, 260)
  }, [routes, drawRoute])

  const startSimulation = useCallback(() => {
    const map = mapRef.current
    const route = routes[selectedRoute]
    if (!map || !route || route.polyline.length < 2) return

    setPhase('en_route')

    originPinRef.current?.remove()
    originPinRef.current = null

    simMarkerRef.current?.remove()
    simMarkerRef.current = new maplibregl.Marker({
      element: makeGreenDotElement(),
      anchor: 'center',
    })
      .setLngLat([route.polyline[0].lng, route.polyline[0].lat])
      .addTo(map)

    map.easeTo({
      pitch: 50,
      zoom: 14.5,
      center: [route.polyline[0].lng, route.polyline[0].lat],
      duration: 1200,
    })

    simStartRef.current = performance.now()
    const polyline = route.polyline

    const animate = (now: number) => {
      const elapsed = now - simStartRef.current
      const progress = Math.min(elapsed / SIM_DURATION_MS, 1)

      const totalSegments = polyline.length - 1
      const exactIndex = progress * totalSegments
      const lowerIndex = Math.floor(exactIndex)
      const upperIndex = Math.min(lowerIndex + 1, totalSegments)
      const frac = exactIndex - lowerIndex

      const p1 = polyline[lowerIndex]
      const p2 = polyline[upperIndex]
      const currentLat = p1.lat + (p2.lat - p1.lat) * frac
      const currentLng = p1.lng + (p2.lng - p1.lng) * frac

      simMarkerRef.current?.setLngLat([currentLng, currentLat])
      map.jumpTo({ center: [currentLng, currentLat] })

      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(animate)
      } else {
        animFrameRef.current = null
        simMarkerRef.current?.remove()
        simMarkerRef.current = null
        map.easeTo({ pitch: 0, zoom: 13, duration: 800 })
        setPhase('arrived')
      }
    }

    setTimeout(() => {
      animFrameRef.current = requestAnimationFrame(animate)
    }, 1200)
  }, [routes, selectedRoute])

  const cancelRide = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = null
    }
    simMarkerRef.current?.remove()
    simMarkerRef.current = null
    clearRoute()
    clearPins()

    const map = mapRef.current
    if (map) {
      map.jumpTo({ pitch: 0, bearing: 0 })
    }

    setPhase('search')
    setRoutes([])
    setSelectedRoute(0)
    setDestination('')
    setDestinationCoords(null)
    setPreviewCoords({ lat: DEFAULT_PREVIEW.lat, lng: DEFAULT_PREVIEW.lng })

    if (map) {
      markerRef.current = new maplibregl.Marker({
        element: makeBluePinElement(),
        anchor: 'bottom',
      })
        .setLngLat([DEFAULT_PREVIEW.lng, DEFAULT_PREVIEW.lat])
        .addTo(map)
    }
  }, [clearRoute, clearPins])

  const finishRide = useCallback(() => {
    clearRoute()
    clearPins()

    const map = mapRef.current
    if (map) {
      map.jumpTo({ pitch: 0, bearing: 0 })
    }

    setPhase('search')
    setRoutes([])
    setSelectedRoute(0)
    setDestination('')
    setDestinationCoords(null)
    setPreviewCoords({ lat: DEFAULT_PREVIEW.lat, lng: DEFAULT_PREVIEW.lng })

    if (map) {
      markerRef.current = new maplibregl.Marker({
        element: makeBluePinElement(),
        anchor: 'bottom',
      })
        .setLngLat([DEFAULT_PREVIEW.lng, DEFAULT_PREVIEW.lat])
        .addTo(map)

      setTimeout(() => fitInitialView(map), 100)
    }
  }, [clearRoute, clearPins])

  const selectResult = useCallback((result: SearchResult, field: Exclude<ActiveField, null>) => {
    const map = mapRef.current

    if (field === 'origin') {
      setOrigin(result.shortName)
      setOriginCoords({ lat: result.lat, lng: result.lng })
      if (!destinationCoords) {
        setPreviewCoords({ lat: result.lat, lng: result.lng })
      }
    } else {
      setDestination(result.shortName)
      setDestinationCoords({ lat: result.lat, lng: result.lng })
      setPreviewCoords({ lat: result.lat, lng: result.lng })
    }

    setResults([])
    setActiveField(null)

    if (map) {
      map.flyTo({
        center: [result.lng, result.lat],
        zoom: 14,
        duration: 700,
      })
    }
  }, [destinationCoords])

  const handleSearchAction = useCallback(() => {
    if (activeField && results[0]) {
      selectResult(results[0], activeField)
      return
    }

    if (destinationCoords) {
      void calculateRoute(originCoords, destinationCoords)
      return
    }

    const map = mapRef.current
    if (map) {
      map.flyTo({
        center: [originCoords.lng, originCoords.lat],
        zoom: 14,
        duration: 700,
      })
    }
  }, [activeField, calculateRoute, destinationCoords, originCoords, results, selectResult])

  return (
    <div className="relative h-[680px] w-[320px] flex-shrink-0">
      <div
        className="absolute inset-0 rounded-[50px] bg-[#1a1a1a] p-3"
        style={{
          boxShadow:
            '0 0 0 2px #333, 0 25px 80px rgba(0, 0, 0, 0.5), 0 10px 30px rgba(0, 0, 0, 0.3)',
        }}
      >
        <div className="relative h-full w-full overflow-hidden rounded-[40px] bg-black">
          <div className="absolute left-1/2 top-3 z-30 h-7 w-[100px] -translate-x-1/2 rounded-[20px] bg-black" />

          <div className="absolute inset-0 overflow-hidden bg-[#f5f5f0]">
            <div ref={mapEl} className="phone-map absolute inset-0 z-[1]" />

            {!ready && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#f5f5f0]">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#d7d4ca] border-t-[#52B5E8]" />
              </div>
            )}

            {/* ── SEARCH PHASE ── */}
            {phase === 'search' && (
              <div className="absolute left-3.5 right-3.5 top-[60px] z-20">
                <div className="rounded-[22px] border border-[#ece8df]/90 bg-white/94 p-2 shadow-[0_18px_42px_rgba(0,0,0,0.12)] backdrop-blur-[12px]">
                  <div className="overflow-hidden rounded-[18px] bg-white/98 shadow-[0_3px_14px_rgba(0,0,0,0.06)] ring-1 ring-[#f0ece4]">
                    <div className={`flex items-center gap-2.5 px-3.5 py-2.5 transition-colors ${activeField === 'origin' ? 'bg-[#fcfbf7]' : 'bg-white'}`}>
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ecfff5] text-[#00b86b]">
                        <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
                          <circle cx="8" cy="8" r="3" fill="currentColor" />
                          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.22" />
                        </svg>
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a4a09a]">
                          From
                        </span>
                        <input
                          value={origin}
                          onChange={(event) => {
                            setOrigin(event.target.value)
                            setActiveField('origin')
                            clearRoute()
                          }}
                          onFocus={() => setActiveField('origin')}
                          placeholder="East Legon"
                          className="w-full bg-transparent text-[12px] font-semibold tracking-[-0.01em] text-[#1e1e1b] outline-none placeholder:text-[#8a8a84]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleSearchAction}
                        className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#00FF94] text-black shadow-[0_8px_16px_rgba(0,255,148,0.18)] transition-all hover:scale-[1.02] hover:bg-[#3cffaa]"
                        aria-label="Search places"
                      >
                        {routing || searching ? (
                          <span className="h-3 w-3 animate-spin rounded-full border-2 border-black/20 border-t-black" />
                        ) : (
                          <svg viewBox="0 0 16 16" fill="none" className="h-4 w-4">
                            <circle cx="7" cy="7" r="4.25" stroke="currentColor" strokeWidth="1.6" />
                            <path d="M10.1 10.1L13.3 13.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                          </svg>
                        )}
                      </button>
                    </div>

                    <div className="mx-3.5 h-px bg-[#efebe4]" />

                    <div className={`flex items-center gap-2.5 px-3.5 py-2.5 transition-colors ${activeField === 'destination' ? 'bg-[#fcfbf7]' : 'bg-white'}`}>
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f5f4f1] text-[#303030]">
                        <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
                          <circle cx="8" cy="8" r="2.5" fill="currentColor" />
                        </svg>
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a4a09a]">
                          To
                        </span>
                        <input
                          value={destination}
                          onChange={(event) => {
                            const next = event.target.value
                            setDestination(next)
                            setDestinationCoords(null)
                            setActiveField('destination')
                            clearRoute()
                            if (!next.trim()) {
                              setPreviewCoords({ lat: DEFAULT_PREVIEW.lat, lng: DEFAULT_PREVIEW.lng })
                            }
                          }}
                          onFocus={() => setActiveField('destination')}
                          placeholder="Search for a place or address"
                          className="w-full bg-transparent text-[12px] font-medium tracking-[-0.01em] text-[#1e1e1b] outline-none placeholder:text-[#8f8f88]"
                        />
                      </div>
                    </div>
                  </div>

                  {results.length > 0 && activeField && (
                    <div className="mt-2.5 overflow-hidden rounded-[18px] border border-[#ebe7de] bg-white shadow-[0_10px_24px_rgba(0,0,0,0.12)]">
                      {results.map((result, i) => (
                        <button
                          key={`${i}-${result.lat}-${result.lng}-${result.shortName}`}
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => selectResult(result, activeField)}
                          className="flex w-full items-start gap-3 border-b border-[#f2efe8] px-3.5 py-3 text-left last:border-b-0 hover:bg-[#f8f7f3]"
                        >
                          <span className={`mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full ${activeField === 'origin' ? 'bg-[#ecfff5] text-[#00b86b]' : 'bg-[#f3f2ee] text-[#313131]'}`}>
                            {activeField === 'origin' ? (
                              <svg viewBox="0 0 16 16" fill="none" className="h-3 w-3">
                                <circle cx="8" cy="8" r="3" fill="currentColor" />
                                <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.22" />
                              </svg>
                            ) : (
                              <svg viewBox="0 0 16 16" fill="none" className="h-3 w-3">
                                <path d="M8 1.75C5.51472 1.75 3.5 3.76472 3.5 6.25C3.5 9.625 8 14.25 8 14.25C8 14.25 12.5 9.625 12.5 6.25C12.5 3.76472 10.4853 1.75 8 1.75Z" fill="currentColor" />
                                <circle cx="8" cy="6.25" r="1.6" fill="white" />
                              </svg>
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[11.5px] font-semibold text-[#232323]">
                              {result.shortName}
                            </span>
                            <span className="mt-0.5 block truncate text-[10.5px] text-[#787878]">
                              {result.displayName}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── CHOOSE ROUTE PHASE ── */}
            {phase === 'choose_route' && (
              <div className="absolute bottom-0 left-0 right-0 z-[25] rounded-t-[28px] bg-white px-4 pb-8 pt-3 shadow-[0_-12px_40px_rgba(0,0,0,0.12)]">
                <div className="mx-auto mb-4 h-[5px] w-10 rounded-full bg-[#ddd9d2]" />

                <div className="flex gap-2">
                  {routes.map((route, i) => {
                    const active = selectedRoute === i
                    return (
                      <button
                        key={route.costing}
                        onClick={() => selectRouteOption(i)}
                        className={`flex-1 rounded-[14px] px-1 py-2 text-center transition-all duration-200 ${
                          active
                            ? 'bg-[#1e1e1b] shadow-[0_4px_20px_rgba(0,0,0,0.18)]'
                            : 'bg-[#f7f6f3] ring-1 ring-[#eae7e0] hover:bg-[#f0efec]'
                        }`}
                      >
                        <div className="mx-auto mb-0.5 flex h-5 w-5 items-center justify-center">
                          <ModeIcon
                            costing={route.costing}
                            className={`h-[14px] w-[14px] ${active ? 'text-white/80' : 'text-[#666]'}`}
                          />
                        </div>
                        <div className={`text-[8px] font-bold uppercase tracking-[0.14em] ${active ? 'text-white/45' : 'text-[#a4a09a]'}`}>
                          {route.label}
                        </div>
                        <div className={`mt-0.5 font-display text-[14px] font-bold tracking-tight ${active ? 'text-white' : 'text-[#1e1e1b]'}`}>
                          {route.durationText}
                        </div>
                        <div className={`text-[9.5px] ${active ? 'text-white/35' : 'text-[#b0ada6]'}`}>
                          {route.distanceKm} km
                        </div>
                      </button>
                    )
                  })}
                </div>

                <div className="mx-auto mt-3 flex max-w-[220px] items-center justify-center gap-5 border-t border-[#f0ece4] pt-2.5">
                  <div className="text-center">
                    <div className="font-display text-[16px] font-bold tracking-tight text-[#1e1e1b]">
                      {routes[selectedRoute]?.durationText}
                    </div>
                    <div className="mt-0.5 text-[8px] font-semibold uppercase tracking-[0.16em] text-[#a4a09a]">
                      Duration
                    </div>
                  </div>
                  <div className="h-7 w-px bg-[#e8e5de]" />
                  <div className="text-center">
                    <div className="font-display text-[16px] font-bold tracking-tight text-[#1e1e1b]">
                      {routes[selectedRoute]?.distanceKm} km
                    </div>
                    <div className="mt-0.5 text-[8px] font-semibold uppercase tracking-[0.16em] text-[#a4a09a]">
                      Distance
                    </div>
                  </div>
                </div>

                <button
                  onClick={startSimulation}
                  className="mt-4 w-full rounded-[16px] bg-[#1e1e1b] py-3.5 text-[13px] font-semibold tracking-wide text-white shadow-[0_4px_16px_rgba(0,0,0,0.12)] transition-all hover:bg-[#333] active:scale-[0.98]"
                >
                  Request Ride
                </button>
              </div>
            )}

            {/* ── EN ROUTE PHASE ── */}
            {phase === 'en_route' && (
              <>
                <div className="absolute left-3.5 right-3.5 top-[48px] z-[25] overflow-hidden rounded-[18px] bg-[#1e1e1b]/95 px-4 py-3.5 shadow-[0_8px_24px_rgba(0,0,0,0.2)] backdrop-blur-md">
                  <div className="flex items-center gap-3">
                    <div className="flex h-7 w-7 items-center justify-center">
                      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4 text-white/90">
                        <path d="M10 2L3 18h14L10 2z" fill="currentColor" />
                      </svg>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold tracking-wide text-white">
                        En route to destination
                      </div>
                      {destination && (
                        <div className="mt-0.5 truncate text-[11px] text-white/50">
                          {destination}
                        </div>
                      )}
                    </div>
                  </div>
                  <SimProgressBar durationMs={SIM_DURATION_MS} />
                </div>

                <div className="absolute bottom-[24px] left-3.5 right-3.5 z-[25]">
                  <button
                    onClick={cancelRide}
                    className="w-full rounded-[16px] bg-[#ef4444] py-3.5 text-[13px] font-semibold tracking-wide text-white shadow-[0_8px_20px_rgba(239,68,68,0.3)] transition-colors hover:bg-[#dc2626]"
                  >
                    Cancel Ride
                  </button>
                </div>
              </>
            )}

            {/* ── ARRIVED PHASE ── */}
            {phase === 'arrived' && (
              <div className="absolute inset-0 z-[25] flex items-end">
                <div className="absolute inset-0 bg-black/5" />
                <div className="relative w-full rounded-t-[28px] bg-white px-5 pb-8 pt-6 shadow-[0_-12px_40px_rgba(0,0,0,0.15)]">
                  <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#e0ddd6]" />
                  <div className="flex flex-col items-center text-center">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#f5f4f1]">
                      <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6 text-[#1e1e1b]">
                        <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <h3 className="text-[20px] font-bold tracking-tight text-[#1e1e1b]">
                      You&apos;ve arrived!
                    </h3>
                    {destination && (
                      <p className="mt-1.5 text-[14px] text-[#8a8a84]">
                        {destination}
                      </p>
                    )}
                    <button
                      onClick={finishRide}
                      className="mt-5 w-full rounded-[16px] bg-[#1e1e1b] py-3.5 text-[13px] font-semibold tracking-wide text-white transition-colors hover:bg-[#333]"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="absolute bottom-3 left-1/2 z-20 h-[5px] w-[118px] -translate-x-1/2 rounded-full bg-black/18" />
          </div>
        </div>
      </div>
    </div>
  )
}
