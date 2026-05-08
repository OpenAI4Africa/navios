'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'

// ── Types ───────────────────────────────────────────────────────────────────

type Tab = 'route' | 'tracking' | 'styling'
type OutputTab = 'console' | 'code'
type Mode = 'drive' | 'walk' | 'bicycle'
type Costing = 'auto' | 'pedestrian' | 'bicycle'
type StylePreset = 'default' | 'dark' | 'satellite' | 'navigation' | 'minimal'
type SimSpeed = 1 | 2 | 4

interface LatLng {
  lat: number
  lng: number
}

interface SearchResult extends LatLng {
  displayName: string
  shortName: string
}

interface RouteData {
  durationSeconds: number
  durationText: string
  distanceMeters: number
  distanceText: string
  polyline: LatLng[]
}

interface LogEntry {
  time: string
  message: string
  type: 'info' | 'success' | 'error' | 'action'
}

// ── Constants ───────────────────────────────────────────────────────────────

const TABS: { id: Tab; label: string }[] = [
  { id: 'route', label: 'Route' },
  { id: 'tracking', label: 'Live Tracking' },
  { id: 'styling', label: 'Styling' },
]

const MODES: { id: Mode; label: string }[] = [
  { id: 'drive', label: 'Drive' },
  { id: 'walk', label: 'Walk' },
  { id: 'bicycle', label: 'Bike' },
]

const COSTING_MAP: Record<Mode, Costing> = {
  drive: 'auto',
  walk: 'pedestrian',
  bicycle: 'bicycle',
}

