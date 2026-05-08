'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import ThemeToggle from '@/components/ThemeToggle'
import BrandMark from '@/components/BrandMark'

type TC = 'kw' | 'str' | 'fn' | 'num' | 'typ' | 'cmt' | 'op' | ''
interface Token { text: string; cls: TC }
type CodeLine = Token[] | null

function tok(text: string, cls: TC = ''): Token { return { text, cls } }
function kw(text: string) { return tok(text, 'kw') }
function str(text: string) { return tok(text, 'str') }
function fn(text: string) { return tok(text, 'fn') }
function num(text: string) { return tok(text, 'num') }
function typ(text: string) { return tok(text, 'typ') }
function cmt(text: string) { return tok(text, 'cmt') }
function op(text: string) { return tok(text, 'op') }

const CLS_MAP: Record<TC, string> = {
  kw: 'text-[#c678dd]',
  str: 'text-[#98c379]',
  fn: 'text-[#61afef]',
  num: 'text-[#d19a66]',
  typ: 'text-[#e5c07b]',
  cmt: 'text-[#5c6370] italic',
  op: 'text-[#56b6c2]',
  '': 'text-[#abb2bf]',
}

interface DocSection {
  id: string
  title: string
  content: SectionBlock[]
}

type SectionBlock =
  | { type: 'prose'; text: string }
  | { type: 'code'; lang: string; filename: string; lines: CodeLine[] }
  | { type: 'heading'; text: string }
  | { type: 'params'; items: { name: string; type: string; desc: string; optional?: boolean }[] }
  | { type: 'returns'; type_: string; desc: string }
  | { type: 'divider' }
  | { type: 'callout'; variant: 'info' | 'tip' | 'warn'; text: string }

// ─────────────────────────────────────────────────────────────────────────────
// SECTIONS
// ─────────────────────────────────────────────────────────────────────────────

