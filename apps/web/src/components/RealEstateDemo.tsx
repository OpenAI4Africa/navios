'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'

interface LatLng {
  lat: number
  lng: number
}

interface SearchResult {
  lat: number
  lng: number
  displayName: string
  shortName: string
}

interface PropertyListing {
  id: string
  title: string
  location: string
  coords: LatLng
  beds: number
  baths: number
  sqft: number
  price: number
  description: string
  pinColor: string
  customPinIcon: string | null
  images: string[]
}

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty'
const INITIAL_CENTER = { lat: 5.6037, lng: -0.187 }

const PRICE_FORMATTER = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const PIN_COLORS = [
  '#34d399', '#f87171', '#60a5fa', '#fbbf24', '#a78bfa',
  '#fb923c', '#f472b6', '#2dd4bf', '#818cf8', '#e879f9',
]

function isSafeDataUrl(url: string): boolean {
  return /^data:image\/(png|jpe?g|gif|svg\+xml|webp);base64,[A-Za-z0-9+/=]+$/.test(url)
}

function sanitizeColor(color: string): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : '#888888'
}

function propertyMarkerElement(
  color: string,
  opts?: { price?: number; customIcon?: string | null },
): HTMLDivElement {
  const el = document.createElement('div')
  el.style.cursor = 'pointer'
  const safeColor = sanitizeColor(color)

  if (opts?.customIcon && isSafeDataUrl(opts.customIcon)) {
    const wrapper = document.createElement('div')
    Object.assign(wrapper.style, {
      width: '44px', height: '44px', borderRadius: '12px',
      overflow: 'hidden', border: '2.5px solid rgba(255,255,255,0.92)',
      boxShadow: '0 4px 14px rgba(0,0,0,0.3)', background: '#111',
    })
    const img = document.createElement('img')
    img.src = opts.customIcon
    Object.assign(img.style, { width: '100%', height: '100%', objectFit: 'cover', display: 'block' })
    wrapper.appendChild(img)
    el.appendChild(wrapper)
  } else if (opts?.price) {
    const badge = document.createElement('div')
    Object.assign(badge.style, {
      background: safeColor, color: '#000',
      fontFamily: 'Inter, system-ui, sans-serif', fontSize: '11px', fontWeight: '700',
      padding: '4px 10px', borderRadius: '20px', whiteSpace: 'nowrap',
      boxShadow: '0 4px 12px rgba(0,0,0,0.25)', border: '2px solid rgba(255,255,255,0.9)',
      transform: 'translate(-50%, -50%)',
    })
    badge.textContent = PRICE_FORMATTER.format(opts.price)
    el.appendChild(badge)
  } else {
    el.innerHTML = `<svg width="32" height="42" viewBox="0 0 30 40" fill="none">
      <g filter="url(#re-pin)">
        <path d="M15 2.5C9.2 2.5 4.5 7.2 4.5 13C4.5 21.2 15 33.5 15 33.5C15 33.5 25.5 21.2 25.5 13C25.5 7.2 20.8 2.5 15 2.5Z" fill="${safeColor}"/>
        <circle cx="15" cy="13" r="4.5" fill="white"/>
      </g>
      <defs>
        <filter id="re-pin" x="0.5" y="0.5" width="29" height="39" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
          <feFlood flood-opacity="0" result="bg"/>
          <feColorMatrix in="SourceAlpha" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="a"/>
          <feOffset dy="2"/><feGaussianBlur stdDeviation="2"/><feComposite in2="a" operator="out"/>
          <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.2 0"/>
          <feBlend in2="bg" result="s"/><feBlend in="SourceGraphic" in2="s"/>
        </filter>
      </defs>
    </svg>`
  }
  return el
}

