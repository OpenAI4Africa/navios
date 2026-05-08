# naviOS

Open source maps SDK for modern applications.  
Build geocoding, routing, search, and interactive maps with no API keys and no vendor lock-in.

![naviOS main preview](./docs/main-preview.png)

[![npm core](https://img.shields.io/npm/v/@navios-sdk/core?label=%40navios-sdk%2Fcore)](https://www.npmjs.com/package/@navios-sdk/core)
[![npm web](https://img.shields.io/npm/v/@navios-sdk/web?label=%40navios-sdk%2Fweb)](https://www.npmjs.com/package/@navios-sdk/web)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Docs](https://img.shields.io/badge/docs-openai4africa.org-0b57d0)](https://openai4africa.org)

## Why naviOS

Most mapping stacks force tradeoffs: high cost, restrictive terms, or closed ecosystems.  
naviOS is designed for teams that need production-grade mapping with open infrastructure.

- Open by default: built on OpenStreetMap ecosystem components
- No API keys: run against public or self-hosted providers
- No lock-in: portable architecture and transparent SDK behavior
- Type-safe: first-class TypeScript support
- Resilient: retries, fallback URLs, caching, and offline queue support

## Packages

### `@navios-sdk/core`

Headless SDK for server-side and client-side geocoding, autocomplete, and routing.

```bash
npm install @navios-sdk/core
```

### `@navios-sdk/web`

Browser SDK built on MapLibre GL with map rendering, markers, route drawing, and offline tooling.

```bash
npm install @navios-sdk/web maplibre-gl
```

## Quick Start

```ts
import { Navios } from '@navios-sdk/web'

const nav = new Navios()

const map = await nav.map({
  container: 'map',
  center: { lat: 48.8566, lng: 2.3522 },
  zoom: 12,
})

const origin = await nav.geocode({ address: 'Eiffel Tower, Paris' })
const destination = await nav.geocode({ address: 'Louvre Museum, Paris' })

const route = await nav.route({ origin, destination, mode: 'walk' })

map.addMarker({ ...origin, label: 'Start' })
map.addMarker({ ...destination, label: 'End' })
map.drawRoute(route.polyline)
map.fitRoute(route.polyline)
```

## Documentation

- Product docs: [https://openai4africa.org](https://openai4africa.org)
- npm core: [https://www.npmjs.com/package/@navios-sdk/core](https://www.npmjs.com/package/@navios-sdk/core)
- npm web: [https://www.npmjs.com/package/@navios-sdk/web](https://www.npmjs.com/package/@navios-sdk/web)

## Development

### Requirements

- Node.js 18+
- pnpm 9+

### Setup

```bash
pnpm install
pnpm dev
```

### Build

```bash
pnpm build
```

## Contributing

Contributions are welcome. Please open an issue first for substantial changes to align on direction and implementation scope.

## License

MIT — see [LICENSE](LICENSE).
