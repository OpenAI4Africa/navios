'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'

interface LatLng { lat: number; lng: number }
interface SearchResult {
  lat: number
  lng: number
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
type Mode = 'drive' | 'walk' | 'bicycle'
type Costing = 'auto' | 'pedestrian' | 'bicycle'

interface MapDemoProps {
  embedded?: boolean
  ctaHref?: string
  ctaLabel?: string
}

const MODES: { id: Mode; label: string }[] = [
  { id: 'drive', label: 'Drive' },
  { id: 'walk', label: 'Walk' },
  { id: 'bicycle', label: 'Bike' },
]

const COSTING: Record<Mode, Costing> = { drive: 'auto', walk: 'pedestrian', bicycle: 'bicycle' }
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty'
const INITIAL_CENTER = { lat: 5.6037, lng: -0.187 }
const ROUTE_SOURCE = 'navios-demo-route'
const ROUTE_OUTLINE = 'navios-demo-route-outline'
const ROUTE_LINE = 'navios-demo-route-line'

function markerElement(color: string): HTMLDivElement {
  const el = document.createElement('div')
  el.innerHTML = `<svg width="30" height="40" viewBox="0 0 30 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <g filter="url(#pin-shadow)">
      <path d="M15 2.5C9.20101 2.5 4.5 7.20101 4.5 13C4.5 21.2031 15 33.5 15 33.5C15 33.5 25.5 21.2031 25.5 13C25.5 7.20101 20.799 2.5 15 2.5Z" fill="${color}"/>
      <circle cx="15" cy="13" r="4.5" fill="white"/>
    </g>
    <defs>
      <filter id="pin-shadow" x="0.5" y="0.5" width="29" height="39" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feFlood flood-opacity="0" result="BackgroundImageFix"/>
        <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/>
        <feOffset dy="2"/>
        <feGaussianBlur stdDeviation="2"/>
        <feComposite in2="hardAlpha" operator="out"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.18 0"/>
        <feBlend mode="normal" in2="BackgroundImageFix" result="effect1_dropShadow_1_1"/>
        <feBlend mode="normal" in="SourceGraphic" in2="effect1_dropShadow_1_1" result="shape"/>
      </filter>
    </defs>
  </svg>`
  return el
}

function routeFeature(polyline: LatLng[]): GeoJSON.Feature<GeoJSON.LineString> {
  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates: polyline.map((point) => [point.lng, point.lat]),
    },
  }
}

