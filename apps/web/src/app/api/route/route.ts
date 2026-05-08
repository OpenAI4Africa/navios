import { NextResponse } from 'next/server'

type Costing = 'auto' | 'pedestrian' | 'bicycle'

interface RouteLocation {
  lat: number
  lon: number
  type: 'break'
}

interface RouteRequestBody {
  locations?: RouteLocation[]
  costing?: Costing
  directions_options?: {
    units?: 'km' | 'miles'
  }
  alternates?: number
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export async function POST(request: Request) {
  try {
    const raw = await request.text()
    if (raw.length > 4096) {
      return NextResponse.json({ error: 'Request body too large.' }, { status: 413 })
    }

    let body: RouteRequestBody
    try {
      body = JSON.parse(raw) as RouteRequestBody
    } catch {
      return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 })
    }

    const locations = body.locations ?? []
    const costing = body.costing ?? 'auto'
    const units = body.directions_options?.units ?? 'km'
    const alternates = typeof body.alternates === 'number' ? Math.min(Math.max(Math.round(body.alternates), 0), 3) : 0

    if (!['km', 'miles'].includes(units)) {
      return NextResponse.json({ error: 'Invalid units.' }, { status: 400 })
    }

    if (!['auto', 'pedestrian', 'bicycle'].includes(costing)) {
      return NextResponse.json({ error: 'Invalid costing profile.' }, { status: 400 })
    }

    if (locations.length !== 2) {
      return NextResponse.json({ error: 'Exactly two route locations are required.' }, { status: 400 })
    }

    for (const location of locations) {
      if (!isFiniteNumber(location.lat) || !isFiniteNumber(location.lon)) {
        return NextResponse.json({ error: 'Origin and destination coordinates must be valid numbers.' }, { status: 400 })
      }
    }

    const upstream = await fetch('https://valhalla1.openstreetmap.de/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        locations,
        costing,
        directions_options: { units },
        ...(alternates > 0 && { alternates }),
      }),
    })

    const text = await upstream.text()

    if (!upstream.ok) {
      const safeMessages: Record<number, string> = {
        400: 'Invalid routing request.',
        404: 'No route found between the given locations.',
        429: 'Too many requests. Please try again later.',
        500: 'Routing service encountered an error.',
        503: 'Routing service is temporarily unavailable.',
      }
      return NextResponse.json(
        { error: safeMessages[upstream.status] ?? `Routing failed (${upstream.status}).` },
        { status: upstream.status >= 500 ? 502 : upstream.status },
      )
    }

    return new NextResponse(text, {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch {
    return NextResponse.json({ error: 'Unable to calculate route right now.' }, { status: 500 })
  }
}