const STYLE_PRESETS: { id: StylePreset; label: string; url: string }[] = [
  { id: 'default', label: 'Default', url: 'https://tiles.openfreemap.org/styles/liberty' },
  { id: 'dark', label: 'Dark Mode', url: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json' },
  { id: 'satellite', label: 'Satellite', url: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json' },
  { id: 'navigation', label: 'Navigation', url: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json' },
  { id: 'minimal', label: 'Minimal', url: 'https://basemaps.cartocdn.com/gl/positron-nolabels-gl-style/style.json' },
]

const INITIAL_CENTER: LatLng = { lat: 5.6037, lng: -0.187 }
const ROUTE_SOURCE = 'pg-route'
const ROUTE_OUTLINE = 'pg-route-outline'
const ROUTE_LINE = 'pg-route-line'
const BASE_SIM_MS = 30_000

// ── Utilities ───────────────────────────────────────────────────────────────

function ts(): string {
  const d = new Date()
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

function decodePoly(encoded: string): LatLng[] {
  const factor = 1e6
  const pts: LatLng[] = []
  let i = 0,
    lat = 0,
    lng = 0
  while (i < encoded.length) {
    let shift = 0,
      result = 0,
      byte: number
    do {
      byte = encoded.charCodeAt(i++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)
    lat += result & 1 ? ~(result >> 1) : result >> 1
    shift = 0
    result = 0
    do {
      byte = encoded.charCodeAt(i++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)
    lng += result & 1 ? ~(result >> 1) : result >> 1
    pts.push({ lat: lat / factor, lng: lng / factor })
  }
  return pts
}

function fmtDur(s: number): string {
  if (s < 60) return '1 min'
  const h = Math.floor(s / 3600)
  const m = Math.round((s % 3600) / 60)
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} hr`
  return `${h} hr ${m} min`
}

function fmtDist(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`
  const km = meters / 1000
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`
}

function dist(a: LatLng, b: LatLng): number {
  return Math.sqrt((a.lat - b.lat) ** 2 + (a.lng - b.lng) ** 2)
}

function pinEl(color: string): HTMLDivElement {
  const el = document.createElement('div')
  el.innerHTML = `<svg width="28" height="36" viewBox="0 0 28 36" fill="none"><path d="M14 2C8.477 2 4 6.477 4 12c0 8 10 20 10 20s10-12 10-20c0-5.523-4.477-10-10-10z" fill="${color}"/><circle cx="14" cy="12" r="4" fill="white"/></svg>`
  el.style.cssText = 'width:28px;height:36px'
  return el
}

function driverDotEl(): HTMLDivElement {
  const el = document.createElement('div')
  el.style.cssText =
    'width:16px;height:16px;border-radius:50%;background:#00FF94;border:3px solid white;box-shadow:0 0 12px rgba(0,255,148,0.5),0 2px 4px rgba(0,0,0,0.3)'
  return el
}

function addRouteToMap(
  map: maplibregl.Map,
  polyline: LatLng[],
  color: string,
  weight: number,
  opacity: number,
) {
  if (map.getLayer(ROUTE_LINE)) map.removeLayer(ROUTE_LINE)
  if (map.getLayer(ROUTE_OUTLINE)) map.removeLayer(ROUTE_OUTLINE)
  if (map.getSource(ROUTE_SOURCE)) map.removeSource(ROUTE_SOURCE)

  map.addSource(ROUTE_SOURCE, {
    type: 'geojson',
    data: {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: polyline.map((p) => [p.lng, p.lat]),
      },
    },
  })

  map.addLayer({
    id: ROUTE_OUTLINE,
    type: 'line',
    source: ROUTE_SOURCE,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': '#4b5563', 'line-width': weight + 3, 'line-opacity': 0.18 },
  })

  map.addLayer({
    id: ROUTE_LINE,
    type: 'line',
    source: ROUTE_SOURCE,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': color, 'line-width': weight, 'line-opacity': opacity },
  })
}

function applyLayerVis(
  map: maplibregl.Map,
  state: { roads: boolean; labels: boolean; buildings: boolean; traffic: boolean },
) {
  try {
    const style = map.getStyle()
    if (!style?.layers) return
    for (const layer of style.layers) {
      const id = layer.id.toLowerCase()
      const sl = (
        'source-layer' in layer ? ((layer as Record<string, unknown>)['source-layer'] as string) || '' : ''
      ).toLowerCase()

      if (layer.type === 'symbol') {
        map.setLayoutProperty(layer.id, 'visibility', state.labels ? 'visible' : 'none')
      }
      if ((sl.includes('building') || id.includes('building')) && layer.type === 'fill') {
        map.setLayoutProperty(layer.id, 'visibility', state.buildings ? 'visible' : 'none')
      }
      if (
        (sl.includes('road') || sl.includes('transportation') || id.includes('road')) &&
        layer.type === 'line' &&
        layer.id !== ROUTE_LINE &&
        layer.id !== ROUTE_OUTLINE
      ) {
        map.setLayoutProperty(layer.id, 'visibility', state.roads ? 'visible' : 'none')
      }
    }
  } catch {
    /* style may not be ready */
  }
}

function ModeIcon({ mode }: { mode: Mode }) {
  if (mode === 'drive') {
    return (
      <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
        <path d="M4.2 5.4L5.15 3.55C5.38 3.1 5.85 2.81 6.36 2.81H9.64C10.15 2.81 10.62 3.1 10.85 3.55L11.8 5.4C12.48 5.49 13 6.07 13 6.78V10.3C13 10.69 12.69 11 12.3 11H11.95C11.56 11 11.25 10.69 11.25 10.3V9.95H4.75V10.3C4.75 10.69 4.44 11 4.05 11H3.7C3.31 11 3 10.69 3 10.3V6.78C3 6.07 3.52 5.49 4.2 5.4Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
        <path d="M4.85 5.25H11.15" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
        <circle cx="5.1" cy="7.8" r="0.75" fill="currentColor" />
        <circle cx="10.9" cy="7.8" r="0.75" fill="currentColor" />
      </svg>
    )
  }
  if (mode === 'walk') {
    return (
      <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
        <circle cx="8.35" cy="3.1" r="1.2" fill="currentColor" />
        <path d="M7.15 6.15L8.4 4.95L9.95 5.9M8.35 6.05L7.75 8.15L6 9.55M8.05 6.95L9.55 8.35L10.35 11.05M7.55 8.2L8.75 10.95M6.65 11.3L5.45 13.2M10.7 11.2L11.8 13.2" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
      <circle cx="4.2" cy="10.5" r="2.1" stroke="currentColor" strokeWidth="1.35" />
      <circle cx="11.8" cy="10.5" r="2.1" stroke="currentColor" strokeWidth="1.35" />
      <path d="M4.2 10.5L6.4 6.35H8.85M7.15 10.5L8.45 7.85L10.05 10.5M8.9 6.35L11.05 6.35M10.1 4.5L11.2 6.35" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// ── Component ───────────────────────────────────────────────────────────────

export default function Playground() {
  // ── State ──

  const [activeTab, setActiveTab] = useState<Tab>('route')
  const [outputTab, setOutputTab] = useState<OutputTab>('console')

  const [mode, setMode] = useState<Mode>('drive')
  const [origin, setOrigin] = useState('East Legon')
  const [dest, setDest] = useState('')
  const [originCoords, setOriginCoords] = useState<LatLng | null>({ lat: 5.6404, lng: -0.1527 })
  const [destCoords, setDestCoords] = useState<LatLng | null>(null)
  const [originResults, setOriginResults] = useState<SearchResult[]>([])
  const [destResults, setDestResults] = useState<SearchResult[]>([])
  const [showOrigin, setShowOrigin] = useState(false)
  const [showDest, setShowDest] = useState(false)
  const [routeData, setRouteData] = useState<RouteData | null>(null)
  const [routeLoading, setRouteLoading] = useState(false)
  const [routeError, setRouteError] = useState<string | null>(null)

  const [stylePreset, setStylePreset] = useState<StylePreset>('default')
  const [routeColor, setRouteColor] = useState('#3b82f6')
  const [routeWeight, setRouteWeight] = useState(5)
  const [routeOpacity, setRouteOpacity] = useState(0.8)
  const [layers, setLayers] = useState({
    roads: true,
    labels: true,
    buildings: true,
    traffic: false,
  })

  const [simulating, setSimulating] = useState(false)
  const [simSpeed, setSimSpeed] = useState<SimSpeed>(1)

  const [logs, setLogs] = useState<LogEntry[]>([])
  const [mapReady, setMapReady] = useState(false)

  // ── Refs ──

  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const originPin = useRef<maplibregl.Marker | null>(null)
  const destPin = useRef<maplibregl.Marker | null>(null)
  const driverPin = useRef<maplibregl.Marker | null>(null)
  const animRef = useRef<number | null>(null)
  const simStartRef = useRef(0)
  const requestId = useRef(0)
  const consoleEl = useRef<HTMLDivElement>(null)

  const routeDataRef = useRef<RouteData | null>(null)
  const routeStyleRef = useRef({ color: '#3b82f6', weight: 5, opacity: 0.8 })
  const layersRef = useRef({ roads: true, labels: true, buildings: true, traffic: false })
  const originCoordsRef = useRef<LatLng | null>({ lat: 5.6404, lng: -0.1527 })
  const destCoordsRef = useRef<LatLng | null>(null)
  const styleChangePending = useRef(false)

  useEffect(() => {
    routeDataRef.current = routeData
  }, [routeData])
  useEffect(() => {
    routeStyleRef.current = { color: routeColor, weight: routeWeight, opacity: routeOpacity }
  }, [routeColor, routeWeight, routeOpacity])
  useEffect(() => {
    layersRef.current = layers
  }, [layers])
  useEffect(() => {
    originCoordsRef.current = originCoords
  }, [originCoords])
  useEffect(() => {
    destCoordsRef.current = destCoords
  }, [destCoords])

  // ── Logging ──

  const addLog = useCallback((message: string, type: LogEntry['type'] = 'info') => {
    setLogs((prev) => [...prev, { time: ts(), message, type }])
    setTimeout(() => consoleEl.current?.scrollTo({ top: 99999, behavior: 'smooth' }), 16)
  }, [])

  // ── Map Init ──

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: mapEl.current,
      style: STYLE_PRESETS[0].url,
      center: [INITIAL_CENTER.lng, INITIAL_CENTER.lat],
      zoom: 12,
      pitch: 0,
      bearing: 0,
      attributionControl: false,
    })

    map.dragRotate.disable()
    map.touchZoomRotate.disableRotation()
    mapRef.current = map

    map.on('load', () => {
      setMapReady(true)
      map.resize()
      setTimeout(() => map.resize(), 200)
      addLog('naviOS SDK initialized', 'success')
      addLog('Map ready — search for locations or drop pins', 'success')
    })

    map.on('idle', () => {
      if (!styleChangePending.current) return
      styleChangePending.current = false

      if (!map.isStyleLoaded()) return

      const rd = routeDataRef.current
      const rs = routeStyleRef.current
      if (rd && rd.polyline.length > 0 && !map.getSource(ROUTE_SOURCE)) {
        try {
          addRouteToMap(map, rd.polyline, rs.color, rs.weight, rs.opacity)
        } catch {
          /* style not fully ready */
        }
      }
      try {
        applyLayerVis(map, layersRef.current)
      } catch {
        /* style not fully ready */
      }
    })

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      driverPin.current?.remove()
      originPin.current?.remove()
      destPin.current?.remove()
      map.remove()
      mapRef.current = null
    }
  }, [addLog])

  // ── Search ──

  const search = useCallback(async (query: string, bias: LatLng): Promise<SearchResult[]> => {
    if (query.length < 2) return []
    try {
      const p = new URLSearchParams({ q: query, limit: '5', lat: String(bias.lat), lon: String(bias.lng) })
      const res = await fetch(`https://photon.komoot.io/api?${p}`)
      if (!res.ok) return []
      const data = await res.json()
      return (data.features as Record<string, unknown>[])
        .map((f: Record<string, unknown>) => {
          const props = (f.properties ?? {}) as Record<string, string>
          const geo = f.geometry as { coordinates: number[] }
          const shortName = props.name || props.city || props.street || props.country || 'Location'
          return {
            lat: geo.coordinates[1],
            lng: geo.coordinates[0],
            shortName,
            displayName:
              [props.name, props.city, props.state, props.country].filter(Boolean).join(', ') ||
              shortName,
          }
        })
        .sort((a: SearchResult, b: SearchResult) => dist(a, bias) - dist(b, bias))
        .slice(0, 5)
    } catch {
      return []
    }
  }, [])

  useEffect(() => {
    if (!origin.trim() || origin.length < 2 || originCoords) {
      setOriginResults([])
      return
    }
    const timer = setTimeout(async () => {
      const r = await search(origin, INITIAL_CENTER)
      setOriginResults(r)
      setShowOrigin(r.length > 0)
    }, 250)
    return () => clearTimeout(timer)
  }, [origin, originCoords, search])

  useEffect(() => {
    if (!dest.trim() || dest.length < 2 || destCoords) {
      setDestResults([])
      return
    }
    const timer = setTimeout(async () => {
      const r = await search(dest, originCoords ?? INITIAL_CENTER)
      setDestResults(r)
      setShowDest(r.length > 0)
    }, 250)
    return () => clearTimeout(timer)
  }, [dest, destCoords, search, originCoords])

  // ── Route Drawing ──

  const clearRoute = useCallback(() => {
    const map = mapRef.current
    if (!map) return
    if (map.getLayer(ROUTE_LINE)) map.removeLayer(ROUTE_LINE)
    if (map.getLayer(ROUTE_OUTLINE)) map.removeLayer(ROUTE_OUTLINE)
    if (map.getSource(ROUTE_SOURCE)) map.removeSource(ROUTE_SOURCE)
    originPin.current?.remove()
    destPin.current?.remove()
    originPin.current = null
    destPin.current = null
  }, [])

  // ── Route Calculation ──

  const calcRoute = useCallback(async () => {
    if (!originCoords || !destCoords) {
      addLog('Select both origin and destination', 'error')
      return
    }

    const rid = ++requestId.current
    setRouteLoading(true)
    setRouteError(null)
    addLog(`Calculating ${mode} route…`, 'action')

    try {
      const res = await fetch('/api/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locations: [
            { lat: originCoords.lat, lon: originCoords.lng, type: 'break' },
            { lat: destCoords.lat, lon: destCoords.lng, type: 'break' },
          ],
          costing: COSTING_MAP[mode],
          directions_options: { units: 'km' },
        }),
      })

      if (!res.ok) {
        let msg = `Routing failed (${res.status})`
        try {
          const d = await res.json()
          if (typeof d?.error === 'string' && d.error.trim()) msg = d.error
        } catch {
          /* ignore */
        }
        throw new Error(msg)
      }
      if (rid !== requestId.current) return

      const data = await res.json()
      const leg = data.trip.legs[0]
      const summary = data.trip.summary
      const polyline = decodePoly(leg.shape)
      const secs = Math.round(summary.time)
      const meters = Math.round(summary.length * 1000)

      const route: RouteData = {
        durationSeconds: secs,
        durationText: fmtDur(secs),
        distanceMeters: meters,
        distanceText: fmtDist(meters),
        polyline,
      }
      setRouteData(route)

      const map = mapRef.current
      if (map?.isStyleLoaded()) {
        clearRoute()
        addRouteToMap(map, polyline, routeColor, routeWeight, routeOpacity)

        originPin.current = new maplibregl.Marker({ element: pinEl('#34d399'), anchor: 'bottom' })
          .setLngLat([originCoords.lng, originCoords.lat])
          .addTo(map)
        destPin.current = new maplibregl.Marker({ element: pinEl('#f87171'), anchor: 'bottom' })
          .setLngLat([destCoords.lng, destCoords.lat])
          .addTo(map)

        const bounds = new maplibregl.LngLatBounds()
        polyline.forEach((p) => bounds.extend([p.lng, p.lat]))
        map.fitBounds(bounds, { padding: 50, duration: 800 })
      }

      addLog(`Route: ${route.distanceText}, ${route.durationText}`, 'success')
    } catch (e: unknown) {
      if (rid !== requestId.current) return
      const msg = e instanceof Error ? e.message : 'Route calculation failed'
      setRouteError(msg)
      addLog(msg, 'error')
    } finally {
      if (rid === requestId.current) setRouteLoading(false)
    }
  }, [originCoords, destCoords, mode, routeColor, routeWeight, routeOpacity, addLog, clearRoute])

  // ── Route Appearance (live update) ──

  useEffect(() => {
    const map = mapRef.current
    if (!map || !routeData) return
    try {
      if (map.getLayer(ROUTE_LINE)) {
        map.setPaintProperty(ROUTE_LINE, 'line-color', routeColor)
        map.setPaintProperty(ROUTE_LINE, 'line-width', routeWeight)
        map.setPaintProperty(ROUTE_LINE, 'line-opacity', routeOpacity)
        map.setPaintProperty(ROUTE_OUTLINE, 'line-width', routeWeight + 3)
      }
    } catch {
      /* ignore */
    }
  }, [routeColor, routeWeight, routeOpacity, routeData])

  // ── Layer Visibility ──

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || !map.isStyleLoaded()) return
    try {
      applyLayerVis(map, layers)
    } catch {
      /* style may still be loading */
    }
  }, [layers, mapReady])

  // ── Preset Change ──

  const changePreset = useCallback(
    (preset: StylePreset) => {
      setStylePreset(preset)
      const url = STYLE_PRESETS.find((p) => p.id === preset)!.url
      const map = mapRef.current
      if (!map) return
      styleChangePending.current = true
      map.setStyle(url)
      addLog(`Style preset: ${preset}`, 'action')
    },
    [addLog],
  )

  // ── Tracking Simulation ──

  const startSim = useCallback(() => {
    const map = mapRef.current
    const rd = routeData
    if (!map || !rd || rd.polyline.length < 2) return

    setSimulating(true)
    addLog('Tracking simulation started', 'action')

    originPin.current?.remove()
    originPin.current = null

    driverPin.current?.remove()
    driverPin.current = new maplibregl.Marker({ element: driverDotEl(), anchor: 'center' })
      .setLngLat([rd.polyline[0].lng, rd.polyline[0].lat])
      .addTo(map)

    map.easeTo({
      pitch: 45,
      zoom: 14.5,
      center: [rd.polyline[0].lng, rd.polyline[0].lat],
      duration: 1000,
    })

    simStartRef.current = performance.now()
    const polyline = rd.polyline
    const duration = BASE_SIM_MS / simSpeed

    const animate = (now: number) => {
      const progress = Math.min((now - simStartRef.current) / duration, 1)
      const total = polyline.length - 1
      const exact = progress * total
      const lo = Math.floor(exact)
      const hi = Math.min(lo + 1, total)
      const frac = exact - lo

      const lat = polyline[lo].lat + (polyline[hi].lat - polyline[lo].lat) * frac
      const lng = polyline[lo].lng + (polyline[hi].lng - polyline[lo].lng) * frac

      driverPin.current?.setLngLat([lng, lat])
      map.jumpTo({ center: [lng, lat] })

      if (progress < 1) {
        animRef.current = requestAnimationFrame(animate)
      } else {
        animRef.current = null
        driverPin.current?.remove()
        driverPin.current = null
        map.easeTo({ pitch: 0, zoom: 13, duration: 800 })
        setSimulating(false)
        addLog('Driver arrived at destination', 'success')
      }
    }

    setTimeout(() => {
      animRef.current = requestAnimationFrame(animate)
    }, 1000)
  }, [routeData, simSpeed, addLog])

  const stopSim = useCallback(() => {
    if (animRef.current) {
      cancelAnimationFrame(animRef.current)
      animRef.current = null
    }
    driverPin.current?.remove()
    driverPin.current = null

    const map = mapRef.current
    if (map) map.easeTo({ pitch: 0, duration: 500 })

    const oc = originCoordsRef.current
    if (map && oc) {
      originPin.current = new maplibregl.Marker({ element: pinEl('#34d399'), anchor: 'bottom' })
        .setLngLat([oc.lng, oc.lat])
        .addTo(map)
    }

    setSimulating(false)
    addLog('Simulation stopped', 'info')
  }, [addLog])

  // ── Code Generation ──

  const codeOutput = useMemo(() => {
    const lines: string[] = []
    lines.push("import { Navios } from '@navios-sdk/web'")
    lines.push('')
    lines.push('const nav = new Navios()')
    lines.push('const map = nav.map({')
    lines.push("  container: 'map',")
    if (stylePreset !== 'default') {
      const url = STYLE_PRESETS.find((p) => p.id === stylePreset)?.url
      lines.push(`  style: '${url}',`)
    }
    if (originCoords) {
      lines.push(
        `  center: { lat: ${originCoords.lat.toFixed(4)}, lng: ${originCoords.lng.toFixed(4)} },`,
      )
    }
    lines.push('  zoom: 13')
    lines.push('})')

    if (routeData && originCoords && destCoords) {
      lines.push('')
      lines.push('const route = await nav.route({')
      lines.push(
        `  origin: { lat: ${originCoords.lat.toFixed(4)}, lng: ${originCoords.lng.toFixed(4)} },`,
      )
      lines.push(
        `  destination: { lat: ${destCoords.lat.toFixed(4)}, lng: ${destCoords.lng.toFixed(4)} },`,
      )
      lines.push(`  mode: '${mode}'`)
      lines.push('})')
      lines.push('')

      const custom = routeColor !== '#3b82f6' || routeWeight !== 5 || routeOpacity !== 0.8
      if (custom) {
        lines.push('map.drawRoute(route.polyline, {')
        if (routeColor !== '#3b82f6') lines.push(`  color: '${routeColor}',`)
        if (routeWeight !== 5) lines.push(`  width: ${routeWeight},`)
        if (routeOpacity !== 0.8) lines.push(`  opacity: ${routeOpacity}`)
        lines.push('})')
      } else {
        lines.push('map.drawRoute(route.polyline)')
      }
      lines.push('map.fitRoute(route.polyline)')
    }

    return lines.join('\n')
  }, [stylePreset, originCoords, destCoords, routeData, mode, routeColor, routeWeight, routeOpacity])

  // ── Handlers ──

  function pickOrigin(r: SearchResult) {
    setOrigin(r.shortName)
    setOriginCoords({ lat: r.lat, lng: r.lng })
    setShowOrigin(false)
    setRouteData(null)
    clearRoute()
    addLog(`Origin: ${r.shortName}`, 'info')
    mapRef.current?.flyTo({ center: [r.lng, r.lat], zoom: 14, duration: 700 })
  }

  function pickDest(r: SearchResult) {
    setDest(r.shortName)
    setDestCoords({ lat: r.lat, lng: r.lng })
    setShowDest(false)
    setRouteData(null)
    clearRoute()
    addLog(`Destination: ${r.shortName}`, 'info')
    mapRef.current?.flyTo({ center: [r.lng, r.lat], zoom: 14, duration: 700 })
  }

  function toggleLayer(key: keyof typeof layers) {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="pt-14 h-screen flex">
      {/* ── LEFT PANEL ── */}
      <div className="w-[480px] flex-shrink-0 flex flex-col border-r border-border">
        {/* Tab Bar */}
        <div className="px-5 pt-5">
          <div className="flex gap-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                  activeTab === tab.id
                    ? 'bg-accent text-black font-semibold shadow-glow-sm'
                    : 'text-muted-2 hover:text-foreground hover:bg-overlay/[0.04]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto min-h-0 px-5 py-6">
          <div className="space-y-5">
            {/* ── ROUTE ── */}
            {activeTab === 'route' && (
              <>
                <div>
                  <p className="font-mono text-accent text-[13px] leading-relaxed">
                    nav.route({'{'} origin, destination, mode? {'}'})
                  </p>
                  <p className="text-muted text-[13px] mt-2 leading-relaxed">
                    Search for locations using autocomplete, then calculate route.
                  </p>
                </div>

                {/* Mode Selector */}
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-dim font-medium mb-2.5">
                    mode
                  </label>
                  <div className="flex rounded-xl border border-border-2 p-1 bg-surface">
                    {MODES.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setMode(m.id)}
                        className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-[12px] font-semibold transition-all duration-150 ${
                          mode === m.id
                            ? 'bg-accent text-black shadow-sm'
                            : 'text-muted-2 hover:text-foreground'
                        }`}
                      >
                        <ModeIcon mode={m.id} />
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Origin */}
                <div className="relative z-20">
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-dim font-medium mb-2.5">
                    origin
                  </label>
                  <div className="relative">
                    <input
                      value={origin}
                      onChange={(e) => {
                        setOrigin(e.target.value)
                        setOriginCoords(null)
                        setRouteData(null)
                        clearRoute()
                      }}
                      onFocus={() => originResults.length > 0 && setShowOrigin(true)}
                      onBlur={() => setTimeout(() => setShowOrigin(false), 150)}
                      placeholder="Search or drop pin..."
                      className="w-full bg-surface-2 border border-border-2 rounded-xl px-4 py-3 text-[13px] text-foreground placeholder:text-dim outline-none focus:border-accent/40 transition-colors"
                    />
                    {originCoords && (
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-accent"
                      >
                        <circle cx="8" cy="8" r="3" fill="currentColor" />
                        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.3" />
                      </svg>
                    )}
                  </div>
                  {showOrigin && originResults.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border border-border-2 bg-surface-2 shadow-float overflow-hidden z-40">
                      {originResults.map((r, i) => (
                        <button
                          key={`${i}-${r.lat}-${r.lng}-${r.shortName}`}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => pickOrigin(r)}
                          className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-surface-3 transition-colors border-b border-border last:border-0"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[12px] font-medium text-foreground">
                              {r.shortName}
                            </span>
                            <span className="block truncate text-[11px] text-muted mt-0.5">
                              {r.displayName}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Destination */}
                <div className="relative z-10">
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-dim font-medium mb-2.5">
                    destination
                  </label>
                  <div className="relative">
                    <input
                      value={dest}
                      onChange={(e) => {
                        setDest(e.target.value)
                        setDestCoords(null)
                        setRouteData(null)
                        clearRoute()
                      }}
                      onFocus={() => destResults.length > 0 && setShowDest(true)}
                      onBlur={() => setTimeout(() => setShowDest(false), 150)}
                      placeholder="Search or drop pin..."
                      className="w-full bg-surface-2 border border-border-2 rounded-xl px-4 py-3 text-[13px] text-foreground placeholder:text-dim outline-none focus:border-accent/40 transition-colors"
                    />
                    {destCoords && (
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-red-400"
                      >
                        <circle cx="8" cy="8" r="2.5" fill="currentColor" />
                      </svg>
                    )}
                  </div>
                  {showDest && destResults.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border border-border-2 bg-surface-2 shadow-float overflow-hidden z-40">
                      {destResults.map((r, i) => (
                        <button
                          key={`${i}-${r.lat}-${r.lng}-${r.shortName}`}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => pickDest(r)}
                          className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-surface-3 transition-colors border-b border-border last:border-0"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[12px] font-medium text-foreground">
                              {r.shortName}
                            </span>
                            <span className="block truncate text-[11px] text-muted mt-0.5">
                              {r.displayName}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Calculate */}
                <button
                  onClick={calcRoute}
                  disabled={routeLoading || !originCoords || !destCoords}
                  className="w-full rounded-xl bg-accent py-3 text-[13px] font-semibold text-black transition-all hover:bg-accent-bright disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
                >
                  {routeLoading ? 'Calculating…' : 'Calculate Route'}
                </button>

                {/* Result */}
                {routeData && (
                  <div className="rounded-xl border border-accent/10 bg-accent/[0.04] p-4 anim-fade-up">
                    <div className="flex items-baseline gap-4">
                      <span className="text-xl font-bold tracking-tight font-display">
                        {routeData.durationText}
                      </span>
                      <span className="text-[12px] text-muted-2">
                        {routeData.distanceText} ·{' '}
                        {mode === 'drive' ? 'Driving' : mode === 'walk' ? 'Walking' : 'Cycling'}
                      </span>
                    </div>
                  </div>
                )}

                {routeError && (
                  <div className="rounded-xl border border-red-500/20 bg-red-500/[0.04] px-4 py-3 text-[12px] text-red-400">
                    {routeError}
                  </div>
                )}
              </>
            )}

            {/* ── LIVE TRACKING ── */}
            {activeTab === 'tracking' && (
              <>
                <div>
                  <p className="font-mono text-accent text-[13px] leading-relaxed">
                    marker.setPosition({'{'} lat, lng {'}'})
                  </p>
                  <p className="text-muted text-[13px] mt-2 leading-relaxed">
                    Simulate driver moving along the calculated route.
                  </p>
                </div>

                {!routeData ? (
                  <div className="rounded-xl border border-accent/15 bg-accent/[0.03] p-5 text-[13px] text-muted-2 leading-relaxed">
                    Calculate a route first in the &quot;Route&quot; tab to enable tracking
                    simulation.
                  </div>
                ) : (
                  <>
                    {/* Route Summary */}
                    <div className="rounded-xl border border-border-2 bg-surface p-4">
                      <div className="flex items-center gap-3 text-[12px]">
                        <div className="flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-accent" />
                          <span className="text-muted-2">{origin}</span>
                        </div>
                        <svg
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.5}
                          className="w-3 h-3 text-dim"
                        >
                          <path
                            d="M3 8h10M9 4l4 4-4 4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <div className="flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-red-400" />
                          <span className="text-muted-2">{dest}</span>
                        </div>
                      </div>
                      <div className="mt-2 text-[11px] text-dim">
                        {routeData.distanceText} · {routeData.durationText}
                      </div>
                    </div>

                    {/* Speed */}
                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.12em] text-dim font-medium mb-2.5">
                        speed
                      </label>
                      <div className="flex rounded-xl border border-border-2 p-1 bg-surface">
                        {([1, 2, 4] as SimSpeed[]).map((s) => (
                          <button
                            key={s}
                            onClick={() => setSimSpeed(s)}
                            disabled={simulating}
                            className={`flex-1 rounded-lg py-2.5 text-[12px] font-semibold transition-all duration-150 ${
                              simSpeed === s
                                ? 'bg-accent text-black shadow-sm'
                                : 'text-muted-2 hover:text-foreground disabled:opacity-40'
                            }`}
                          >
                            {s}x
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Start / Stop */}
                    <button
                      onClick={simulating ? stopSim : startSim}
                      className={`w-full rounded-xl py-3 text-[13px] font-semibold transition-all active:scale-[0.98] ${
                        simulating
                          ? 'bg-red-500 text-white hover:bg-red-600'
                          : 'bg-accent text-black hover:bg-accent-bright'
                      }`}
                    >
                      {simulating ? 'Stop Simulation' : 'Start Simulation'}
                    </button>

                    {simulating && (
                      <div className="flex items-center gap-2.5 text-[12px] text-muted-2 anim-fade-up">
                        <span className="relative flex h-2.5 w-2.5">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent/60" />
                          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
                        </span>
                        Driver en route at {simSpeed}x speed…
                      </div>
                    )}
                  </>
                )}
              </>
            )}

            {/* ── STYLING ── */}
            {activeTab === 'styling' && (
              <>
                <div>
                  <p className="font-mono text-accent text-[13px] leading-relaxed">
                    nav.map({'{'} style, ...options {'}'})
                  </p>
                  <p className="text-muted text-[13px] mt-2 leading-relaxed">
                    Customize map appearance with presets, colors, and layer visibility.
                  </p>
                </div>

                {/* Presets */}
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.12em] text-dim font-medium mb-2.5">
                    preset
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {STYLE_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => changePreset(p.id)}
                        className={`rounded-xl py-2.5 text-[12px] font-medium transition-all duration-150 ${
                          stylePreset === p.id
                            ? 'bg-accent text-black font-semibold shadow-sm'
                            : 'bg-surface border border-border-2 text-muted-2 hover:text-foreground hover:border-border-3'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Route Polyline */}
                <div className="rounded-xl border border-border-2 bg-surface p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] uppercase tracking-[0.12em] text-dim font-medium">
                      Route Polyline
                    </span>
                    <span className="text-[10px] text-dim font-mono uppercase tracking-wider">
                      preview
                    </span>
                  </div>

                  {/* Visual Preview Line */}
                  <div className="h-[3px] rounded-full" style={{ backgroundColor: routeColor, opacity: routeOpacity }} />

                  {/* Color */}
                  <div>
                    <label className="block text-[11px] text-dim mb-2">color</label>
                    <div className="flex items-center gap-3">
                      <label className="playground-color-swatch relative w-8 h-8 rounded-lg overflow-hidden border border-border-2 cursor-pointer flex-shrink-0">
                        <input
                          type="color"
                          value={routeColor}
                          onChange={(e) => setRouteColor(e.target.value)}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                        <div className="w-full h-full" style={{ backgroundColor: routeColor }} />
                      </label>
                      <span className="font-mono text-[13px] text-muted-2">{routeColor}</span>
                    </div>
                  </div>

                  {/* Weight */}
                  <div>
                    <label className="flex items-center justify-between text-[11px] text-dim mb-2">
                      <span>weight</span>
                      <span className="font-mono text-muted-2">{routeWeight}px</span>
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={12}
                      value={routeWeight}
                      onChange={(e) => setRouteWeight(Number(e.target.value))}
                      className="playground-range w-full"
                    />
                  </div>

                  {/* Opacity */}
                  <div>
                    <label className="flex items-center justify-between text-[11px] text-dim mb-2">
                      <span>opacity</span>
                      <span className="font-mono text-muted-2">{routeOpacity}</span>
                    </label>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.1}
                      value={routeOpacity}
                      onChange={(e) => setRouteOpacity(Number(e.target.value))}
                      className="playground-range w-full"
                    />
                  </div>
                </div>

                {/* Layer Visibility */}
                <div className="rounded-xl border border-border-2 bg-surface p-4">
                  <span className="block text-[11px] uppercase tracking-[0.12em] text-dim font-medium mb-4">
                    Layer Visibility
                  </span>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                    {(Object.keys(layers) as (keyof typeof layers)[]).map((key) => (
                      <label
                        key={key}
                        className="flex items-center gap-3 cursor-pointer group select-none"
                      >
                        <button
                          onClick={() => toggleLayer(key)}
                          className={`w-[18px] h-[18px] rounded flex items-center justify-center border transition-all duration-150 flex-shrink-0 ${
                            layers[key]
                              ? 'bg-accent border-accent'
                              : 'border-border-3 bg-transparent hover:border-muted'
                          }`}
                        >
                          {layers[key] && (
                            <svg viewBox="0 0 12 12" fill="none" className="w-2.5 h-2.5">
                              <path
                                d="M2.5 6l2.5 2.5 4.5-5"
                                stroke="#09090b"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                        </button>
                        <span className="text-[13px] text-muted-2 group-hover:text-foreground transition-colors capitalize">
                          {key}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* ── CONSOLE / CODE ── */}
        <div className="border-t border-border flex-shrink-0">
          <div className="flex items-center justify-between px-5 h-10">
            <div className="flex gap-5">
              <button
                onClick={() => setOutputTab('console')}
                className={`text-[12px] font-medium transition-colors ${
                  outputTab === 'console' ? 'text-accent' : 'text-muted hover:text-muted-2'
                }`}
              >
                Console
              </button>
              <button
                onClick={() => setOutputTab('code')}
                className={`text-[12px] font-medium transition-colors ${
                  outputTab === 'code' ? 'text-accent' : 'text-muted hover:text-muted-2'
                }`}
              >
                Code
              </button>
            </div>
            <button
              onClick={() => setLogs([])}
              className="text-[11px] text-dim hover:text-muted-2 transition-colors"
            >
              Clear
            </button>
          </div>

          <div ref={consoleEl} className="h-[148px] overflow-y-auto px-5 pb-4 scrollbar-thin">
            {outputTab === 'console' ? (
              logs.length === 0 ? (
                <p className="text-[12px] text-dim font-mono italic">No output yet.</p>
              ) : (
                <div className="space-y-0.5">
                  {logs.map((log, i) => (
                    <div key={i} className="font-mono text-[11.5px] leading-[1.6]">
                      <span className="text-dim">[{log.time}]</span>{' '}
                      <span
                        className={
                          log.type === 'success'
                            ? 'text-accent'
                            : log.type === 'error'
                              ? 'text-red-400'
                              : log.type === 'action'
                                ? 'text-blue-400'
                                : 'text-muted'
                        }
                      >
                        {log.type === 'success'
                          ? '✓'
                          : log.type === 'error'
                            ? '✗'
                            : log.type === 'action'
                              ? '→'
                              : '·'}
                      </span>{' '}
                      <span className="text-muted-2">{log.message}</span>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <pre className="font-mono text-[11.5px] leading-[1.7] text-[#abb2bf] whitespace-pre">
                {codeOutput}
              </pre>
            )}
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL (PREVIEW) ── */}
      <div className="flex-1 flex flex-col items-center justify-center relative overflow-hidden">
        {/* Subtle ambient glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[700px] bg-accent/[0.025] rounded-full blur-[120px] pointer-events-none" />

        <div className="text-[11px] font-mono text-dim/40 uppercase tracking-[0.25em] mb-7 select-none">
          Preview
        </div>

        {/* Phone Mockup */}
        <div className="relative h-[640px] w-[300px] flex-shrink-0">
          <div
            className="absolute inset-0 rounded-[48px] bg-[#1a1a1a] p-2.5"
            style={{
              boxShadow:
                '0 0 0 2px #2a2a2a, 0 25px 80px rgba(0,0,0,0.5), 0 10px 30px rgba(0,0,0,0.3)',
            }}
          >
            <div className="relative h-full w-full overflow-hidden rounded-[40px] bg-black">
              {/* Dynamic Island */}
              <div className="absolute left-1/2 top-3 z-30 h-[26px] w-[95px] -translate-x-1/2 rounded-[20px] bg-black" />

              {/* Map */}
              <div ref={mapEl} className="phone-map absolute inset-0 z-[1]" />

              {/* Loading */}
              {!mapReady && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#f5f5f0]">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#d7d4ca] border-t-accent" />
                </div>
              )}

              {/* Home indicator */}
              <div className="absolute bottom-3 left-1/2 z-20 h-[5px] w-[120px] -translate-x-1/2 rounded-full bg-black/20" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
