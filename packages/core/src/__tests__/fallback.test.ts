import { describe, it, expect } from 'vitest'
import { withFallback, normalizeUrls } from '../utils/fallback'
import { NaviosError, NaviosErrorCode } from '../errors'

describe('normalizeUrls', () => {
  it('wraps a string in an array', () => {
    expect(normalizeUrls('https://a.com', 'https://default.com')).toEqual([
      'https://a.com',
    ])
  })

  it('returns an array unchanged', () => {
    expect(
      normalizeUrls(['https://a.com', 'https://b.com'], 'https://default.com'),
    ).toEqual(['https://a.com', 'https://b.com'])
  })

  it('uses default when undefined', () => {
    expect(normalizeUrls(undefined, 'https://default.com')).toEqual([
      'https://default.com',
    ])
  })
})

describe('withFallback', () => {
  it('returns result from first URL on success', async () => {
    const result = await withFallback(
      ['https://a.com', 'https://b.com'],
      async (url) => `from:${url}`,
    )
    expect(result).toBe('from:https://a.com')
  })

  it('falls to next URL on retryable error', async () => {
    let attempt = 0
    const result = await withFallback(
      ['https://a.com', 'https://b.com'],
      async (url) => {
        attempt++
        if (attempt === 1) {
          throw new NaviosError({
            message: 'down',
            code: NaviosErrorCode.SERVICE_ERROR,
            service: 'valhalla',
          })
        }
        return `from:${url}`
      },
    )
    expect(result).toBe('from:https://b.com')
  })

  it('does not fallback on non-retryable error', async () => {
    const calls: string[] = []
    await expect(
      withFallback(['https://a.com', 'https://b.com'], async (url) => {
        calls.push(url)
        throw new NaviosError({
          message: 'bad input',
          code: NaviosErrorCode.INVALID_INPUT,
          service: 'valhalla',
        })
      }),
    ).rejects.toThrow('bad input')
    expect(calls).toEqual(['https://a.com'])
  })

  it('throws last error when all URLs fail', async () => {
    await expect(
      withFallback(['https://a.com', 'https://b.com'], async (url) => {
        throw new NaviosError({
          message: `fail:${url}`,
          code: NaviosErrorCode.SERVICE_ERROR,
          service: 'valhalla',
        })
      }),
    ).rejects.toThrow('fail:https://b.com')
  })

  it('works with a single URL', async () => {
    const result = await withFallback(['https://only.com'], async (url) => url)
    expect(result).toBe('https://only.com')
  })
})
