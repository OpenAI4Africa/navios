import type { RouteOptions, RouteResult, RouteStep, TravelMode } from './types'
import { decodePolyline } from './utils/polyline'
import { formatDuration, formatDistance } from './utils/format'
import { NaviosError, NaviosErrorCode, errorFromResponse, networkError } from './errors'

const COSTING: Record<TravelMode, string> = {
  drive: 'auto',
  walk: 'pedestrian',
  bicycle: 'bicycle',
}

export async function getRoute(
  options: RouteOptions,
  valhallaUrl: string,
): Promise<RouteResult> {
  const { origin, destination, mode = 'drive' } = options

  const body = {
    locations: [
      { lat: origin.lat, lon: origin.lng, type: 'break' },
      { lat: destination.lat, lon: destination.lng, type: 'break' },
    ],
    costing: COSTING[mode],
    directions_options: { units: 'km' },
  }

  let res: Response
  try {
    res = await fetch(`${valhallaUrl}/route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch (err) {
    throw networkError('valhalla', err)
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw errorFromResponse(res, 'valhalla', text)
  }

  let data: any
  try {
    data = await res.json()
  } catch (err) {
    throw new NaviosError({
      message: 'Failed to parse Valhalla response',
      code: NaviosErrorCode.PARSE_ERROR,
      service: 'valhalla',
      cause: err,
    })
  }

  const leg = data.trip.legs[0]
  const summary = data.trip.summary

  const polyline = decodePolyline(leg.shape)
  const durationSeconds = Math.round(summary.time)
  const distanceMeters = Math.round(summary.length * 1000)

  const steps: RouteStep[] = leg.maneuvers.map((m: any) => ({
    instruction: m.instruction,
    distance: Math.round(m.length * 1000),
    distanceText: formatDistance(Math.round(m.length * 1000)),
    duration: Math.round(m.time),
    durationText: formatDuration(Math.round(m.time)),
  }))

  return {
    durationSeconds,
    durationText: formatDuration(durationSeconds),
    distanceMeters,
    distanceText: formatDistance(distanceMeters),
    polyline,
    steps,
    mode,
  }
}