function normalizePoint(point: LatLng | null) {
  if (!point) return null

  const lat = Number(point.lat)
  const lon = Number(point.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null

  return { lat, lon, type: 'break' as const }
}

function distanceBetween(a: LatLng, b: LatLng) {
  const latDelta = a.lat - b.lat
  const lngDelta = a.lng - b.lng
  return Math.sqrt(latDelta * latDelta + lngDelta * lngDelta)
}

export default function MapDemo({
  embedded = true,
  ctaHref = '/demo',
  ctaLabel = 'Open Full Demo',
}: MapDemoProps) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const originMarkerRef = useRef<maplibregl.Marker | null>(null)
  const destMarkerRef = useRef<maplibregl.Marker | null>(null)
  const resizeObserverRef = useRef<ResizeObserver | null>(null)
  const requestIdRef = useRef(0)

  const [origin, setOrigin] = useState('East Legon')
  const [dest, setDest] = useState('')
  const [originCoords, setOriginCoords] = useState<LatLng | null>({ lat: 5.6404, lng: -0.1527 })
  const [destCoords, setDestCoords] = useState<LatLng | null>(null)
  const [originResults, setOriginResults] = useState<SearchResult[]>([])
  const [destResults, setDestResults] = useState<SearchResult[]>([])
  const [showOrigin, setShowOrigin] = useState(false)
  const [showDest, setShowDest] = useState(false)
  const [mode, setMode] = useState<Mode>('drive')
  const [result, setResult] = useState<RouteData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mapReady, setMapReady] = useState(false)

  const clearRoute = useCallback(() => {
    const map = mapRef.current
    if (!map) return
    if (map.getLayer(ROUTE_LINE)) map.removeLayer(ROUTE_LINE)
    if (map.getLayer(ROUTE_OUTLINE)) map.removeLayer(ROUTE_OUTLINE)
    if (map.getSource(ROUTE_SOURCE)) map.removeSource(ROUTE_SOURCE)
    originMarkerRef.current?.remove()
    destMarkerRef.current?.remove()
    originMarkerRef.current = null
    destMarkerRef.current = null
  }, [])

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: MAP_STYLE,
      center: [INITIAL_CENTER.lng, INITIAL_CENTER.lat],
      zoom: 11.8,
      pitch: 0,
      bearing: 0,
      attributionControl: false,
    })

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
    map.dragRotate.disable()
    map.touchZoomRotate.disableRotation()
    map.on('click', (event) => {
      setDest('Pinned location')
      setDestCoords({ lat: event.lngLat.lat, lng: event.lngLat.lng })
      setShowDest(false)
      setResult(null)
      clearRoute()
    })

    const syncSize = () => map.resize()
    mapRef.current = map

    map.on('load', () => {
      setMapReady(true)
      syncSize()
      requestAnimationFrame(syncSize)
      setTimeout(syncSize, 150)
      setTimeout(syncSize, 500)
      if (mapContainer.current) {
        resizeObserverRef.current = new ResizeObserver(syncSize)
        resizeObserverRef.current.observe(mapContainer.current)
      }
      window.addEventListener('resize', syncSize)
    })

    return () => {
      resizeObserverRef.current?.disconnect()
      resizeObserverRef.current = null
      window.removeEventListener('resize', syncSize)
      clearRoute()
      map.remove()
      mapRef.current = null
    }
  }, [clearRoute])

  const search = useCallback(async (query: string, biasPoint: LatLng): Promise<SearchResult[]> => {
    if (query.length < 2) return []
    try {
      const params = new URLSearchParams({
        q: query,
        limit: '8',
        lat: String(biasPoint.lat),
        lon: String(biasPoint.lng),
      })
      const res = await fetch(`https://photon.komoot.io/api?${params.toString()}`)
      if (!res.ok) return []
      const data = await res.json()
      return data.features.map((feature: any) => {
        const props = feature.properties ?? {}
        const shortName = props.name || props.city || props.street || props.country || 'Pinned location'
        return {
          lat: feature.geometry.coordinates[1],
          lng: feature.geometry.coordinates[0],
          shortName,
          displayName: [props.name, props.city, props.state, props.country].filter(Boolean).join(', ') || shortName,
        }
      }).sort((a: SearchResult, b: SearchResult) => {
        return distanceBetween(a, biasPoint) - distanceBetween(b, biasPoint)
      }).slice(0, 5)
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
      const results = await search(origin, INITIAL_CENTER)
      setOriginResults(results)
      setShowOrigin(results.length > 0)
    }, 250)
    return () => clearTimeout(timer)
  }, [origin, originCoords, search])

  useEffect(() => {
    if (!dest.trim() || dest.length < 2 || destCoords) {
      setDestResults([])
      return
    }
    const timer = setTimeout(async () => {
      const results = await search(dest, originCoords ?? INITIAL_CENTER)
      setDestResults(results)
      setShowDest(results.length > 0)
    }, 250)
    return () => clearTimeout(timer)
  }, [dest, destCoords, search])

  function pickOrigin(result: SearchResult) {
    setOrigin(result.shortName)
    setOriginCoords({ lat: result.lat, lng: result.lng })
    setShowOrigin(false)
    setResult(null)
  }

  function pickDest(result: SearchResult) {
    setDest(result.shortName)
    setDestCoords({ lat: result.lat, lng: result.lng })
    setShowDest(false)
    setResult(null)
  }

  function drawRoute(route: RouteData) {
    const map = mapRef.current
    if (!map || !map.isStyleLoaded() || !originCoords || !destCoords) return

    clearRoute()

    map.addSource(ROUTE_SOURCE, {
      type: 'geojson',
      data: routeFeature(route.polyline),
    })

    map.addLayer({
      id: ROUTE_OUTLINE,
      type: 'line',
      source: ROUTE_SOURCE,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#4b5563',
        'line-width': 8,
        'line-opacity': 0.18,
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
        'line-opacity': 0.95,
      },
    })

    originMarkerRef.current = new maplibregl.Marker({ element: markerElement('#34d399'), anchor: 'bottom' })
      .setLngLat([originCoords.lng, originCoords.lat])
      .addTo(map)

    destMarkerRef.current = new maplibregl.Marker({ element: markerElement('#f87171'), anchor: 'bottom' })
      .setLngLat([destCoords.lng, destCoords.lat])
      .addTo(map)

    const bounds = new maplibregl.LngLatBounds()
    route.polyline.forEach((point) => bounds.extend([point.lng, point.lat]))
    const containerWidth = map.getContainer().clientWidth
    const leftPadding = Math.min(420, Math.max(140, Math.round(containerWidth * 0.38)))

    map.fitBounds(bounds, {
      padding: { top: 140, right: 56, bottom: 56, left: leftPadding },
      duration: 800,
      pitch: 0,
      bearing: 0,
    })
  }

  async function calcRoute(nextMode: Mode = mode) {
    const origin = normalizePoint(originCoords)
    const destination = normalizePoint(destCoords)
    if (!origin || !destination) {
      setError('Select valid origin and destination points.')
      return
    }
    const requestId = ++requestIdRef.current
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locations: [origin, destination],
          costing: COSTING[nextMode],
          directions_options: { units: 'km' },
        }),
      })

      if (!res.ok) {
        let message = `Routing failed (${res.status})`
        try {
          const data = await res.json()
          if (typeof data?.error === 'string' && data.error.trim()) {
            message = data.error
          }
        } catch {}
        throw new Error(message)
      }

      const data = await res.json()
      if (requestId !== requestIdRef.current) return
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
      setResult(route)
      drawRoute(route)
    } catch (e: any) {
      if (requestId !== requestIdRef.current) return
      setError(e?.message || 'Route calculation failed')
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    if (!originCoords || !destCoords) return
    if (!result) return
    void calcRoute(mode)
  }, [mode])

  return (
    <section id="demo" className={embedded ? 'py-12 sm:py-16' : 'pt-24 sm:pt-28 pb-16'}>
      <div className="max-w-[1280px] mx-auto px-6">
        <div className="mb-8 flex items-end justify-between gap-6">
          <div>
            <p className="text-accent text-sm font-medium tracking-wide mb-3 font-mono">Live Demo</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {embedded ? 'Try it now' : 'Explore the full demo'}
            </h2>
          </div>
          {embedded && (
            <a
              href={ctaHref}
              className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-border-2 px-4 py-2 text-sm text-muted-2 transition-all hover:border-border-3 hover:bg-overlay/[0.03] hover:text-foreground"
            >
              {ctaLabel}
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-3.5 h-3.5">
                <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          )}
        </div>

        <div className="relative isolate overflow-hidden rounded-[28px] border border-border shadow-card" style={{ height: embedded ? 580 : 680 }}>
          <div ref={mapContainer} className="absolute inset-0" />

          {!mapReady && (
            <div className="absolute inset-0 z-[500] flex items-center justify-center bg-[#f5f5f0]">
              <div className="flex items-center gap-2.5 text-[#71717a] text-sm">
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle cx={12} cy={12} r={10} stroke="currentColor" strokeWidth={2} strokeDasharray="31.4 31.4" />
                </svg>
                Loading demo…
              </div>
            </div>
          )}

          <div className="absolute left-4 top-4 z-[600] w-[360px] max-w-[calc(100%-2rem)]">
            <div className="rounded-[24px] border border-white/70 bg-white/92 p-3 shadow-[0_18px_44px_rgba(0,0,0,0.12)] backdrop-blur-[14px]">
              <div className="overflow-visible rounded-[20px] bg-white shadow-[0_4px_18px_rgba(0,0,0,0.08)] ring-1 ring-[#f0ece4]">
                <PanelField
                  value={origin}
                  onChange={(value) => {
                    setOrigin(value)
                    setOriginCoords(null)
                    setResult(null)
                    clearRoute()
                  }}
                  results={originResults}
                  showResults={showOrigin}
                  onFocus={() => originResults.length > 0 && setShowOrigin(true)}
                  onBlur={() => setTimeout(() => setShowOrigin(false), 150)}
                  onPick={pickOrigin}
                  placeholder="Choose origin"
                  label="From"
                  kind="origin"
                  selected={!!originCoords}
                />
                <div className="mx-3.5 h-px bg-[#efebe4]" />
                <PanelField
                  value={dest}
                  onChange={(value) => {
                    setDest(value)
                    setDestCoords(null)
                    setResult(null)
                    clearRoute()
                  }}
                  results={destResults}
                  showResults={showDest}
                  onFocus={() => destResults.length > 0 && setShowDest(true)}
                  onBlur={() => setTimeout(() => setShowDest(false), 150)}
                  onPick={pickDest}
                  placeholder="Search destination"
                  label="To"
                  kind="destination"
                  selected={!!destCoords}
                />
              </div>

              <div className="mt-3 flex items-center gap-2">
                <div className="flex flex-1 rounded-[14px] border border-[#ece8df] bg-white p-1 shadow-[0_2px_10px_rgba(0,0,0,0.05)]">
                  {MODES.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setMode(item.id)}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-[10px] px-3 py-2 text-[12px] font-semibold transition-all ${
                        mode === item.id
                          ? 'bg-[#111113] text-white shadow-sm'
                          : 'text-[#737373] hover:text-[#111113]'
                      }`}
                    >
                      <ModeIcon mode={item.id} />
                      {item.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => void calcRoute()}
                  disabled={loading || !originCoords || !destCoords}
                  className="rounded-[14px] bg-accent px-4 py-2.5 text-[12px] font-semibold text-black transition-colors hover:bg-accent-bright disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {loading ? '…' : 'Route'}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="absolute right-4 top-4 z-[600] max-w-[280px] rounded-xl border border-red-500/20 bg-white/92 px-4 py-2 text-[12px] text-red-500 shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
              {error}
            </div>
          )}

          {result && (
            <div className="absolute bottom-4 left-4 z-[600] rounded-[20px] border border-white/70 bg-white/92 px-5 py-4 shadow-[0_18px_40px_rgba(0,0,0,0.12)] backdrop-blur-[12px]">
              <div className="flex items-baseline gap-6">
                <div>
                  <span className="block text-2xl font-bold tracking-tight text-[#111113]">{result.durationText}</span>
                  <span className="mt-0.5 block text-xs text-[#737373]">
                    {result.distanceText} · {mode === 'drive' ? 'Driving' : mode === 'walk' ? 'Walking' : 'Cycling'}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[#8a8a8a]">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                    Origin
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                    Destination
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="absolute bottom-4 right-20 z-[500] rounded-full bg-white/70 px-1.5 py-1.5 text-[6px] font-mono tracking-[0.1em] text-[#8a8a8a] shadow-[0_3px_10px_rgba(0,0,0,0.07)] backdrop-blur-[10px]">
            openai4africa.org
          </div>
        </div>

        {embedded && (
          <div className="mt-5 sm:hidden">
            <a
              href={ctaHref}
              className="inline-flex items-center gap-2 rounded-xl border border-border-2 px-4 py-2 text-sm text-muted-2 transition-all hover:border-border-3 hover:bg-overlay/[0.03] hover:text-foreground"
            >
              {ctaLabel}
            </a>
          </div>
        )}
      </div>
    </section>
  )
}

function PanelField({
  value,
  onChange,
  results,
  showResults,
  onFocus,
  onBlur,
  onPick,
  placeholder,
  label,
  kind,
  selected,
}: {
  value: string
  onChange: (value: string) => void
  results: SearchResult[]
  showResults: boolean
  onFocus: () => void
  onBlur: () => void
  onPick: (result: SearchResult) => void
  placeholder: string
  label: string
  kind: 'origin' | 'destination'
  selected: boolean
}) {
  return (
    <div className={`relative ${showResults ? 'z-20' : 'z-0'}`}>
      <div className="flex items-center gap-3 px-3.5 py-3">
        <div className={`flex h-8 w-8 items-center justify-center rounded-full ${kind === 'origin' ? 'bg-[#ecfff5] text-[#00b86b]' : 'bg-[#f5f4f1] text-[#303030]'}`}>
          {kind === 'origin' ? (
            <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
              <circle cx="8" cy="8" r="3" fill="currentColor" />
              <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.22" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
              <circle cx="8" cy="8" r="2.5" fill="currentColor" />
            </svg>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a4a09a]">
            {label}
          </span>
          <input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onFocus={onFocus}
            onBlur={onBlur}
            placeholder={placeholder}
            className="w-full bg-transparent text-[13px] font-medium tracking-[-0.01em] text-[#1e1e1b] outline-none placeholder:text-[#8f8f88]"
          />
        </div>
        {selected && (
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 text-[#00b86b]">
            <path d="M3 8.5l3 3 7-8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>

      {showResults && results.length > 0 && (
        <div className="absolute left-3 right-3 top-[calc(100%-4px)] z-[700] overflow-hidden rounded-[18px] border border-[#ebe7de] bg-white shadow-[0_12px_28px_rgba(0,0,0,0.12)]">
          {results.map((result) => (
            <button
              key={`${result.lat}-${result.lng}-${result.shortName}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onPick(result)}
              className="flex w-full items-start gap-3 border-b border-[#f2efe8] px-3.5 py-3 text-left last:border-b-0 hover:bg-[#f8f7f3]"
            >
              <span className={`mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full ${kind === 'origin' ? 'bg-[#ecfff5] text-[#00b86b]' : 'bg-[#f3f2ee] text-[#313131]'}`}>
                {kind === 'origin' ? (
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
  )
}