export default function RealEstateDemo() {
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map())
  const tempMarkerRef = useRef<maplibregl.Marker | null>(null)
  const resizeObserverRef = useRef<ResizeObserver | null>(null)

  const [mapReady, setMapReady] = useState(false)
  const [listings, setListings] = useState<PropertyListing[]>([])
  const [showForm, setShowForm] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [formLocation, setFormLocation] = useState('')
  const [formCoords, setFormCoords] = useState<LatLng | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formBeds, setFormBeds] = useState(2)
  const [formBaths, setFormBaths] = useState(1)
  const [formSqft, setFormSqft] = useState(1800)
  const [formPrice, setFormPrice] = useState<number | null>(null)
  const [formDescription, setFormDescription] = useState('')
  const [formPinColor, setFormPinColor] = useState(PIN_COLORS[0])
  const [formCustomPin, setFormCustomPin] = useState<string | null>(null)
  const [formImages, setFormImages] = useState<string[]>([])

  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [showSearch, setShowSearch] = useState(false)

  const resetForm = useCallback(() => {
    setFormLocation('')
    setFormCoords(null)
    setFormTitle('')
    setFormBeds(2)
    setFormBaths(1)
    setFormSqft(1800)
    setFormPrice(null)
    setFormDescription('')
    setFormPinColor(PIN_COLORS[Math.floor(Math.random() * PIN_COLORS.length)])
    setFormCustomPin(null)
    setFormImages([])
    setSearchResults([])
    setShowSearch(false)
    tempMarkerRef.current?.remove()
    tempMarkerRef.current = null
  }, [])

  const placeTempMarker = useCallback((coords: LatLng) => {
    const map = mapRef.current
    if (!map) return
    tempMarkerRef.current?.remove()
    tempMarkerRef.current = new maplibregl.Marker({
      element: propertyMarkerElement('#34d399'),
      anchor: 'bottom',
    })
      .setLngLat([coords.lng, coords.lat])
      .addTo(map)
  }, [])

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: MAP_STYLE,
      center: [INITIAL_CENTER.lng, INITIAL_CENTER.lat],
      zoom: 12,
      attributionControl: false,
    })

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
    map.dragRotate.disable()
    map.touchZoomRotate.disableRotation()

    const syncSize = () => map.resize()
    mapRef.current = map

    map.on('load', () => {
      setMapReady(true)
      syncSize()
      requestAnimationFrame(syncSize)
      setTimeout(syncSize, 200)
      setTimeout(syncSize, 600)
      if (mapContainer.current) {
        resizeObserverRef.current = new ResizeObserver(syncSize)
        resizeObserverRef.current.observe(mapContainer.current)
      }
      window.addEventListener('resize', syncSize)
    })

    return () => {
      resizeObserverRef.current?.disconnect()
      window.removeEventListener('resize', syncSize)
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const handler = (e: maplibregl.MapMouseEvent) => {
      if (!showForm) return
      const coords = { lat: e.lngLat.lat, lng: e.lngLat.lng }
      setFormCoords(coords)
      placeTempMarker(coords)

      fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lng}&zoom=18`,
      )
        .then((r) => r.json())
        .then((data) => {
          if (data?.display_name) {
            setFormLocation(data.display_name.split(',').slice(0, 3).join(',').trim())
          }
        })
        .catch(() => {})
    }

    map.on('click', handler)
    return () => { map.off('click', handler) }
  }, [showForm, placeTempMarker])

  const search = useCallback(async (query: string): Promise<SearchResult[]> => {
    if (query.length < 2) return []
    try {
      const params = new URLSearchParams({
        q: query,
        limit: '6',
        lat: String(INITIAL_CENTER.lat),
        lon: String(INITIAL_CENTER.lng),
      })
      const res = await fetch(`https://photon.komoot.io/api?${params}`)
      if (!res.ok) return []
      const data = await res.json()
      return data.features
        .map((f: any) => {
          const p = f.properties ?? {}
          const shortName = p.name || p.city || p.street || p.country || 'Location'
          return {
            lat: f.geometry.coordinates[1],
            lng: f.geometry.coordinates[0],
            shortName,
            displayName:
              [p.name, p.city, p.state, p.country].filter(Boolean).join(', ') || shortName,
          }
        })
        .slice(0, 5)
    } catch {
      return []
    }
  }, [])

  useEffect(() => {
    if (!formLocation.trim() || formLocation.length < 2 || formCoords) {
      setSearchResults([])
      return
    }
    const timer = setTimeout(async () => {
      const results = await search(formLocation)
      setSearchResults(results)
      setShowSearch(results.length > 0)
    }, 300)
    return () => clearTimeout(timer)
  }, [formLocation, formCoords, search])

  function pickSearchResult(result: SearchResult) {
    setFormLocation(result.shortName)
    setFormCoords({ lat: result.lat, lng: result.lng })
    setShowSearch(false)
    placeTempMarker({ lat: result.lat, lng: result.lng })
    mapRef.current?.flyTo({ center: [result.lng, result.lat], zoom: 15, duration: 800 })
  }

  function syncListingMarkers(listingsToSync: PropertyListing[]) {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach((m) => m.remove())
    markersRef.current.clear()

    listingsToSync.forEach((listing) => {
      const marker = new maplibregl.Marker({
        element: propertyMarkerElement(listing.pinColor, {
          price: listing.price,
          customIcon: listing.customPinIcon,
        }),
        anchor: listing.customPinIcon ? 'center' : 'center',
      })
        .setLngLat([listing.coords.lng, listing.coords.lat])
        .addTo(map)
      markersRef.current.set(listing.id, marker)
    })
  }

  function saveListing() {
    if (!formCoords || !formTitle.trim()) return

    const newListing: PropertyListing = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title: formTitle,
      location: formLocation || 'Pinned Location',
      coords: formCoords,
      beds: formBeds,
      baths: formBaths,
      sqft: formSqft,
      price: formPrice ?? 0,
      description: formDescription,
      pinColor: formPinColor,
      customPinIcon: formCustomPin,
      images: formImages,
    }

    const updated = [...listings, newListing]
    setListings(updated)
    syncListingMarkers(updated)
    resetForm()
    setShowForm(false)
  }

  function deleteListing(id: string) {
    const updated = listings.filter((l) => l.id !== id)
    setListings(updated)
    syncListingMarkers(updated)
    if (selectedId === id) setSelectedId(null)
  }

  function flyToListing(listing: PropertyListing) {
    setSelectedId(listing.id)
    mapRef.current?.flyTo({
      center: [listing.coords.lng, listing.coords.lat],
      zoom: 15,
      duration: 800,
    })
  }

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files) return
    Array.from(files).forEach((file) => {
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setFormImages((prev) => [...prev, reader.result as string])
        }
      }
      reader.readAsDataURL(file)
    })
  }

  function removeImage(index: number) {
    setFormImages((prev) => prev.filter((_, i) => i !== index))
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-bg">
      {/* ── Page Header ── */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4 sm:pt-8 sm:pb-5">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <a href="/" className="inline-flex items-center gap-1.5 text-muted hover:text-foreground text-[12px] transition-colors group">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-3 h-3 transition-transform group-hover:-translate-x-0.5">
                  <path d="M10 3L5 8l5 5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Home
              </a>
              <span className="text-border-3 text-[11px]">/</span>
              <span className="text-muted-2 text-[12px]">Real Estate Demo</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Property Listings
            </h1>
            <p className="text-muted-2 text-sm mt-1.5 max-w-xl leading-relaxed">
              Click the map or search for an address to add property listings with custom pins, images, and details.
            </p>
          </div>
          {!showForm && (
            <button
              onClick={() => {
                resetForm()
                setShowForm(true)
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-5 py-2.5 text-[13px] font-semibold text-black transition-all hover:bg-accent-bright hover:shadow-glow-sm active:scale-[0.97] self-start sm:self-auto flex-shrink-0"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5">
                <path d="M8 3v10M3 8h10" strokeLinecap="round" />
              </svg>
              Add Listing
            </button>
          )}
        </div>
      </div>

      {/* ── Main Content ── */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-8 sm:pb-12">
        <div className="flex flex-col lg:flex-row gap-5 lg:gap-6">

          {/* ── Left: Map + Info ── */}
          <div className="flex-1 min-w-0 flex flex-col gap-5">
            {/* Map Container */}
            <div className="relative overflow-hidden rounded-2xl sm:rounded-[24px] border border-border shadow-card h-[360px] sm:h-[440px] lg:h-[520px] xl:h-[580px]">
              <div ref={mapContainer} className="absolute inset-0" />

              {!mapReady && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#f5f5f0]">
                  <div className="flex items-center gap-2.5 text-[#71717a] text-sm">
                    <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle cx={12} cy={12} r={10} stroke="currentColor" strokeWidth={2} strokeDasharray="31.4 31.4" />
                    </svg>
                    Loading map…
                  </div>
                </div>
              )}

              {showForm && !formCoords && (
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 glass-strong rounded-2xl px-5 py-3 border border-border-2 shadow-float">
                  <p className="text-[13px] text-muted-2 flex items-center gap-2">
                    <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4 text-accent flex-shrink-0">
                      <path d="M8 1.75C5.51 1.75 3.5 3.76 3.5 6.25C3.5 9.63 8 14.25 8 14.25S12.5 9.63 12.5 6.25C12.5 3.76 10.49 1.75 8 1.75Z" stroke="currentColor" strokeWidth={1.5} />
                      <circle cx="8" cy="6.25" r="1.5" fill="currentColor" />
                    </svg>
                    Click on the map to set the property location
                  </p>
                </div>
              )}
            </div>

            {/* Info Cards (visible on xl+) */}
            <div className="hidden xl:grid grid-cols-4 gap-3">
              {[
                { icon: 'search', title: 'Address Search', desc: 'Geocode with autocomplete' },
                { icon: 'pin', title: 'Map Click', desc: 'Drop pins & reverse geocode' },
                { icon: 'marker', title: 'Price Markers', desc: 'Custom price-tag pins' },
                { icon: 'image', title: 'Property Images', desc: 'Upload listing photos' },
              ].map((f) => (
                <div key={f.title} className="flex items-start gap-3 rounded-xl border border-border bg-surface/50 p-4 transition-colors hover:bg-surface">
                  <div className="w-8 h-8 rounded-lg bg-surface-3 flex items-center justify-center flex-shrink-0">
                    {f.icon === 'search' && (
                      <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5 text-accent">
                        <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth={1.5} />
                        <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                      </svg>
                    )}
                    {f.icon === 'pin' && (
                      <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5 text-accent">
                        <path d="M8 1.75C5.51 1.75 3.5 3.76 3.5 6.25C3.5 9.63 8 14.25 8 14.25S12.5 9.63 12.5 6.25C12.5 3.76 10.49 1.75 8 1.75Z" stroke="currentColor" strokeWidth={1.5} />
                        <circle cx="8" cy="6.25" r="1.5" fill="currentColor" />
                      </svg>
                    )}
                    {f.icon === 'marker' && (
                      <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5 text-accent">
                        <rect x="2" y="4" width="12" height="8" rx="4" stroke="currentColor" strokeWidth={1.5} />
                        <path d="M5 8h6" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                      </svg>
                    )}
                    {f.icon === 'image' && (
                      <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5 text-accent">
                        <rect x="2" y="3" width="12" height="10" rx="1.5" stroke="currentColor" strokeWidth={1.5} />
                        <circle cx="5.5" cy="6.5" r="1" fill="currentColor" />
                        <path d="M2 11l3-3 2.5 2.5L10 8l4 4v.5a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 012 12.5V11z" fill="currentColor" fillOpacity={0.3} />
                      </svg>
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-[12px] font-semibold text-foreground block">{f.title}</span>
                    <span className="text-[11px] text-muted block mt-0.5">{f.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Right Panel ── */}
          <div className="w-full lg:w-[380px] xl:w-[400px] flex-shrink-0">
            <div className="rounded-2xl sm:rounded-[24px] border border-border bg-surface/40 overflow-hidden lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100vh-6rem)]">
              <div className="bg-surface/60 backdrop-blur-sm border-b border-border px-5 py-4 flex items-center justify-between">
                <h2 className="font-display text-[15px] font-bold tracking-tight">
                  {showForm ? 'New Listing' : 'Listings'}
                  {!showForm && listings.length > 0 && (
                    <span className="ml-2 text-[11px] font-mono text-muted font-normal">{listings.length}</span>
                  )}
                </h2>
                {showForm && (
                  <button
                    onClick={() => { resetForm(); setShowForm(false) }}
                    className="text-[12px] text-muted-2 hover:text-foreground transition-colors"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="overflow-y-auto lg:max-h-[calc(100vh-10rem)]">
                {showForm ? (
                  <div className="p-5 space-y-5">

            {/* Location */}
            <div className="relative">
              <label className="text-[11px] font-semibold uppercase tracking-widest text-muted block mb-2">
                Location
              </label>
              <div className="relative">
                <svg viewBox="0 0 16 16" fill="none" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none">
                  <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth={1.4} />
                  <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" />
                </svg>
                <input
                  value={formLocation}
                  onChange={(e) => {
                    setFormLocation(e.target.value)
                    setFormCoords(null)
                  }}
                  onFocus={() => searchResults.length > 0 && setShowSearch(true)}
                  onBlur={() => setTimeout(() => setShowSearch(false), 150)}
                  placeholder="Search address or click map..."
                  className="w-full rounded-xl border border-border-2 bg-surface pl-10 pr-4 py-3 text-[13px] text-foreground placeholder:text-muted outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-all"
                />
              </div>
              {showSearch && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-30 overflow-hidden rounded-xl border border-border-2 bg-surface-2 shadow-float">
                  {searchResults.map((r) => (
                    <button
                      key={`${r.lat}-${r.lng}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => pickSearchResult(r)}
                      className="flex w-full items-start gap-3 border-b border-border px-4 py-3 text-left last:border-0 hover:bg-surface-3 transition-colors"
                    >
                      <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4 text-accent mt-0.5 flex-shrink-0">
                        <path d="M8 1.75C5.51 1.75 3.5 3.76 3.5 6.25C3.5 9.63 8 14.25 8 14.25S12.5 9.63 12.5 6.25C12.5 3.76 10.49 1.75 8 1.75Z" fill="currentColor" />
                        <circle cx="8" cy="6.25" r="1.5" fill="white" />
                      </svg>
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] font-semibold text-foreground">{r.shortName}</span>
                        <span className="block truncate text-[11px] text-muted mt-0.5">{r.displayName}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {formCoords && (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-accent">
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2} className="w-3 h-3">
                    <path d="M3 8.5l3 3 7-8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Location set ({formCoords.lat.toFixed(4)}, {formCoords.lng.toFixed(4)})
                </div>
              )}
            </div>

            {/* Title */}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-widest text-muted block mb-2">
                Property Title
              </label>
              <input
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g., Modern 3BR Apartment"
                className="w-full rounded-xl border border-border-2 bg-surface px-4 py-3 text-[13px] text-foreground placeholder:text-muted outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-all"
              />
            </div>

            {/* Property Details */}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-widest text-muted block mb-2">
                Property Details
              </label>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <span className="text-[11px] text-muted-2 block mb-1.5">Beds</span>
                  <div className="flex items-center rounded-xl border border-border-2 bg-surface overflow-hidden">
                    <button
                      onClick={() => setFormBeds(Math.max(0, formBeds - 1))}
                      className="px-2.5 py-2.5 text-muted hover:text-foreground hover:bg-surface-2 transition-colors"
                    >
                      <svg viewBox="0 0 12 12" className="w-3 h-3"><path d="M2 6h8" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
                    </button>
                    <span className="flex-1 text-center text-[13px] font-semibold tabular-nums">{formBeds}</span>
                    <button
                      onClick={() => setFormBeds(formBeds + 1)}
                      className="px-2.5 py-2.5 text-muted hover:text-foreground hover:bg-surface-2 transition-colors"
                    >
                      <svg viewBox="0 0 12 12" className="w-3 h-3"><path d="M6 2v8M2 6h8" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
                    </button>
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-muted-2 block mb-1.5">Baths</span>
                  <div className="flex items-center rounded-xl border border-border-2 bg-surface overflow-hidden">
                    <button
                      onClick={() => setFormBaths(Math.max(0, formBaths - 1))}
                      className="px-2.5 py-2.5 text-muted hover:text-foreground hover:bg-surface-2 transition-colors"
                    >
                      <svg viewBox="0 0 12 12" className="w-3 h-3"><path d="M2 6h8" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
                    </button>
                    <span className="flex-1 text-center text-[13px] font-semibold tabular-nums">{formBaths}</span>
                    <button
                      onClick={() => setFormBaths(formBaths + 1)}
                      className="px-2.5 py-2.5 text-muted hover:text-foreground hover:bg-surface-2 transition-colors"
                    >
                      <svg viewBox="0 0 12 12" className="w-3 h-3"><path d="M6 2v8M2 6h8" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" /></svg>
                    </button>
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-muted-2 block mb-1.5">Sq Ft</span>
                  <input
                    type="number"
                    value={formSqft}
                    onChange={(e) => setFormSqft(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-border-2 bg-surface px-3 py-2.5 text-[13px] text-foreground text-center outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-all tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Price */}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-widest text-muted block mb-2">
                Price ($)
              </label>
              <input
                type="number"
                value={formPrice ?? ''}
                onChange={(e) => setFormPrice(e.target.value === '' ? null : Number(e.target.value))}
                placeholder="250000"
                className="w-full rounded-xl border border-border-2 bg-surface px-4 py-3 text-[13px] text-foreground placeholder:text-muted outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-all tabular-nums"
              />
            </div>

            {/* Description */}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-widest text-muted block mb-2">
                Description
              </label>
              <textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Describe the property..."
                rows={3}
                className="w-full rounded-xl border border-border-2 bg-surface px-4 py-3 text-[13px] text-foreground placeholder:text-muted outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-all resize-none"
              />
            </div>

            {/* Map Pin Appearance */}
            <div className="rounded-xl border border-border bg-surface/60 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-foreground">Map Pin</span>
                {formCustomPin && (
                  <button
                    onClick={() => setFormCustomPin(null)}
                    className="text-[10px] text-red-400/70 hover:text-red-400 transition-colors"
                  >
                    Remove icon
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3">
                {/* Pin Preview */}
                {formCustomPin ? (
                  <div className="relative w-11 h-11 rounded-xl overflow-hidden border-2 flex-shrink-0" style={{ borderColor: formPinColor }}>
                    <img src={formCustomPin} alt="" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 text-[11px] font-bold text-black"
                    style={{ background: formPinColor }}
                  >
                    <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4">
                      <path d="M8 1.75C5.51 1.75 3.5 3.76 3.5 6.25C3.5 9.63 8 14.25 8 14.25S12.5 9.63 12.5 6.25C12.5 3.76 10.49 1.75 8 1.75Z" fill="currentColor" />
                      <circle cx="8" cy="6.25" r="1.5" fill="white" />
                    </svg>
                  </div>
                )}

                {/* Color Swatches */}
                <div className="flex items-center gap-1.5 flex-wrap flex-1">
                  {PIN_COLORS.map((color) => (
                    <button
                      key={color}
                      onClick={() => setFormPinColor(color)}
                      className={`w-6 h-6 rounded-full transition-all ${
                        formPinColor === color
                          ? 'ring-2 ring-white/90 ring-offset-1 ring-offset-bg scale-110'
                          : 'hover:scale-110 opacity-60 hover:opacity-100'
                      }`}
                      style={{ background: color }}
                    />
                  ))}
                </div>
              </div>

              {/* Custom icon upload */}
              <label className="flex items-center gap-3 rounded-lg border border-dashed border-border-3 px-3 py-2.5 cursor-pointer hover:border-accent/40 hover:bg-accent/[0.03] transition-all group">
                <div className="w-8 h-8 rounded-lg bg-surface-3 flex items-center justify-center flex-shrink-0 group-hover:bg-accent/10 transition-colors">
                  <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5 text-muted group-hover:text-accent transition-colors">
                    <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <span className="text-[12px] font-medium text-muted-2 group-hover:text-foreground transition-colors block">
                    {formCustomPin ? 'Replace custom icon' : 'Upload custom icon'}
                  </span>
                  <span className="text-[10px] text-muted block">PNG, SVG, or JPG</span>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const reader = new FileReader()
                    reader.onload = () => {
                      if (typeof reader.result === 'string') setFormCustomPin(reader.result)
                    }
                    reader.readAsDataURL(file)
                    e.target.value = ''
                  }}
                />
              </label>
            </div>

            {/* Property Images */}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-widest text-muted block mb-2">
                Photos
              </label>
              {formImages.length === 0 ? (
                <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border-3 py-6 cursor-pointer hover:border-accent/40 hover:bg-accent/[0.03] transition-all group">
                  <div className="w-10 h-10 rounded-xl bg-surface-3 flex items-center justify-center group-hover:bg-accent/10 transition-colors">
                    <svg viewBox="0 0 20 20" fill="none" className="w-5 h-5 text-muted group-hover:text-accent transition-colors">
                      <rect x="2" y="3.5" width="16" height="13" rx="2" stroke="currentColor" strokeWidth={1.3} />
                      <circle cx="7" cy="8.5" r="1.5" stroke="currentColor" strokeWidth={1.3} />
                      <path d="M2 14l4.5-4.5L9 12l3.5-4L18 14" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <span className="text-[12px] text-muted-2 group-hover:text-foreground transition-colors">Add property photos</span>
                  <span className="text-[10px] text-muted">Click to browse or drag and drop</span>
                  <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
                </label>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    {formImages.map((img, i) => (
                      <div key={i} className="relative aspect-[4/3] rounded-lg overflow-hidden border border-border-2 group">
                        <img src={img} alt="" className="w-full h-full object-cover" />
                        <button
                          onClick={() => removeImage(i)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <svg viewBox="0 0 12 12" fill="none" stroke="white" strokeWidth={1.5} className="w-2.5 h-2.5">
                            <path d="M2 2l8 8M10 2l-8 8" strokeLinecap="round" />
                          </svg>
                        </button>
                      </div>
                    ))}
                    <label className="aspect-[4/3] rounded-lg border border-dashed border-border-3 flex flex-col items-center justify-center cursor-pointer hover:border-accent/40 hover:bg-surface-2 transition-all group">
                      <svg viewBox="0 0 16 16" fill="none" className="w-4 h-4 text-muted group-hover:text-accent transition-colors">
                        <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                      </svg>
                      <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="pt-2">
              <button
                onClick={saveListing}
                disabled={!formCoords || !formTitle.trim()}
                className="w-full rounded-xl bg-accent px-4 py-3 text-[13px] font-semibold text-black hover:bg-accent-bright transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-glow-sm active:scale-[0.98]"
              >
                Save Listing
              </button>
            </div>
          </div>
                ) : listings.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-surface-2 border border-border flex items-center justify-center mb-4">
                      <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6 text-muted">
                        <path d="M3 9.5L12 4l9 5.5v9a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 18.5v-9z" stroke="currentColor" strokeWidth={1.5} />
                        <path d="M9 21V13h6v8" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                      </svg>
                    </div>
                    <h3 className="font-display text-[14px] font-bold tracking-tight mb-1.5">No listings yet</h3>
                    <p className="text-[12px] text-muted leading-relaxed max-w-[220px]">
                      Click &ldquo;Add Listing&rdquo; to create your first property
                    </p>
                  </div>
                ) : (
                  <div className="p-3 space-y-3">
                    {listings.map((listing) => (
                      <div
                        key={listing.id}
                        onClick={() => flyToListing(listing)}
                        className={`rounded-xl border overflow-hidden cursor-pointer transition-all group hover:shadow-card ${
                          selectedId === listing.id
                            ? 'border-accent/40 bg-accent/[0.04] shadow-glow-sm'
                            : 'border-border bg-surface hover:border-border-2'
                        }`}
                      >
                        {listing.images.length > 0 && (
                          <div className="h-32 overflow-hidden">
                            <img
                              src={listing.images[0]}
                              alt={listing.title}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                          </div>
                        )}
                        <div className="p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="text-[13px] font-semibold text-foreground truncate">{listing.title}</h4>
                              <p className="text-[11px] text-muted mt-0.5 truncate flex items-center gap-1">
                                <svg viewBox="0 0 16 16" fill="none" className="w-3 h-3 flex-shrink-0">
                                  <path d="M8 1.75C5.51 1.75 3.5 3.76 3.5 6.25C3.5 9.63 8 14.25 8 14.25S12.5 9.63 12.5 6.25C12.5 3.76 10.49 1.75 8 1.75Z" stroke="currentColor" strokeWidth={1.2} />
                                  <circle cx="8" cy="6.25" r="1.2" fill="currentColor" />
                                </svg>
                                {listing.location}
                              </p>
                            </div>
                            <span
                              className="text-[12px] font-bold tracking-tight whitespace-nowrap px-2 py-0.5 rounded-md flex-shrink-0"
                              style={{ background: `${listing.pinColor}20`, color: listing.pinColor }}
                            >
                              {PRICE_FORMATTER.format(listing.price)}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 mt-2.5 pt-2.5 border-t border-border">
                            <span className="flex items-center gap-1 text-[10px] text-muted-2">
                              <svg viewBox="0 0 16 16" fill="none" className="w-3 h-3 text-muted">
                                <rect x="1" y="8" width="14" height="5" rx="1" stroke="currentColor" strokeWidth={1.2} />
                                <path d="M3 8V5.5A2.5 2.5 0 015.5 3h5A2.5 2.5 0 0113 5.5V8" stroke="currentColor" strokeWidth={1.2} />
                              </svg>
                              {listing.beds} bed{listing.beds !== 1 ? 's' : ''}
                            </span>
                            <span className="flex items-center gap-1 text-[10px] text-muted-2">
                              <svg viewBox="0 0 16 16" fill="none" className="w-3 h-3 text-muted">
                                <path d="M2 8h12v2a3 3 0 01-3 3H5a3 3 0 01-3-3V8z" stroke="currentColor" strokeWidth={1.2} />
                                <path d="M4 8V4" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" />
                              </svg>
                              {listing.baths} bath{listing.baths !== 1 ? 's' : ''}
                            </span>
                            <span className="flex items-center gap-1 text-[10px] text-muted-2">
                              <svg viewBox="0 0 16 16" fill="none" className="w-3 h-3 text-muted">
                                <rect x="2" y="2" width="12" height="12" rx="1" stroke="currentColor" strokeWidth={1.2} />
                                <path d="M2 8h12M8 2v12" stroke="currentColor" strokeWidth={1.2} strokeOpacity={0.3} />
                              </svg>
                              {listing.sqft.toLocaleString()} ft²
                            </span>
                          </div>

                          {listing.description && (
                            <p className="mt-2 text-[11px] text-muted leading-relaxed line-clamp-2">
                              {listing.description}
                            </p>
                          )}

                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              deleteListing(listing.id)
                            }}
                            className="mt-2 text-[10px] text-red-400/60 hover:text-red-400 transition-colors"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
