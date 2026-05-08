import type { AutocompleteResult } from './types'
import { NaviosError, NaviosErrorCode, errorFromResponse, networkError } from './errors'

export async function autocomplete(
  query: string,
  options: { limit?: number; photonUrl: string },
): Promise<AutocompleteResult[]> {
  if (!query.trim()) return []

  const params = new URLSearchParams({
    q: query,
    limit: (options.limit ?? 5).toString(),
  })

  let res: Response
  try {
    res = await fetch(`${options.photonUrl}/api?${params}`)
  } catch (err) {
    throw networkError('photon', err)
  }

  if (!res.ok) throw errorFromResponse(res, 'photon')

  let data: any
  try {
    data = await res.json()
  } catch (err) {
    throw new NaviosError({
      message: 'Failed to parse Photon response',
      code: NaviosErrorCode.PARSE_ERROR,
      service: 'photon',
      cause: err,
    })
  }

  return data.features.map((f: any) => {
    const p = f.properties
    const parts = [p.name, p.street, p.city, p.state, p.country].filter(Boolean)
    return {
      lat: f.geometry.coordinates[1],
      lng: f.geometry.coordinates[0],
      displayName: parts.join(', ') || 'Unknown location',
      type: p.osm_value,
      city: p.city,
      country: p.country,
    }
  })
}
