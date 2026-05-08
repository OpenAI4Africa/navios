import type { GeocodeResult } from './types'
import { NaviosError, NaviosErrorCode, errorFromResponse, networkError } from './errors'

const UA = 'navios-sdk/1.0'

export async function geocode(
  address: string,
  nominatimUrl: string,
): Promise<GeocodeResult> {
  const params = new URLSearchParams({ q: address, format: 'json', limit: '1' })

  let res: Response
  try {
    res = await fetch(`${nominatimUrl}/search?${params}`, {
      headers: { 'User-Agent': UA },
    })
  } catch (err) {
    throw networkError('nominatim', err)
  }

  if (!res.ok) throw errorFromResponse(res, 'nominatim')

  let data: any
  try {
    data = await res.json()
  } catch (err) {
    throw new NaviosError({
      message: 'Failed to parse Nominatim response',
      code: NaviosErrorCode.PARSE_ERROR,
      service: 'nominatim',
      cause: err,
    })
  }

  if (!data.length) {
    throw new NaviosError({
      message: `No results for "${address}"`,
      code: NaviosErrorCode.NOT_FOUND,
      service: 'nominatim',
    })
  }

  return {
    lat: parseFloat(data[0].lat),
    lng: parseFloat(data[0].lon),
    displayName: data[0].display_name,
  }
}

export async function reverseGeocode(
  lat: number,
  lng: number,
  nominatimUrl: string,
): Promise<GeocodeResult> {
  const params = new URLSearchParams({
    lat: lat.toString(),
    lon: lng.toString(),
    format: 'json',
  })

  let res: Response
  try {
    res = await fetch(`${nominatimUrl}/reverse?${params}`, {
      headers: { 'User-Agent': UA },
    })
  } catch (err) {
    throw networkError('nominatim', err)
  }

  if (!res.ok) throw errorFromResponse(res, 'nominatim')

  let data: any
  try {
    data = await res.json()
  } catch (err) {
    throw new NaviosError({
      message: 'Failed to parse Nominatim reverse response',
      code: NaviosErrorCode.PARSE_ERROR,
      service: 'nominatim',
      cause: err,
    })
  }

  return {
    lat: parseFloat(data.lat),
    lng: parseFloat(data.lon),
    displayName: data.display_name,
  }
}