const SECTIONS: DocSection[] = [
  // ── 1. Getting Started ──
  {
    id: 'getting-started',
    title: 'Getting Started',
    content: [
      { type: 'prose', text: 'naviOS is an open-source navigation SDK that provides routing, geocoding, and interactive maps without requiring API keys. Built on OpenStreetMap, Valhalla, and MapLibre GL — with built-in caching, retry logic, and offline support.' },
      { type: 'heading', text: 'Installation' },
      { type: 'code', lang: 'bash', filename: 'Terminal', lines: [
        [tok('npm install '), tok('@navios-sdk/web', 'str')],
      ]},
      { type: 'callout', variant: 'tip', text: 'For server-side or headless use (geocoding, routing — no map rendering), install the lighter core package: npm install @navios-sdk/core' },
      { type: 'heading', text: 'Quick Start' },
      { type: 'code', lang: 'typescript', filename: 'app.ts', lines: [
        [kw('import'), tok(' { '), typ('Navios'), tok(' } '), kw('from'), str(" '@navios-sdk/web'")],
        null,
        [kw('const'), tok(' nav '), op('='), kw(' new'), fn(' Navios'), tok('()')],
        null,
        [cmt('// Create a map (async — returns Promise<NaviosMap>)')],
        [kw('const'), tok(' map '), op('='), kw(' await'), tok(' nav.'), fn('map'), tok('({')],
        [tok('  container: '), str("'map'"), tok(',')],
        [tok('  center: { lat: '), num('48.8566'), tok(', lng: '), num('2.3522'), tok(' },')],
        [tok('  zoom: '), num('12')],
        [tok('})')],
        null,
        [cmt('// Geocode an address')],
        [kw('const'), tok(' result '), op('='), kw(' await'), tok(' nav.'), fn('geocode'), tok('({')],
        [tok('  address: '), str("'Eiffel Tower, Paris'")],
        [tok('})')],
        null,
        [tok('console.'), fn('log'), tok('(result.lat, result.lng, result.displayName)')],
      ]},
      { type: 'heading', text: 'Configuration' },
      { type: 'prose', text: 'naviOS works out of the box with zero configuration. Optionally configure custom service URLs (including fallback arrays), retry behavior, caching, and offline persistence:' },
      { type: 'code', lang: 'typescript', filename: 'config.ts', lines: [
        [kw('const'), tok(' nav '), op('='), kw(' new'), fn(' Navios'), tok('({')],
        [cmt('  // Service URLs — string or string[] for fallback')],
        [tok('  valhallaUrl: ['), str("'https://primary.example.com'"), tok(', '), str("'https://backup.example.com'"), tok('],')],
        [tok('  nominatimUrl: '), str("'https://your-nominatim.example.com'"), tok(',')],
        [tok('  photonUrl: '), str("'https://your-photon.example.com'"), tok(',')],
        null,
        [cmt('  // Retry — exponential backoff on transient failures')],
        [tok('  retry: { maxRetries: '), num('3'), tok(', baseDelay: '), num('300'), tok(', maxDelay: '), num('5000'), tok(' },')],
        null,
        [cmt('  // In-memory LRU cache')],
        [tok('  cache: { enabled: '), kw('true'), tok(', maxSize: '), num('100'), tok(', ttl: '), num('300000'), tok(' },')],
        null,
        [cmt('  // Offline persistence')],
        [tok('  offline: {')],
        [tok('    enabled: '), kw('true'), tok(',')],
        [tok('    storageTtl: '), num('86400000'), tok(',      '), cmt('// 24 hours')],
        [tok('    staleWhileOffline: '), kw('true'), tok(',')],
        [tok('    queueRequests: '), kw('true')],
        [tok('  }')],
        [tok('})')],
      ]},
      { type: 'params', items: [
        { name: 'valhallaUrl', type: 'string | string[]', desc: 'Valhalla routing engine URL(s). Arrays enable automatic fallback', optional: true },
        { name: 'nominatimUrl', type: 'string | string[]', desc: 'Nominatim geocoding service URL(s)', optional: true },
        { name: 'photonUrl', type: 'string | string[]', desc: 'Photon search/autocomplete URL(s)', optional: true },
        { name: 'retry', type: 'RetryConfig', desc: 'Retry behavior: maxRetries, baseDelay (ms), maxDelay (ms)', optional: true },
        { name: 'cache', type: 'CacheConfig', desc: 'In-memory LRU cache: enabled, maxSize, ttl (ms)', optional: true },
        { name: 'offline', type: 'OfflineConfig', desc: 'Persistent storage and offline queueing configuration', optional: true },
      ]},
    ],
  },

  // ── 2. Core API ──
  {
    id: 'core-api',
    title: 'Core API',
    content: [
      { type: 'prose', text: 'The core API provides geocoding, reverse geocoding, autocomplete search, and routing — all without map rendering. Use @navios-sdk/core directly for server-side or headless use cases. Every method automatically benefits from retry, fallback, and caching.' },
      { type: 'code', lang: 'bash', filename: 'Terminal', lines: [
        [tok('npm install '), tok('@navios-sdk/core', 'str')],
      ]},
      { type: 'code', lang: 'typescript', filename: 'server.ts', lines: [
        [kw('import'), tok(' { '), typ('NaviosCore'), tok(' } '), kw('from'), str(" '@navios-sdk/core'")],
        null,
        [kw('const'), tok(' nav '), op('='), kw(' new'), fn(' NaviosCore'), tok('()')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'geocode()' },
      { type: 'prose', text: 'Convert a human-readable address into geographic coordinates. Uses Nominatim under the hood with automatic retry and caching.' },
      { type: 'code', lang: 'typescript', filename: 'geocode.ts', lines: [
        [kw('const'), tok(' result '), op('='), kw(' await'), tok(' nav.'), fn('geocode'), tok('({')],
        [tok('  address: '), str("'Louvre Museum, Paris'")],
        [tok('})')],
        null,
        [cmt('// result: {')],
        [cmt('//   lat: 48.8606,')],
        [cmt('//   lng: 2.3376,')],
        [cmt("//   displayName: 'Louvre Museum, Rue de Rivoli, ...'")],
        [cmt('// }')],
      ]},
      { type: 'params', items: [
        { name: 'address', type: 'string', desc: 'The address or place name to geocode' },
      ]},
      { type: 'returns', type_: 'Promise<GeocodeResult>', desc: 'Object containing lat, lng, and displayName' },

      { type: 'divider' },
      { type: 'heading', text: 'reverseGeocode()' },
      { type: 'prose', text: 'Convert geographic coordinates into a human-readable address.' },
      { type: 'code', lang: 'typescript', filename: 'reverse.ts', lines: [
        [kw('const'), tok(' result '), op('='), kw(' await'), tok(' nav.'), fn('reverseGeocode'), tok('({')],
        [tok('  lat: '), num('48.8584'), tok(',')],
        [tok('  lng: '), num('2.2945')],
        [tok('})')],
        null,
        [tok('console.'), fn('log'), tok('(result.displayName)')],
        [cmt("// 'Eiffel Tower, Avenue Anatole France, ...'")],
      ]},
      { type: 'params', items: [
        { name: 'lat', type: 'number', desc: 'Latitude of the location' },
        { name: 'lng', type: 'number', desc: 'Longitude of the location' },
      ]},
      { type: 'returns', type_: 'Promise<GeocodeResult>', desc: 'Object containing lat, lng, and displayName' },

      { type: 'divider' },
      { type: 'heading', text: 'autocomplete()' },
      { type: 'prose', text: 'Real-time search suggestions powered by Photon. Ideal for search-as-you-type inputs.' },
      { type: 'code', lang: 'typescript', filename: 'search.ts', lines: [
        [kw('const'), tok(' results '), op('='), kw(' await'), tok(' nav.'), fn('autocomplete'), tok('({')],
        [tok('  query: '), str("'Berlin Brandenb'"), tok(',')],
        [tok('  limit: '), num('5')],
        [tok('})')],
        null,
        [cmt('// results: [')],
        [cmt("//   { displayName: 'Brandenburg Gate, ...', lat: 52.51, lng: 13.37, ... },")],
        [cmt("//   { displayName: 'Brandenburg, Germany', lat: 52.41, lng: 12.55, ... },")],
        [cmt('//   ...')],
        [cmt('// ]')],
      ]},
      { type: 'params', items: [
        { name: 'query', type: 'string', desc: 'The search string' },
        { name: 'limit', type: 'number', desc: 'Maximum number of results (default: 5)', optional: true },
      ]},
      { type: 'returns', type_: 'Promise<AutocompleteResult[]>', desc: 'Array of results with coordinates and display info' },

      { type: 'divider' },
      { type: 'heading', text: 'route()' },
      { type: 'prose', text: 'Calculate turn-by-turn directions between two points. Supports driving, walking, and cycling via the Valhalla routing engine.' },
      { type: 'code', lang: 'typescript', filename: 'route.ts', lines: [
        [kw('const'), tok(' route '), op('='), kw(' await'), tok(' nav.'), fn('route'), tok('({')],
        [tok('  origin: { lat: '), num('48.8566'), tok(', lng: '), num('2.3522'), tok(' },')],
        [tok('  destination: { lat: '), num('48.8606'), tok(', lng: '), num('2.3376'), tok(' },')],
        [tok('  mode: '), str("'walk'")],
        [tok('})')],
        null,
        [tok('console.'), fn('log'), tok('(route.distanceText)  '), cmt('// "1.2 km"')],
        [tok('console.'), fn('log'), tok('(route.durationText)  '), cmt('// "14 mins"')],
        [tok('console.'), fn('log'), tok('(route.steps)         '), cmt('// Turn-by-turn instructions')],
        [tok('console.'), fn('log'), tok('(route.polyline)      '), cmt('// Array of LatLng points')],
      ]},
      { type: 'params', items: [
        { name: 'origin', type: 'LatLng', desc: 'Starting point with lat and lng' },
        { name: 'destination', type: 'LatLng', desc: 'Ending point with lat and lng' },
        { name: 'mode', type: "'drive' | 'walk' | 'bicycle'", desc: "Travel mode (default: 'drive')", optional: true },
      ]},
      { type: 'returns', type_: 'Promise<RouteResult>', desc: 'Route with duration, distance, polyline geometry, and step-by-step instructions' },

      { type: 'divider' },
      { type: 'heading', text: 'clearCache()' },
      { type: 'prose', text: 'Clears all in-memory LRU caches (geocode, autocomplete, route) and persistent storage if configured.' },
      { type: 'code', lang: 'typescript', filename: 'cache-clear.ts', lines: [
        [tok('nav.'), fn('clearCache'), tok('()')],
      ]},
    ],
  },

  // ── 3. Map API ──
  {
    id: 'map-api',
    title: 'Map API',
    content: [
      { type: 'prose', text: 'The Map API creates GPU-accelerated, interactive vector maps powered by MapLibre GL. Maps are created through the Navios instance and return a NaviosMap object with full control over markers, routes, and viewport.' },
      { type: 'callout', variant: 'info', text: 'map() is asynchronous — it dynamically imports MapLibre GL for optimal bundle splitting. Always use await.' },
      { type: 'heading', text: 'Creating a Map' },
      { type: 'code', lang: 'typescript', filename: 'map.ts', lines: [
        [kw('import'), tok(' { '), typ('Navios'), tok(' } '), kw('from'), str(" '@navios-sdk/web'")],
        null,
        [kw('const'), tok(' nav '), op('='), kw(' new'), fn(' Navios'), tok('()')],
        [kw('const'), tok(' map '), op('='), kw(' await'), tok(' nav.'), fn('map'), tok('({')],
        [tok('  container: '), str("'map'"), tok(',')],
        [tok('  center: { lat: '), num('40.7128'), tok(', lng: '), num('-74.0060'), tok(' },')],
        [tok('  zoom: '), num('13'), tok(',')],
        [tok('  pitch: '), num('45'), tok(',')],
        [tok('  bearing: '), num('-17')],
        [tok('})')],
      ]},
      { type: 'params', items: [
        { name: 'container', type: 'string | HTMLElement', desc: 'DOM element ID or reference for the map' },
        { name: 'center', type: 'LatLng', desc: 'Initial center coordinates', optional: true },
        { name: 'zoom', type: 'number', desc: 'Initial zoom level (default: 12)', optional: true },
        { name: 'style', type: 'string', desc: 'MapLibre style URL. Defaults to CartoDB Voyager', optional: true },
        { name: 'pitch', type: 'number', desc: 'Camera tilt in degrees (default: 0)', optional: true },
        { name: 'bearing', type: 'number', desc: 'Map rotation in degrees (default: 0)', optional: true },
      ]},
      { type: 'returns', type_: 'Promise<NaviosMap>', desc: 'Map instance with marker, route, and viewport controls' },

      { type: 'divider' },
      { type: 'heading', text: 'Viewport Controls' },
      { type: 'prose', text: 'Pan, zoom, and animate the map camera programmatically.' },
      { type: 'code', lang: 'typescript', filename: 'viewport.ts', lines: [
        [cmt('// Instant position change')],
        [tok('map.'), fn('setCenter'), tok('({ lat: '), num('51.5074'), tok(', lng: '), num('-0.1278'), tok(' })')],
        [tok('map.'), fn('setZoom'), tok('('), num('15'), tok(')')],
        null,
        [cmt('// Smooth animated fly-to')],
        [tok('map.'), fn('flyTo'), tok('({ lat: '), num('35.6762'), tok(', lng: '), num('139.6503'), tok(' }, '), num('14'), tok(')')],
        null,
        [cmt('// Read current state')],
        [kw('const'), tok(' center '), op('='), tok(' map.'), fn('getCenter'), tok('()  '), cmt('// { lat, lng }')],
        [kw('const'), tok(' zoom '), op('='), tok(' map.'), fn('getZoom'), tok('()    '), cmt('// number')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Lifecycle' },
      { type: 'code', lang: 'typescript', filename: 'lifecycle.ts', lines: [
        [cmt('// Recalculate dimensions after container resize')],
        [tok('map.'), fn('resize'), tok('()')],
        null,
        [cmt('// Clean up: removes all markers, routes, and the map instance')],
        [tok('map.'), fn('remove'), tok('()')],
        null,
        [cmt('// Access the underlying MapLibre GL instance')],
        [kw('const'), tok(' gl '), op('='), tok(' map.'), fn('getMapInstance'), tok('()')],
      ]},
    ],
  },

  // ── 4. Navigation ──
  {
    id: 'navigation',
    title: 'Navigation',
    content: [
      { type: 'prose', text: 'Combine routing with map rendering to display turn-by-turn navigation. This is the full workflow: geocode origin and destination, calculate a route, draw it on the map, and display step-by-step instructions.' },
      { type: 'heading', text: 'Full Example' },
      { type: 'code', lang: 'typescript', filename: 'navigation.ts', lines: [
        [kw('import'), tok(' { '), typ('Navios'), tok(' } '), kw('from'), str(" '@navios-sdk/web'")],
        null,
        [kw('const'), tok(' nav '), op('='), kw(' new'), fn(' Navios'), tok('()')],
        [kw('const'), tok(' map '), op('='), kw(' await'), tok(' nav.'), fn('map'), tok('({ container: '), str("'map'"), tok(' })')],
        null,
        [cmt('// Geocode both endpoints')],
        [kw('const'), tok(' origin '), op('='), kw(' await'), tok(' nav.'), fn('geocode'), tok('({ address: '), str("'Eiffel Tower'"), tok(' })')],
        [kw('const'), tok(' dest '), op('='), kw(' await'), tok(' nav.'), fn('geocode'), tok('({ address: '), str("'Louvre Museum'"), tok(' })')],
        null,
        [cmt('// Calculate route')],
        [kw('const'), tok(' route '), op('='), kw(' await'), tok(' nav.'), fn('route'), tok('({')],
        [tok('  origin,')],
        [tok('  destination: dest,')],
        [tok('  mode: '), str("'walk'")],
        [tok('})')],
        null,
        [cmt('// Place markers')],
        [tok('map.'), fn('addMarker'), tok('({ ...origin, color: '), str("'#22ff88'"), tok(', label: '), str("'Start'"), tok(' })')],
        [tok('map.'), fn('addMarker'), tok('({ ...dest, color: '), str("'#ff4444'"), tok(', label: '), str("'End'"), tok(' })')],
        null,
        [cmt('// Draw route and fit viewport')],
        [tok('map.'), fn('drawRoute'), tok('(route.polyline)')],
        [tok('map.'), fn('fitRoute'), tok('(route.polyline)')],
        null,
        [cmt('// Display turn-by-turn instructions')],
        [tok('route.steps.'), fn('forEach'), tok('((step, i) '), op('=>'), tok(' {')],
        [tok('  console.'), fn('log'), tok('(`${i + 1}. ${step.instruction} (${step.distanceText})`)')],
        [tok('})')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Route Display Options' },
      { type: 'prose', text: 'Customize how routes appear on the map. The SDK draws a main line with an optional outline underneath.' },
      { type: 'code', lang: 'typescript', filename: 'route-style.ts', lines: [
        [tok('map.'), fn('drawRoute'), tok('(route.polyline, {')],
        [tok('  color: '), str("'#6366f1'"), tok(',       '), cmt('// Route line color')],
        [tok('  width: '), num('6'), tok(',              '), cmt('// Line width in pixels')],
        [tok('  opacity: '), num('0.85'), tok(',         '), cmt('// Line opacity')],
        [tok('  outlineColor: '), str("'#000'"), tok(',  '), cmt('// Border color')],
        [tok('  outlineWidth: '), num('2'), tok('        '), cmt('// Border width')],
        [tok('})')],
      ]},
      { type: 'params', items: [
        { name: 'color', type: 'string', desc: "Route line color (default: '#22ff88')", optional: true },
        { name: 'width', type: 'number', desc: 'Line width in pixels (default: 5)', optional: true },
        { name: 'opacity', type: 'number', desc: 'Line opacity 0\u20131 (default: 0.9)', optional: true },
        { name: 'outlineColor', type: 'string', desc: "Route outline color (default: '#000000')", optional: true },
        { name: 'outlineWidth', type: 'number', desc: 'Outline width in pixels (default: 3)', optional: true },
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Clearing' },
      { type: 'code', lang: 'typescript', filename: 'clear.ts', lines: [
        [tok('map.'), fn('clearRoute'), tok('()    '), cmt('// Remove drawn route')],
        [tok('map.'), fn('clearMarkers'), tok('()  '), cmt('// Remove all markers')],
      ]},
    ],
  },

  // ── 5. Markers ──
  {
    id: 'markers',
    title: 'Markers',
    content: [
      { type: 'prose', text: 'Add interactive markers to pinpoint locations on the map. Markers support custom colors, labels with popups, drag interaction, and fully custom HTML elements.' },
      { type: 'heading', text: 'Basic Marker' },
      { type: 'code', lang: 'typescript', filename: 'marker.ts', lines: [
        [kw('const'), tok(' marker '), op('='), tok(' map.'), fn('addMarker'), tok('({')],
        [tok('  lat: '), num('48.8584'), tok(',')],
        [tok('  lng: '), num('2.2945'), tok(',')],
        [tok('  color: '), str("'#22ff88'"), tok(',')],
        [tok('  label: '), str("'Eiffel Tower'"), tok(',')],
        [tok('  draggable: '), kw('true')],
        [tok('})')],
      ]},
      { type: 'params', items: [
        { name: 'lat', type: 'number', desc: 'Marker latitude' },
        { name: 'lng', type: 'number', desc: 'Marker longitude' },
        { name: 'color', type: 'string', desc: "Marker color (default: '#22ff88')", optional: true },
        { name: 'label', type: 'string', desc: 'Popup text shown on click', optional: true },
        { name: 'draggable', type: 'boolean', desc: 'Allow user to drag the marker (default: false)', optional: true },
        { name: 'element', type: 'HTMLElement', desc: 'Custom DOM element as marker icon', optional: true },
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Marker Instance Methods' },
      { type: 'code', lang: 'typescript', filename: 'marker-methods.ts', lines: [
        [cmt('// Move marker to a new position')],
        [tok('marker.'), fn('setPosition'), tok('({ lat: '), num('48.86'), tok(', lng: '), num('2.35'), tok(' })')],
        null,
        [cmt('// Get current position')],
        [kw('const'), tok(' pos '), op('='), tok(' marker.'), fn('getPosition'), tok('()  '), cmt('// { lat, lng }')],
        null,
        [cmt('// Remove marker from map')],
        [tok('marker.'), fn('remove'), tok('()')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Custom HTML Marker' },
      { type: 'code', lang: 'typescript', filename: 'custom-marker.ts', lines: [
        [kw('const'), tok(' el '), op('='), tok(' document.'), fn('createElement'), tok('('), str("'div'"), tok(')')],
        [tok('el.innerHTML '), op('='), str(" '\u{1F4CD}'")],
        [tok('el.style.fontSize '), op('='), str(" '32px'")],
        null,
        [tok('map.'), fn('addMarker'), tok('({')],
        [tok('  lat: '), num('48.8566'), tok(', lng: '), num('2.3522'), tok(',')],
        [tok('  element: el')],
        [tok('})')],
      ]},
    ],
  },

  // ── 6. Map Styling ──
  {
    id: 'map-styling',
    title: 'Map Styling',
    content: [
      { type: 'prose', text: 'Maps are rendered using MapLibre GL with vector tiles. You have full control over the visual style by providing any MapLibre-compatible style URL. The SDK defaults to CartoDB Voyager \u2014 a clean, light basemap.' },
      { type: 'heading', text: 'Built-in Styles' },
      { type: 'code', lang: 'typescript', filename: 'styles.ts', lines: [
        [cmt('// Light (default) \u2014 CartoDB Voyager')],
        [kw('const'), tok(' map '), op('='), kw(' await'), tok(' nav.'), fn('map'), tok('({ container: '), str("'map'"), tok(' })')],
        null,
        [cmt('// Dark mode \u2014 CartoDB Dark Matter')],
        [kw('const'), tok(' map '), op('='), kw(' await'), tok(' nav.'), fn('map'), tok('({')],
        [tok('  container: '), str("'map'"), tok(',')],
        [tok('  style: '), str("'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'")],
        [tok('})')],
        null,
        [cmt('// Positron \u2014 minimal and clean')],
        [kw('const'), tok(' map '), op('='), kw(' await'), tok(' nav.'), fn('map'), tok('({')],
        [tok('  container: '), str("'map'"), tok(',')],
        [tok('  style: '), str("'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'")],
        [tok('})')],
      ]},
      { type: 'callout', variant: 'info', text: 'Any MapLibre GL style JSON URL works. Host your own style, use Maptiler, or create custom styles at maplibre.org/maputnik.' },

      { type: 'divider' },
      { type: 'heading', text: 'Accessing the MapLibre Instance' },
      { type: 'prose', text: 'For advanced styling \u2014 layer visibility, paint properties, 3D terrain, sky layers \u2014 access the underlying MapLibre GL map directly:' },
      { type: 'code', lang: 'typescript', filename: 'advanced-style.ts', lines: [
        [kw('const'), tok(' gl '), op('='), tok(' map.'), fn('getMapInstance'), tok('()')],
        null,
        [cmt('// Modify layer paint properties')],
        [tok('gl.'), fn('setPaintProperty'), tok('('), str("'water'"), tok(', '), str("'fill-color'"), tok(', '), str("'#1a1a2e'"), tok(')')],
        null,
        [cmt('// Toggle layer visibility')],
        [tok('gl.'), fn('setLayoutProperty'), tok('('), str("'poi-label'"), tok(', '), str("'visibility'"), tok(', '), str("'none'"), tok(')')],
        null,
        [cmt('// Listen to map events')],
        [tok('gl.'), fn('on'), tok('('), str("'click'"), tok(', (e) '), op('=>'), tok(' {')],
        [tok('  console.'), fn('log'), tok('('), str("'Clicked at:'"), tok(', e.lngLat)')],
        [tok('})')],
      ]},
    ],
  },

  // ── 7. Error Handling ──
  {
    id: 'error-handling',
    title: 'Error Handling',
    content: [
      { type: 'prose', text: 'All SDK methods throw typed NaviosError instances with structured error codes, HTTP status, and service information. This makes it straightforward to handle specific failure modes \u2014 network issues, rate limits, invalid inputs \u2014 without parsing error messages.' },
      { type: 'heading', text: 'NaviosError' },
      { type: 'code', lang: 'typescript', filename: 'error-handling.ts', lines: [
        [kw('import'), tok(' { '), typ('NaviosError'), tok(', '), typ('NaviosErrorCode'), tok(' } '), kw('from'), str(" '@navios-sdk/core'")],
        null,
        [kw('try'), tok(' {')],
        [tok('  '), kw('const'), tok(' result '), op('='), kw(' await'), tok(' nav.'), fn('geocode'), tok('({ address: '), str("'xyznonexistent'"), tok(' })')],
        [tok('} '), kw('catch'), tok(' (err) {')],
        [tok('  '), kw('if'), tok(' (err '), kw('instanceof'), typ(' NaviosError'), tok(') {')],
        [tok('    console.'), fn('log'), tok('(err.code)      '), cmt("// 'NOT_FOUND'")],
        [tok('    console.'), fn('log'), tok('(err.service)   '), cmt("// 'nominatim'")],
        [tok('    console.'), fn('log'), tok('(err.retryable) '), cmt('// false')],
        [tok('    console.'), fn('log'), tok('(err.status)    '), cmt('// 404 (if HTTP error)')],
        [tok('  }')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Error Codes' },
      { type: 'prose', text: 'Each error carries a NaviosErrorCode that classifies the failure. Retryable errors are automatically retried by the SDK before being thrown.' },
      { type: 'code', lang: 'typescript', filename: 'error-codes.ts', lines: [
        [kw('enum'), typ(' NaviosErrorCode'), tok(' {')],
        [tok('  NETWORK_ERROR  '), op('='), str(" 'NETWORK_ERROR'"), tok(',  '), cmt('// retryable')],
        [tok('  RATE_LIMITED   '), op('='), str(" 'RATE_LIMITED'"), tok(',   '), cmt('// retryable')],
        [tok('  SERVICE_ERROR  '), op('='), str(" 'SERVICE_ERROR'"), tok(',  '), cmt('// retryable (5xx)')],
        [tok('  NOT_FOUND      '), op('='), str(" 'NOT_FOUND'"), tok(',      '), cmt('// non-retryable')],
        [tok('  INVALID_INPUT  '), op('='), str(" 'INVALID_INPUT'"), tok(',  '), cmt('// non-retryable')],
        [tok('  PARSE_ERROR    '), op('='), str(" 'PARSE_ERROR'"), tok(',    '), cmt('// non-retryable')],
        [tok('  OFFLINE        '), op('='), str(" 'OFFLINE'"), tok(',        '), cmt('// request queued')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Handling Offline Errors' },
      { type: 'prose', text: 'When a request fails due to network connectivity and queueRequests is enabled, the SDK throws an OFFLINE error and enqueues the request for automatic replay when connectivity returns.' },
      { type: 'code', lang: 'typescript', filename: 'offline-catch.ts', lines: [
        [kw('try'), tok(' {')],
        [tok('  '), kw('const'), tok(' route '), op('='), kw(' await'), tok(' nav.'), fn('route'), tok('({ origin, destination })')],
        [tok('} '), kw('catch'), tok(' (err) {')],
        [tok('  '), kw('if'), tok(' (err '), kw('instanceof'), typ(' NaviosError'), tok(' && err.code '), op('==='), tok(' NaviosErrorCode.OFFLINE) {')],
        [tok('    console.'), fn('log'), tok('('), str("'Request queued for retry when back online'"), tok(')')],
        [tok('    console.'), fn('log'), tok('('), str("'Queued requests:'"), tok(', nav.queue.size)')],
        [tok('  }')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'NaviosError Properties' },
      { type: 'params', items: [
        { name: 'code', type: 'NaviosErrorCode', desc: 'Structured error classification' },
        { name: 'service', type: "ServiceName", desc: "Which backend failed: 'valhalla' | 'nominatim' | 'photon'" },
        { name: 'retryable', type: 'boolean', desc: 'Whether the SDK already attempted retries before throwing' },
        { name: 'status', type: 'number', desc: 'HTTP status code (when applicable)', optional: true },
        { name: 'cause', type: 'unknown', desc: 'Original underlying error', optional: true },
      ]},
    ],
  },

  // ── 8. Resilience ──
  {
    id: 'resilience',
    title: 'Resilience',
    content: [
      { type: 'prose', text: 'Every network request made by the SDK passes through automatic retry and URL fallback layers. Retryable errors (network failures, 429s, 5xx responses) are retried with exponential backoff. When multiple service URLs are configured, each URL is attempted before moving to the next.' },
      { type: 'heading', text: 'Retry Configuration' },
      { type: 'prose', text: 'Customize retry behavior globally. The SDK uses exponential backoff with jitter by default.' },
      { type: 'code', lang: 'typescript', filename: 'retry.ts', lines: [
        [kw('const'), tok(' nav '), op('='), kw(' new'), fn(' Navios'), tok('({')],
        [tok('  retry: {')],
        [tok('    maxRetries: '), num('3'), tok(',    '), cmt('// Attempts after initial failure (default: 3)')],
        [tok('    baseDelay: '), num('300'), tok(',    '), cmt('// Initial delay in ms (default: 300)')],
        [tok('    maxDelay: '), num('5000'), tok('    '), cmt('// Delay cap in ms (default: 5000)')],
        [tok('  }')],
        [tok('})')],
      ]},
      { type: 'callout', variant: 'info', text: 'Backoff formula: min(baseDelay * 2^attempt + random(0-100ms), maxDelay). Non-retryable errors (NOT_FOUND, INVALID_INPUT, PARSE_ERROR) are thrown immediately without retry.' },

      { type: 'divider' },
      { type: 'heading', text: 'URL Fallback' },
      { type: 'prose', text: 'Provide an array of URLs for any service. If the first URL fails with a retryable error (after exhausting retries), the SDK automatically falls through to the next URL.' },
      { type: 'code', lang: 'typescript', filename: 'fallback.ts', lines: [
        [kw('const'), tok(' nav '), op('='), kw(' new'), fn(' Navios'), tok('({')],
        [tok('  valhallaUrl: [')],
        [tok('    '), str("'https://valhalla-primary.example.com'"), tok(',')],
        [tok('    '), str("'https://valhalla-backup.example.com'"), tok(',')],
        [tok('    '), str("'https://valhalla1.openstreetmap.de'"), tok('  '), cmt('// Public fallback')],
        [tok('  ],')],
        [tok('  nominatimUrl: [')],
        [tok('    '), str("'https://nominatim-1.example.com'"), tok(',')],
        [tok('    '), str("'https://nominatim.openstreetmap.org'")],
        [tok('  ]')],
        [tok('})')],
      ]},
      { type: 'callout', variant: 'tip', text: 'Fallback is transparent to your application code. Each URL in the array is tried with the full retry cycle before moving to the next. Non-retryable errors (e.g. 404, bad input) are thrown immediately without fallback.' },
    ],
  },

  // ── 9. Caching ──
  {
    id: 'caching',
    title: 'Caching',
    content: [
      { type: 'prose', text: 'The SDK includes a two-tier caching system. An in-memory LRU cache provides instant hits for repeated requests. An optional persistent storage layer (via StorageAdapter) survives page reloads and enables stale-while-offline behavior.' },
      { type: 'heading', text: 'In-Memory LRU Cache' },
      { type: 'prose', text: 'Enabled by default. Each method (geocode, autocomplete, route) maintains its own separate LRU cache with configurable size and TTL.' },
      { type: 'code', lang: 'typescript', filename: 'cache-config.ts', lines: [
        [kw('const'), tok(' nav '), op('='), kw(' new'), fn(' Navios'), tok('({')],
        [tok('  cache: {')],
        [tok('    enabled: '), kw('true'), tok(',      '), cmt('// default: true')],
        [tok('    maxSize: '), num('100'), tok(',      '), cmt('// Max entries per cache (default: 100)')],
        [tok('    ttl: '), num('300000'), tok('        '), cmt('// Time-to-live in ms (default: 5 min)')],
        [tok('  }')],
        [tok('})')],
      ]},
      { type: 'params', items: [
        { name: 'enabled', type: 'boolean', desc: 'Enable/disable in-memory caching (default: true)', optional: true },
        { name: 'maxSize', type: 'number', desc: 'Maximum entries per cache before LRU eviction (default: 100)', optional: true },
        { name: 'ttl', type: 'number', desc: 'Time-to-live in milliseconds (default: 300000 / 5 min)', optional: true },
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Persistent Storage' },
      { type: 'prose', text: 'Provide a StorageAdapter to persist cache entries across sessions. The @navios-sdk/web package includes IndexedDBAdapter for browser environments. Any adapter implementing the StorageAdapter interface works.' },
      { type: 'code', lang: 'typescript', filename: 'persistent-cache.ts', lines: [
        [kw('import'), tok(' { '), typ('Navios'), tok(', '), typ('IndexedDBAdapter'), tok(' } '), kw('from'), str(" '@navios-sdk/web'")],
        null,
        [kw('const'), tok(' nav '), op('='), kw(' new'), fn(' Navios'), tok('({')],
        [tok('  offline: {')],
        [tok('    enabled: '), kw('true'), tok(',')],
        [tok('    storage: '), kw('new'), fn(' IndexedDBAdapter'), tok('(),  '), cmt('// Auto-injected when enabled: true')],
        [tok('    storageTtl: '), num('86400000'), tok(',            '), cmt('// 24h (default)')],
        [tok('    staleWhileOffline: '), kw('true'), tok('          '), cmt('// Serve expired data when offline')],
        [tok('  }')],
        [tok('})')],
      ]},
      { type: 'callout', variant: 'tip', text: 'When offline.enabled is true but no storage adapter is provided, @navios-sdk/web automatically injects IndexedDBAdapter. With @navios-sdk/core you must provide your own StorageAdapter.' },

      { type: 'divider' },
      { type: 'heading', text: 'Custom Storage Adapter' },
      { type: 'prose', text: 'Implement the StorageAdapter interface to use any storage backend \u2014 localStorage, SQLite, Redis, filesystem, etc.' },
      { type: 'code', lang: 'typescript', filename: 'custom-adapter.ts', lines: [
        [kw('import'), kw(' type'), tok(' { '), typ('StorageAdapter'), tok(' } '), kw('from'), str(" '@navios-sdk/core'")],
        null,
        [kw('class'), typ(' LocalStorageAdapter'), kw(' implements'), typ(' StorageAdapter'), tok(' {')],
        [tok('  '), kw('async'), fn(' get'), tok('(key: '), typ('string'), tok('): '), typ('Promise'), tok('<'), typ('string'), tok(' | '), kw('null'), tok('> {')],
        [tok('    '), kw('return'), tok(' localStorage.'), fn('getItem'), tok('(key)')],
        [tok('  }')],
        [tok('  '), kw('async'), fn(' set'), tok('(key: '), typ('string'), tok(', value: '), typ('string'), tok('): '), typ('Promise'), tok('<'), typ('void'), tok('> {')],
        [tok('    localStorage.'), fn('setItem'), tok('(key, value)')],
        [tok('  }')],
        [tok('  '), kw('async'), fn(' delete'), tok('(key: '), typ('string'), tok('): '), typ('Promise'), tok('<'), typ('void'), tok('> {')],
        [tok('    localStorage.'), fn('removeItem'), tok('(key)')],
        [tok('  }')],
        [tok('  '), kw('async'), fn(' clear'), tok('(): '), typ('Promise'), tok('<'), typ('void'), tok('> {')],
        [tok('    localStorage.'), fn('clear'), tok('()')],
        [tok('  }')],
        [tok('}')],
      ]},
    ],
  },

  // ── 10. Offline Support ──
  {
    id: 'offline-support',
    title: 'Offline Support',
    content: [
      { type: 'prose', text: 'The @navios-sdk/web package includes a full offline system: a request queue for failed API calls, automatic replay on reconnection, tile precaching for map regions, service worker integration, and event-driven status updates.' },
      { type: 'heading', text: 'OfflineManager' },
      { type: 'prose', text: 'Every Navios instance exposes an offline property \u2014 an OfflineManager that coordinates offline behavior.' },
      { type: 'code', lang: 'typescript', filename: 'offline-manager.ts', lines: [
        [kw('const'), tok(' nav '), op('='), kw(' new'), fn(' Navios'), tok('({ offline: { enabled: '), kw('true'), tok(' } })')],
        null,
        [cmt('// Check connectivity')],
        [tok('console.'), fn('log'), tok('(nav.offline.isOnline)  '), cmt('// true | false')],
        null,
        [cmt('// Listen for connectivity changes')],
        [tok('nav.offline.'), fn('on'), tok('('), str("'online'"), tok(', () '), op('=>'), tok(' console.'), fn('log'), tok('('), str("'Back online!'"), tok('))')],
        [tok('nav.offline.'), fn('on'), tok('('), str("'offline'"), tok(', () '), op('=>'), tok(' console.'), fn('log'), tok('('), str("'Gone offline'"), tok('))')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Request Queue' },
      { type: 'prose', text: 'When a request fails due to network connectivity and queueRequests is enabled, it is automatically enqueued. When the browser comes back online, OfflineManager replays all pending requests.' },
      { type: 'code', lang: 'typescript', filename: 'queue.ts', lines: [
        [cmt('// Check pending requests')],
        [tok('console.'), fn('log'), tok('(nav.queue.size)      '), cmt('// number of queued requests')],
        [tok('console.'), fn('log'), tok('(nav.queue.pending)   '), cmt('// ReadonlyArray<QueuedRequest>')],
        null,
        [cmt('// Manually replay the queue')],
        [kw('const'), tok(' results '), op('='), kw(' await'), tok(' nav.offline.'), fn('replayQueue'), tok('()')],
        [tok('results.'), fn('forEach'), tok('(({ request, result, error }) '), op('=>'), tok(' {')],
        [tok('  '), kw('if'), tok(' (error) console.'), fn('log'), tok('(`Failed: ${request.method}`, error)')],
        [tok('  '), kw('else'), tok(' console.'), fn('log'), tok('(`Replayed: ${request.method}`, result)')],
        [tok('})')],
        null,
        [cmt('// Listen for automatic replays')],
        [tok('nav.offline.'), fn('on'), tok('('), str("'replayed'"), tok(', (results) '), op('=>'), tok(' {')],
        [tok('  console.'), fn('log'), tok('(`Replayed ${results.length} queued requests`)')],
        [tok('})')],
        null,
        [cmt('// Clear the queue')],
        [tok('nav.queue.'), fn('clear'), tok('()')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Tile Precaching' },
      { type: 'prose', text: 'Download map tiles for a geographic region ahead of time so the map works offline. The service worker serves cached tiles via a cache-first strategy.' },
      { type: 'code', lang: 'typescript', filename: 'precache.ts', lines: [
        [kw('import'), tok(' { '), fn('estimateTileCount'), tok(' } '), kw('from'), str(" '@navios-sdk/web'")],
        null,
        [kw('const'), tok(' bounds '), op('='), tok(' {')],
        [tok('  north: '), num('48.92'), tok(', south: '), num('48.80'), tok(',')],
        [tok('  east: '), num('2.42'), tok(', west: '), num('2.25')],
        [tok('}')],
        null,
        [cmt('// Estimate tile count before downloading')],
        [kw('const'), tok(' count '), op('='), fn(' estimateTileCount'), tok('(bounds, '), num('10'), tok(', '), num('14'), tok(')')],
        [tok('console.'), fn('log'), tok('(`${count} tiles to cache`)')],
        null,
        [cmt('// Precache the region')],
        [kw('const'), tok(' result '), op('='), kw(' await'), tok(' nav.offline.'), fn('precacheRegion'), tok('({')],
        [tok('  bounds,')],
        [tok('  tileUrl: '), str("'https://tile.openstreetmap.org/{z}/{x}/{y}.png'"), tok(',')],
        [tok('  minZoom: '), num('10'), tok(',')],
        [tok('  maxZoom: '), num('14'), tok(',')],
        [tok('  concurrency: '), num('6'), tok(',')],
        [tok('  onProgress: (done, total) '), op('=>'), tok(' {')],
        [tok('    console.'), fn('log'), tok('(`${done}/${total} tiles`)  ')],
        [tok('  }')],
        [tok('})')],
        null,
        [tok('console.'), fn('log'), tok('(result)  '), cmt('// { total, cached, skipped, failed }')],
      ]},
      { type: 'params', items: [
        { name: 'bounds', type: 'Bounds', desc: 'Geographic bounding box: { north, south, east, west }' },
        { name: 'tileUrl', type: 'string', desc: 'Tile URL template with {z}, {x}, {y} placeholders' },
        { name: 'minZoom', type: 'number', desc: 'Minimum zoom level to cache (default: 10)', optional: true },
        { name: 'maxZoom', type: 'number', desc: 'Maximum zoom level to cache (default: 14)', optional: true },
        { name: 'concurrency', type: 'number', desc: 'Parallel download limit (default: 6)', optional: true },
        { name: 'onProgress', type: '(done, total) => void', desc: 'Progress callback', optional: true },
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Service Worker' },
      { type: 'prose', text: 'Enable the service worker to intercept tile and style requests for offline map rendering. Tiles use cache-first; styles use network-first with cache fallback.' },
      { type: 'code', lang: 'typescript', filename: 'service-worker.ts', lines: [
        [cmt('// Register the service worker')],
        [kw('await'), tok(' nav.offline.'), fn('enable'), tok('()')],
        [cmt("// Or with custom URL: await nav.offline.enable({ swUrl: '/my-sw.js' })")],
        null,
        [cmt('// Check cached tile count')],
        [kw('const'), tok(' stats '), op('='), kw(' await'), tok(' nav.offline.'), fn('tileStats'), tok('()')],
        [tok('console.'), fn('log'), tok('(stats.tileCount)')],
        null,
        [cmt('// Clear cached tiles')],
        [kw('await'), tok(' nav.offline.'), fn('clearTiles'), tok('()')],
        null,
        [cmt('// Nuclear option: clear everything')],
        [kw('await'), tok(' nav.offline.'), fn('clearAll'), tok('()  '), cmt('// tiles + caches + queue')],
        null,
        [cmt('// Storage usage estimate')],
        [kw('const'), tok(' est '), op('='), kw(' await'), tok(' nav.offline.'), fn('storageEstimate'), tok('()')],
        [tok('console.'), fn('log'), tok('(`${(est.used / 1e6).toFixed(1)} MB / ${(est.quota / 1e6).toFixed(0)} MB`)')],
        null,
        [cmt('// Unregister')],
        [kw('await'), tok(' nav.offline.'), fn('disable'), tok('()')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Events' },
      { type: 'prose', text: 'OfflineManager emits events for connectivity changes, precache progress, and queue replays.' },
      { type: 'code', lang: 'typescript', filename: 'events.ts', lines: [
        [tok('nav.offline.'), fn('on'), tok('('), str("'online'"), tok(', () '), op('=>'), tok(' { ... })')],
        [tok('nav.offline.'), fn('on'), tok('('), str("'offline'"), tok(', () '), op('=>'), tok(' { ... })')],
        [tok('nav.offline.'), fn('on'), tok('('), str("'precache:progress'"), tok(', (done, total) '), op('=>'), tok(' { ... })')],
        [tok('nav.offline.'), fn('on'), tok('('), str("'replayed'"), tok(', (results) '), op('=>'), tok(' { ... })')],
        null,
        [cmt('// Unsubscribe')],
        [tok('nav.offline.'), fn('off'), tok('('), str("'online'"), tok(', handler)')],
      ]},
    ],
  },

  // ── 11. Types Reference ──
  {
    id: 'types-reference',
    title: 'Types Reference',
    content: [
      { type: 'prose', text: 'Complete TypeScript type definitions exported by the SDK. All types are fully exported and available for import from @navios-sdk/core or @navios-sdk/web.' },

      { type: 'heading', text: 'LatLng' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' LatLng'), tok(' {')],
        [tok('  lat: '), typ('number')],
        [tok('  lng: '), typ('number')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'TravelMode' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('type'), typ(' TravelMode'), op(' ='), str(" 'drive'"), op(' |'), str(" 'walk'"), op(' |'), str(" 'bicycle'")],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'GeocodeResult' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' GeocodeResult'), tok(' {')],
        [tok('  lat: '), typ('number')],
        [tok('  lng: '), typ('number')],
        [tok('  displayName: '), typ('string')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'AutocompleteResult' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' AutocompleteResult'), tok(' {')],
        [tok('  lat: '), typ('number')],
        [tok('  lng: '), typ('number')],
        [tok('  displayName: '), typ('string')],
        [tok('  type?: '), typ('string')],
        [tok('  city?: '), typ('string')],
        [tok('  country?: '), typ('string')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'RouteOptions' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' RouteOptions'), tok(' {')],
        [tok('  origin: '), typ('LatLng')],
        [tok('  destination: '), typ('LatLng')],
        [tok('  mode?: '), typ('TravelMode')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'RouteStep' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' RouteStep'), tok(' {')],
        [tok('  instruction: '), typ('string')],
        [tok('  distance: '), typ('number')],
        [tok('  distanceText: '), typ('string')],
        [tok('  duration: '), typ('number')],
        [tok('  durationText: '), typ('string')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'RouteResult' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' RouteResult'), tok(' {')],
        [tok('  durationSeconds: '), typ('number')],
        [tok('  durationText: '), typ('string')],
        [tok('  distanceMeters: '), typ('number')],
        [tok('  distanceText: '), typ('string')],
        [tok('  polyline: '), typ('LatLng[]')],
        [tok('  steps: '), typ('RouteStep[]')],
        [tok('  mode: '), typ('TravelMode')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'StorageAdapter' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' StorageAdapter'), tok(' {')],
        [tok('  '), fn('get'), tok('(key: '), typ('string'), tok('): '), typ('Promise'), tok('<'), typ('string'), tok(' | '), kw('null'), tok('>')],
        [tok('  '), fn('set'), tok('(key: '), typ('string'), tok(', value: '), typ('string'), tok('): '), typ('Promise'), tok('<'), typ('void'), tok('>')],
        [tok('  '), fn('delete'), tok('(key: '), typ('string'), tok('): '), typ('Promise'), tok('<'), typ('void'), tok('>')],
        [tok('  '), fn('clear'), tok('(): '), typ('Promise'), tok('<'), typ('void'), tok('>')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'NaviosConfig' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' NaviosConfig'), tok(' {')],
        [tok('  valhallaUrl?: '), typ('string | string[]')],
        [tok('  nominatimUrl?: '), typ('string | string[]')],
        [tok('  photonUrl?: '), typ('string | string[]')],
        [tok('  retry?: {')],
        [tok('    maxRetries?: '), typ('number')],
        [tok('    baseDelay?: '), typ('number')],
        [tok('    maxDelay?: '), typ('number')],
        [tok('  }')],
        [tok('  cache?: {')],
        [tok('    enabled?: '), typ('boolean')],
        [tok('    maxSize?: '), typ('number')],
        [tok('    ttl?: '), typ('number')],
        [tok('  }')],
        [tok('  offline?: {')],
        [tok('    enabled?: '), typ('boolean')],
        [tok('    storage?: '), typ('StorageAdapter')],
        [tok('    storageTtl?: '), typ('number')],
        [tok('    staleWhileOffline?: '), typ('boolean')],
        [tok('    queueRequests?: '), typ('boolean')],
        [tok('  }')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'MapConfig' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' MapConfig'), tok(' {')],
        [tok('  container: '), typ('string | HTMLElement')],
        [tok('  center?: '), typ('LatLng')],
        [tok('  zoom?: '), typ('number')],
        [tok('  style?: '), typ('string')],
        [tok('  pitch?: '), typ('number')],
        [tok('  bearing?: '), typ('number')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'MarkerOptions' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' MarkerOptions'), tok(' {')],
        [tok('  lat: '), typ('number')],
        [tok('  lng: '), typ('number')],
        [tok('  color?: '), typ('string')],
        [tok('  label?: '), typ('string')],
        [tok('  draggable?: '), typ('boolean')],
        [tok('  element?: '), typ('HTMLElement')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'RouteDisplayOptions' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' RouteDisplayOptions'), tok(' {')],
        [tok('  color?: '), typ('string')],
        [tok('  width?: '), typ('number')],
        [tok('  opacity?: '), typ('number')],
        [tok('  outlineColor?: '), typ('string')],
        [tok('  outlineWidth?: '), typ('number')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'NaviosMap' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' NaviosMap'), tok(' {')],
        [tok('  '), fn('addMarker'), tok('(options: '), typ('MarkerOptions'), tok('): '), typ('NaviosMarker')],
        [tok('  '), fn('drawRoute'), tok('(polyline: '), typ('LatLng[]'), tok(', options?: '), typ('RouteDisplayOptions'), tok('): '), typ('void')],
        [tok('  '), fn('fitRoute'), tok('(polyline: '), typ('LatLng[]'), tok(', padding?: '), typ('number'), tok('): '), typ('void')],
        [tok('  '), fn('clearRoute'), tok('(): '), typ('void')],
        [tok('  '), fn('clearMarkers'), tok('(): '), typ('void')],
        [tok('  '), fn('setCenter'), tok('(latlng: '), typ('LatLng'), tok('): '), typ('void')],
        [tok('  '), fn('setZoom'), tok('(zoom: '), typ('number'), tok('): '), typ('void')],
        [tok('  '), fn('flyTo'), tok('(latlng: '), typ('LatLng'), tok(', zoom?: '), typ('number'), tok('): '), typ('void')],
        [tok('  '), fn('getCenter'), tok('(): '), typ('LatLng')],
        [tok('  '), fn('getZoom'), tok('(): '), typ('number')],
        [tok('  '), fn('resize'), tok('(): '), typ('void')],
        [tok('  '), fn('remove'), tok('(): '), typ('void')],
        [tok('  '), fn('getMapInstance'), tok('(): '), typ('maplibregl.Map')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'NaviosMarker' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' NaviosMarker'), tok(' {')],
        [tok('  '), fn('setPosition'), tok('(latlng: '), typ('LatLng'), tok('): '), typ('void')],
        [tok('  '), fn('remove'), tok('(): '), typ('void')],
        [tok('  '), fn('getPosition'), tok('(): '), typ('LatLng')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'NaviosError' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('class'), typ(' NaviosError'), kw(' extends'), typ(' Error'), tok(' {')],
        [tok('  '), kw('readonly'), tok(' code: '), typ('NaviosErrorCode')],
        [tok('  '), kw('readonly'), tok(' status?: '), typ('number')],
        [tok('  '), kw('readonly'), tok(' service: '), typ('ServiceName')],
        [tok('  '), kw('readonly'), tok(' retryable: '), typ('boolean')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'NaviosErrorCode' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('enum'), typ(' NaviosErrorCode'), tok(' {')],
        [tok('  NETWORK_ERROR, RATE_LIMITED, SERVICE_ERROR,')],
        [tok('  NOT_FOUND, INVALID_INPUT, PARSE_ERROR, OFFLINE')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'QueuedRequest' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' QueuedRequest'), tok(' {')],
        [tok('  id: '), typ('string')],
        [tok('  method: '), str("'geocode'"), op(' |'), str(" 'reverseGeocode'"), op(' |'), str(" 'autocomplete'"), op(' |'), str(" 'route'")],
        [tok('  params: '), typ('Record'), tok('<'), typ('string'), tok(', '), typ('unknown'), tok('>')],
        [tok('  timestamp: '), typ('number')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'Bounds' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' Bounds'), tok(' {')],
        [tok('  north: '), typ('number')],
        [tok('  south: '), typ('number')],
        [tok('  east: '), typ('number')],
        [tok('  west: '), typ('number')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'PrecacheOptions' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' PrecacheOptions'), tok(' {')],
        [tok('  bounds: '), typ('Bounds')],
        [tok('  tileUrl: '), typ('string')],
        [tok('  minZoom?: '), typ('number')],
        [tok('  maxZoom?: '), typ('number')],
        [tok('  concurrency?: '), typ('number')],
        [tok('  onProgress?: (done: '), typ('number'), tok(', total: '), typ('number'), tok(') '), op('=>'), typ(' void')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'PrecacheResult' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' PrecacheResult'), tok(' {')],
        [tok('  total: '), typ('number')],
        [tok('  cached: '), typ('number')],
        [tok('  skipped: '), typ('number')],
        [tok('  failed: '), typ('number')],
        [tok('}')],
      ]},

      { type: 'divider' },
      { type: 'heading', text: 'ReplayResult' },
      { type: 'code', lang: 'typescript', filename: 'types.ts', lines: [
        [kw('interface'), typ(' ReplayResult'), tok(' {')],
        [tok('  request: '), typ('QueuedRequest')],
        [tok('  result: '), typ('unknown')],
        [tok('  error: '), typ('unknown')],
        [tok('}')],
      ]},
    ],
  },
]

// ─── Sub-components ───

function CodeBlock({ lines, filename }: { lines: CodeLine[]; filename: string }) {
  const [copied, setCopied] = useState(false)
  const text = lines.map(l => l === null ? '' : l.map(t => t.text).join('')).join('\n')

  const copy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }, [text])

  return (
    <div className="rounded-xl overflow-hidden border border-border shadow-card my-5 group/code">
      <div className="flex items-center gap-2 px-4 py-2.5 bg-surface-2 border-b border-border">
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]/80" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#febc2e]/80" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#28c840]/80" />
        </div>
        <span className="text-[11px] text-dim font-mono ml-2">{filename}</span>
        <button
          onClick={copy}
          className="ml-auto p-1 rounded hover:bg-white/10 transition-colors cursor-pointer opacity-0 group-hover/code:opacity-100"
          aria-label="Copy code"
        >
          {copied ? (
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2} className="w-3.5 h-3.5 text-accent">
              <path d="M3 8.5l3.5 3.5 6.5-8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5 text-dim hover:text-muted-2 transition-colors">
              <rect x={5} y={5} width={8} height={8} rx={1.5} />
              <path d="M3 11V3.5A1.5 1.5 0 014.5 2H11" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </div>
      <div className="bg-surface p-5 overflow-x-auto">
        <pre className="text-[13px] leading-[1.75] font-mono">
          {lines.map((line, i) => (
            <div key={i} className="flex">
              <span className="select-none text-dim/30 w-6 text-right mr-4 text-[12px] flex-shrink-0">
                {i + 1}
              </span>
              {line === null ? (
                <span>&nbsp;</span>
              ) : (
                <span>
                  {line.map((t, j) => (
                    <span key={j} className={CLS_MAP[t.cls]}>{t.text}</span>
                  ))}
                </span>
              )}
            </div>
          ))}
        </pre>
      </div>
    </div>
  )
}

function ParamsTable({ items }: { items: { name: string; type: string; desc: string; optional?: boolean }[] }) {
  return (
    <div className="my-5 rounded-xl border border-border overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-surface-2 text-left">
            <th className="px-4 py-2.5 font-medium text-muted-2 text-xs uppercase tracking-wider">Parameter</th>
            <th className="px-4 py-2.5 font-medium text-muted-2 text-xs uppercase tracking-wider">Type</th>
            <th className="px-4 py-2.5 font-medium text-muted-2 text-xs uppercase tracking-wider hidden sm:table-cell">Description</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.name} className="border-t border-border hover:bg-surface/50 transition-colors">
              <td className="px-4 py-2.5">
                <code className="text-[13px] font-mono text-accent">{item.name}</code>
                {item.optional && <span className="text-[10px] text-dim ml-1.5 font-mono">optional</span>}
              </td>
              <td className="px-4 py-2.5">
                <code className="text-[12px] font-mono text-[#e5c07b]">{item.type}</code>
              </td>
              <td className="px-4 py-2.5 text-muted text-[13px] hidden sm:table-cell">{item.desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ReturnsBlock({ type_, desc }: { type_: string; desc: string }) {
  return (
    <div className="my-4 flex items-start gap-3 px-4 py-3 rounded-lg bg-surface border border-border">
      <span className="text-xs font-mono text-accent/70 mt-0.5 flex-shrink-0">Returns</span>
      <div>
        <code className="text-[13px] font-mono text-[#e5c07b]">{type_}</code>
        <span className="text-muted text-sm ml-2">\u2014 {desc}</span>
      </div>
    </div>
  )
}

function Callout({ variant, text }: { variant: 'info' | 'tip' | 'warn'; text: string }) {
  const styles = {
    info: { border: 'border-blue-500/20', bg: 'bg-blue-500/5', icon: 'text-blue-400', label: 'Info' },
    tip: { border: 'border-accent/20', bg: 'bg-accent/5', icon: 'text-accent', label: 'Tip' },
    warn: { border: 'border-amber-500/20', bg: 'bg-amber-500/5', icon: 'text-amber-400', label: 'Warning' },
  }
  const s = styles[variant]

  return (
    <div className={`my-5 rounded-xl border ${s.border} ${s.bg} px-5 py-4 flex gap-3`}>
      <span className={`text-xs font-mono font-semibold ${s.icon} mt-0.5 flex-shrink-0`}>{s.label}</span>
      <p className="text-[13px] text-muted-2 leading-relaxed">{text}</p>
    </div>
  )
}

// ─── Sidebar icons ───

function SectionIcon({ id }: { id: string }) {
  const cls = "w-3.5 h-3.5 flex-shrink-0"
  switch (id) {
    case 'getting-started':
      return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className={cls}><path d="M2 4l6-2 6 2v8l-6 2-6-2V4z" strokeLinejoin="round" /><path d="M8 2v12" /><path d="M2 4l6 2 6-2" /></svg>
    case 'core-api':
      return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className={cls}><rect x="3" y="2" width="10" height="12" rx="1.5" /><path d="M6 5h4M6 8h4M6 11h2" strokeLinecap="round" /></svg>
    case 'map-api':
      return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className={cls}><circle cx="8" cy="6.5" r="2.5" /><path d="M8 9c0 2.5-4 4-4 6h8c0-2-4-3.5-4-6z" /></svg>
    case 'navigation':
      return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className={cls}><path d="M3 13L8 3l5 10-5-3-5 3z" strokeLinejoin="round" /></svg>
    case 'markers':
      return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className={cls}><path d="M8 1C5.24 1 3 3.24 3 6c0 3.75 5 9 5 9s5-5.25 5-9c0-2.76-2.24-5-5-5z" /><circle cx="8" cy="6" r="1.5" /></svg>
    case 'map-styling':
      return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className={cls}><path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z" rx="0.5" /></svg>
    case 'error-handling':
      return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className={cls}><path d="M8 1l7 13H1L8 1z" strokeLinejoin="round" /><path d="M8 6v3M8 11.5v0" strokeLinecap="round" /></svg>
    case 'resilience':
      return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className={cls}><path d="M2 8a6 6 0 0112 0" /><path d="M14 8a6 6 0 01-12 0" /><path d="M8 5v3l2 1" strokeLinecap="round" /></svg>
    case 'caching':
      return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className={cls}><ellipse cx="8" cy="4" rx="5" ry="2" /><path d="M3 4v4c0 1.1 2.24 2 5 2s5-.9 5-2V4" /><path d="M3 8v4c0 1.1 2.24 2 5 2s5-.9 5-2V8" /></svg>
    case 'offline-support':
      return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className={cls}><path d="M1 11l3-3 4 4 7-7" strokeLinecap="round" strokeLinejoin="round" /><path d="M12 2v4h4" strokeLinecap="round" strokeLinejoin="round" /></svg>
    case 'types-reference':
      return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className={cls}><path d="M4 3h8M4 6.5h8M4 10h5M4 13h3" strokeLinecap="round" /></svg>
    default:
      return null
  }
}

// ─── Main component ───

export default function Documentation() {
  const [activeSection, setActiveSection] = useState(SECTIONS[0].id)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const sectionRefs = useRef<Map<string, HTMLElement>>(new Map())

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter(e => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id)
        }
      },
      { rootMargin: '-80px 0px -60% 0px', threshold: 0 }
    )

    sectionRefs.current.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  const registerRef = useCallback((id: string, el: HTMLElement | null) => {
    if (el) sectionRefs.current.set(id, el)
  }, [])

  const scrollToSection = useCallback((id: string) => {
    const el = sectionRefs.current.get(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setMobileMenuOpen(false)
    }
  }, [])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setSearchOpen(prev => !prev)
      }
      if (e.key === 'Escape') {
        setSearchOpen(false)
        setSearchQuery('')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const filteredSections = searchQuery.trim()
    ? SECTIONS.filter(s => {
        const q = searchQuery.toLowerCase()
        if (s.title.toLowerCase().includes(q)) return true
        return s.content.some(block => {
          if (block.type === 'prose' && block.text.toLowerCase().includes(q)) return true
          if (block.type === 'heading' && block.text.toLowerCase().includes(q)) return true
          return false
        })
      })
    : SECTIONS

  const renderBlock = (block: SectionBlock, i: number) => {
    switch (block.type) {
      case 'prose':
        return <p key={i} className="text-muted-2 text-[15px] leading-[1.8] my-4">{block.text}</p>
      case 'heading':
        return <h3 key={i} className="text-lg font-semibold mt-8 mb-3 font-display">{block.text}</h3>
      case 'code':
        return <CodeBlock key={i} lines={block.lines} filename={block.filename} />
      case 'params':
        return <ParamsTable key={i} items={block.items} />
      case 'returns':
        return <ReturnsBlock key={i} type_={block.type_} desc={block.desc} />
      case 'divider':
        return <hr key={i} className="my-8 border-border" />
      case 'callout':
        return <Callout key={i} variant={block.variant} text={block.text} />
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* ── Nav ── */}
      <nav className="fixed top-0 inset-x-0 z-50 glass border-b border-border">
        <div className="max-w-[1400px] mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <a href="/" className="flex items-center gap-2.5 group">
              <div className="w-7 h-7 rounded-lg bg-accent/90 flex items-center justify-center transition-transform group-hover:scale-105">
                <BrandMark className="w-7 h-7 text-black" />
              </div>
              <span className="font-display text-[15px] font-semibold tracking-tight">naviOS</span>
            </a>
            <div className="w-px h-4 bg-border-2 hidden sm:block" />
            <span className="hidden sm:block text-[13px] text-muted font-medium">Documentation</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setSearchOpen(true)}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 text-[13px] text-dim hover:text-muted-2 rounded-lg border border-border hover:border-border-2 transition-all cursor-pointer"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5">
                <circle cx="7" cy="7" r="4.5" />
                <path d="M10.5 10.5L14 14" strokeLinecap="round" />
              </svg>
              <span>Search</span>
              <kbd className="text-[10px] text-dim bg-surface-2 px-1.5 py-0.5 rounded border border-border font-mono ml-2">
                \u2318K
              </kbd>
            </button>

            <a href="/" className="hidden sm:block px-3 py-1.5 text-[13px] text-muted-2 hover:text-white rounded-lg hover:bg-white/[0.04] transition-all">
              Home
            </a>
            <a href="/playground" className="hidden sm:block px-3 py-1.5 text-[13px] text-muted-2 hover:text-white rounded-lg hover:bg-white/[0.04] transition-all">
              Playground
            </a>
            <a href="/demo" className="hidden sm:block px-3 py-1.5 text-[13px] text-muted-2 hover:text-white rounded-lg hover:bg-white/[0.04] transition-all">
              Demo
            </a>
            <div className="w-px h-4 bg-border-2 mx-1 hidden sm:block" />
            <a
              href="https://github.com/OpenAI4Africa/navios"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] text-muted-2 hover:text-white rounded-lg hover:bg-white/[0.04] transition-all"
            >
              <svg viewBox="0 0 16 16" fill="currentColor" className="w-4 h-4">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z" />
              </svg>
              GitHub
            </a>
            <ThemeToggle />

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-white/[0.04] transition-colors cursor-pointer ml-1"
              aria-label="Toggle sidebar"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-muted-2">
                {mobileMenuOpen ? (
                  <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
                ) : (
                  <path d="M2 4h12M2 8h12M2 12h12" strokeLinecap="round" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </nav>

      {/* ── Search overlay ── */}
      {searchOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[20vh]">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { setSearchOpen(false); setSearchQuery('') }} />
          <div className="relative w-full max-w-lg mx-4 bg-surface-2 rounded-2xl border border-border shadow-float overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-dim flex-shrink-0">
                <circle cx="7" cy="7" r="4.5" />
                <path d="M10.5 10.5L14 14" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search documentation..."
                className="flex-1 bg-transparent text-[15px] text-white placeholder:text-dim outline-none"
              />
              <kbd className="text-[10px] text-dim bg-surface px-1.5 py-0.5 rounded border border-border font-mono">ESC</kbd>
            </div>
            <div className="max-h-[300px] overflow-y-auto p-2">
              {searchQuery.trim() ? (
                filteredSections.length > 0 ? (
                  filteredSections.map(s => (
                    <button
                      key={s.id}
                      onClick={() => { scrollToSection(s.id); setSearchOpen(false); setSearchQuery('') }}
                      className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/[0.04] transition-colors flex items-center gap-3 cursor-pointer"
                    >
                      <SectionIcon id={s.id} />
                      <span className="text-sm text-muted-2">{s.title}</span>
                    </button>
                  ))
                ) : (
                  <p className="text-sm text-dim px-3 py-4 text-center">No results found</p>
                )
              ) : (
                SECTIONS.map(s => (
                  <button
                    key={s.id}
                    onClick={() => { scrollToSection(s.id); setSearchOpen(false) }}
                    className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/[0.04] transition-colors flex items-center gap-3 cursor-pointer"
                  >
                    <SectionIcon id={s.id} />
                    <span className="text-sm text-muted-2">{s.title}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Main layout ── */}
      <div className="flex-1 flex pt-14">
        {/* Sidebar */}
        <aside className="hidden lg:block w-64 flex-shrink-0">
          <div className="fixed top-14 w-64 h-[calc(100vh-3.5rem)] overflow-y-auto border-r border-border py-6 px-4">
            <div className="space-y-0.5">
              {SECTIONS.map(s => (
                <button
                  key={s.id}
                  onClick={() => scrollToSection(s.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-[13px] transition-all flex items-center gap-2.5 cursor-pointer ${
                    activeSection === s.id
                      ? 'bg-accent/10 text-accent font-medium'
                      : 'text-muted hover:text-muted-2 hover:bg-white/[0.02]'
                  }`}
                >
                  <SectionIcon id={s.id} />
                  {s.title}
                </button>
              ))}
            </div>

            <div className="mt-8 pt-6 border-t border-border">
              <p className="text-[11px] text-dim uppercase tracking-widest font-mono px-3 mb-3">Resources</p>
              <div className="space-y-0.5">
                <a href="/playground" className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-muted hover:text-muted-2 hover:bg-white/[0.02] transition-all">
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5"><path d="M5 3l6 5-6 5V3z" strokeLinejoin="round" /></svg>
                  Playground
                </a>
                <a href="https://github.com/OpenAI4Africa/navios" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-muted hover:text-muted-2 hover:bg-white/[0.02] transition-all">
                  <svg viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
                  GitHub
                </a>
                <a href="https://npmjs.com/package/@navios-sdk/web" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] text-muted hover:text-muted-2 hover:bg-white/[0.02] transition-all">
                  <svg viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5"><rect x="1" y="4" width="14" height="8" rx="0.5" /><rect x="6" y="6" width="2" height="4" fill="#09090b" /><rect x="9" y="4" width="2" height="6" fill="#09090b" /></svg>
                  npm
                </a>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-border">
              <p className="text-[11px] text-dim uppercase tracking-widest font-mono px-3 mb-4">Partners</p>
              <div className="flex items-center gap-4 px-3">
                <a href="https://openai4africa.org" target="_blank" rel="noopener noreferrer" className="opacity-60 hover:opacity-100 transition-opacity" title="OpenAI4Africa">
                  <img src="/partners/oai4a-dark.png" alt="OpenAI4Africa" className="h-8 w-auto show-dark" />
                  <img src="/partners/oai4a-light.png" alt="OpenAI4Africa" className="h-8 w-auto show-light" />
                </a>
                <a href="https://sisuai.com" target="_blank" rel="noopener noreferrer" className="opacity-60 hover:opacity-100 transition-opacity" title="SISU AI">
                  <img src="/partners/sisuai-dark.png" alt="SISU AI" className="h-8 w-auto show-dark" />
                  <img src="/partners/sisuai-light.svg" alt="SISU AI" className="h-[34.5px] w-auto show-light" />
                </a>
              </div>
            </div>
          </div>
        </aside>

        {/* Mobile sidebar */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
            <aside className="absolute left-0 top-14 bottom-0 w-72 bg-bg border-r border-border overflow-y-auto py-6 px-4 anim-fade-up">
              <div className="space-y-0.5">
                {SECTIONS.map(s => (
                  <button
                    key={s.id}
                    onClick={() => scrollToSection(s.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg text-[14px] transition-all flex items-center gap-2.5 cursor-pointer ${
                      activeSection === s.id
                        ? 'bg-accent/10 text-accent font-medium'
                        : 'text-muted hover:text-muted-2 hover:bg-white/[0.02]'
                    }`}
                  >
                    <SectionIcon id={s.id} />
                    {s.title}
                  </button>
                ))}
              </div>
              <div className="mt-6 pt-6 border-t border-border">
                <p className="text-[11px] text-dim uppercase tracking-widest font-mono px-3 mb-4">Partners</p>
                <div className="flex items-center gap-4 px-3">
                  <a href="https://openai4africa.org" target="_blank" rel="noopener noreferrer" className="opacity-60 hover:opacity-100 transition-opacity" title="OpenAI4Africa">
                    <img src="/partners/oai4a-dark.png" alt="OpenAI4Africa" className="h-8 w-auto show-dark" />
                    <img src="/partners/oai4a-light.png" alt="OpenAI4Africa" className="h-8 w-auto show-light" />
                  </a>
                  <a href="https://sisuai.com" target="_blank" rel="noopener noreferrer" className="opacity-60 hover:opacity-100 transition-opacity" title="SISU AI">
                    <img src="/partners/sisuai-dark.png" alt="SISU AI" className="h-8 w-auto show-dark" />
                    <img src="/partners/sisuai-light.svg" alt="SISU AI" className="h-[34.5px] w-auto show-light" />
                  </a>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Content */}
        <main ref={contentRef} className="flex-1 min-w-0 max-w-3xl mx-auto px-6 lg:px-10 py-10 lg:py-14">
          {(searchQuery.trim() ? filteredSections : SECTIONS).map((section) => (
            <section
              key={section.id}
              id={section.id}
              ref={(el) => registerRef(section.id, el)}
              className="mb-16 scroll-mt-20"
            >
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mb-2">
                {section.title}
              </h2>
              <div className="h-px bg-gradient-to-r from-accent/40 via-accent/10 to-transparent mb-6 w-32" />
              {section.content.map(renderBlock)}
            </section>
          ))}

          <footer className="mt-16 pt-8 border-t border-border">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded bg-accent/80 flex items-center justify-center">
                  <BrandMark className="w-3 h-3 text-black" />
                </div>
                <span className="font-display font-semibold text-white text-sm">naviOS</span>
                <span className="text-dim mx-1">/</span>
                <span>MIT License</span>
              </div>
              <div className="flex items-center gap-6">
                <a href="https://github.com/OpenAI4Africa/navios" className="hover:text-white transition-colors">GitHub</a>
                <a href="https://www.npmjs.com/package/@navios-sdk/web" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">npm</a>
                <a href="https://openstreetmap.org" className="hover:text-white transition-colors">OpenStreetMap</a>
              </div>
            </div>
          </footer>
        </main>

        {/* Right gutter */}
        <aside className="hidden xl:block w-56 flex-shrink-0">
          <div className="fixed top-14 w-56 h-[calc(100vh-3.5rem)] overflow-y-auto py-8 px-4">
            <p className="text-[11px] text-dim uppercase tracking-widest font-mono mb-4">On this page</p>
            <div className="space-y-1">
              {SECTIONS.find(s => s.id === activeSection)?.content
                .filter((b): b is Extract<SectionBlock, { type: 'heading' }> => b.type === 'heading')
                .map((h, i) => (
                  <p key={i} className="text-[12px] text-muted hover:text-muted-2 transition-colors leading-relaxed cursor-default">
                    {h.text}
                  </p>
                ))
              }
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
