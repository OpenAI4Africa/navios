import { NaviosCore } from '@navios-sdk/core'
import type { NaviosConfig } from '@navios-sdk/core'
import type { MapConfig, NaviosMap } from './types'
import { OfflineManager } from './offline/manager'
import { IndexedDBAdapter } from './offline/idb-adapter'

export class Navios extends NaviosCore {
  readonly offline: OfflineManager

  constructor(config?: NaviosConfig) {
    const resolved =
      config?.offline?.enabled && !config.offline.storage
        ? { ...config, offline: { ...config.offline, storage: new IndexedDBAdapter() } }
        : config

    super(resolved)
    this.offline = new OfflineManager(this)
  }

  async map(params: MapConfig): Promise<NaviosMap> {
    const { createMap } = await import('./map')
    return createMap(params)
  }
}

export {
  IndexedDBAdapter,
  OfflineManager,
  precacheRegion,
  estimateTileCount,
} from './offline'

export type {
  PrecacheOptions,
  PrecacheResult,
  Bounds,
  ReplayResult,
} from './offline'

export type {
  NaviosMap,
  NaviosMarker,
  MapConfig,
  MarkerOptions,
  RouteDisplayOptions,
} from './types'

export type {
  LatLng,
  GeocodeResult,
  RouteResult,
  RouteOptions,
  AutocompleteResult,
  NaviosConfig,
  TravelMode,
  RouteStep,
  StorageAdapter,
  QueuedRequest,
} from '@navios-sdk/core'