function ModeIcon({ mode }: { mode: Mode }) {
  if (mode === 'drive') {
    return (
      <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
        <path
          d="M4.2 5.4L5.15 3.55C5.38 3.1 5.85 2.81 6.36 2.81H9.64C10.15 2.81 10.62 3.1 10.85 3.55L11.8 5.4C12.48 5.49 13 6.07 13 6.78V10.3C13 10.69 12.69 11 12.3 11H11.95C11.56 11 11.25 10.69 11.25 10.3V9.95H4.75V10.3C4.75 10.69 4.44 11 4.05 11H3.7C3.31 11 3 10.69 3 10.3V6.78C3 6.07 3.52 5.49 4.2 5.4Z"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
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
        <path
          d="M7.15 6.15L8.4 4.95L9.95 5.9M8.35 6.05L7.75 8.15L6 9.55M8.05 6.95L9.55 8.35L10.35 11.05M7.55 8.2L8.75 10.95M6.65 11.3L5.45 13.2M10.7 11.2L11.8 13.2"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5">
      <circle cx="4.2" cy="10.5" r="2.1" stroke="currentColor" strokeWidth="1.35" />
      <circle cx="11.8" cy="10.5" r="2.1" stroke="currentColor" strokeWidth="1.35" />
      <path
        d="M4.2 10.5L6.4 6.35H8.85M7.15 10.5L8.45 7.85L10.05 10.5M8.9 6.35L11.05 6.35M10.1 4.5L11.2 6.35"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function decodePoly(encoded: string): LatLng[] {
  const factor = 1e6
  const points: LatLng[] = []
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

function fmtDur(seconds: number): string {
  if (seconds < 60) return '1 min'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.round((seconds % 3600) / 60)
  if (hours === 0) return `${minutes} min`
  if (minutes === 0) return `${hours} hr`
  return `${hours} hr ${minutes} min`
}

function fmtDist(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`
  const km = meters / 1000
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`
}
