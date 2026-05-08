import { describe, it, expect } from 'vitest'
import { NaviosError, NaviosErrorCode, errorFromResponse, networkError } from '../errors'

describe('NaviosError', () => {
  it('marks NETWORK_ERROR as retryable', () => {
    const err = new NaviosError({
      message: 'fail',
      code: NaviosErrorCode.NETWORK_ERROR,
      service: 'valhalla',
    })
    expect(err.retryable).toBe(true)
    expect(err.name).toBe('NaviosError')
    expect(err.code).toBe(NaviosErrorCode.NETWORK_ERROR)
  })

  it('marks RATE_LIMITED as retryable', () => {
    const err = new NaviosError({
      message: 'fail',
      code: NaviosErrorCode.RATE_LIMITED,
      service: 'nominatim',
    })
    expect(err.retryable).toBe(true)
  })

  it('marks SERVICE_ERROR as retryable', () => {
    const err = new NaviosError({
      message: 'fail',
      code: NaviosErrorCode.SERVICE_ERROR,
      service: 'valhalla',
    })
    expect(err.retryable).toBe(true)
  })

  it('marks NOT_FOUND as non-retryable', () => {
    const err = new NaviosError({
      message: 'fail',
      code: NaviosErrorCode.NOT_FOUND,
      service: 'nominatim',
    })
    expect(err.retryable).toBe(false)
  })

  it('marks INVALID_INPUT as non-retryable', () => {
    const err = new NaviosError({
      message: 'fail',
      code: NaviosErrorCode.INVALID_INPUT,
      service: 'valhalla',
    })
    expect(err.retryable).toBe(false)
  })

  it('marks PARSE_ERROR as non-retryable', () => {
    const err = new NaviosError({
      message: 'fail',
      code: NaviosErrorCode.PARSE_ERROR,
      service: 'photon',
    })
    expect(err.retryable).toBe(false)
  })

  it('preserves cause', () => {
    const cause = new TypeError('fetch failed')
    const err = new NaviosError({
      message: 'fail',
      code: NaviosErrorCode.NETWORK_ERROR,
      service: 'valhalla',
      cause,
    })
    expect(err.cause).toBe(cause)
  })
})

describe('errorFromResponse', () => {
  it('returns RATE_LIMITED for 429', () => {
    const res = new Response('', { status: 429 })
    const err = errorFromResponse(res, 'nominatim')
    expect(err.code).toBe(NaviosErrorCode.RATE_LIMITED)
    expect(err.status).toBe(429)
    expect(err.retryable).toBe(true)
  })

  it('returns SERVICE_ERROR for 500', () => {
    const err = errorFromResponse(new Response('', { status: 500 }), 'valhalla')
    expect(err.code).toBe(NaviosErrorCode.SERVICE_ERROR)
  })

  it('returns SERVICE_ERROR for 502', () => {
    const err = errorFromResponse(new Response('', { status: 502 }), 'valhalla')
    expect(err.code).toBe(NaviosErrorCode.SERVICE_ERROR)
  })

  it('returns NOT_FOUND for 404', () => {
    const err = errorFromResponse(new Response('', { status: 404 }), 'photon')
    expect(err.code).toBe(NaviosErrorCode.NOT_FOUND)
    expect(err.retryable).toBe(false)
  })

  it('returns INVALID_INPUT for other 4xx', () => {
    const err = errorFromResponse(new Response('', { status: 400 }), 'valhalla')
    expect(err.code).toBe(NaviosErrorCode.INVALID_INPUT)
  })

  it('includes body detail in message', () => {
    const err = errorFromResponse(new Response('', { status: 500 }), 'valhalla', 'server broke')
    expect(err.message).toContain('server broke')
  })
})

describe('networkError', () => {
  it('creates a retryable NETWORK_ERROR', () => {
    const cause = new TypeError('fetch failed')
    const err = networkError('valhalla', cause)
    expect(err.code).toBe(NaviosErrorCode.NETWORK_ERROR)
    expect(err.retryable).toBe(true)
    expect(err.service).toBe('valhalla')
    expect(err.cause).toBe(cause)
  })
})
