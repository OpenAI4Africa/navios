import { describe, it, expect, vi } from 'vitest'
import { withRetry } from '../utils/retry'
import { NaviosError, NaviosErrorCode } from '../errors'

const fast = { maxRetries: 3, baseDelay: 10, maxDelay: 50 }

describe('withRetry', () => {
  it('returns on first success', async () => {
    const fn = vi.fn().mockResolvedValue('ok')
    const result = await withRetry(fn, fast)
    expect(result).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries on retryable error then succeeds', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(
        new NaviosError({
          message: 'down',
          code: NaviosErrorCode.SERVICE_ERROR,
          service: 'valhalla',
        }),
      )
      .mockResolvedValue('recovered')

    const result = await withRetry(fn, fast)
    expect(result).toBe('recovered')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('does not retry non-retryable errors', async () => {
    const fn = vi.fn().mockRejectedValue(
      new NaviosError({
        message: 'not found',
        code: NaviosErrorCode.NOT_FOUND,
        service: 'nominatim',
      }),
    )

    await expect(withRetry(fn, fast)).rejects.toThrow('not found')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('throws after exhausting all retries', async () => {
    const fn = vi.fn().mockRejectedValue(
      new NaviosError({
        message: 'persistent failure',
        code: NaviosErrorCode.SERVICE_ERROR,
        service: 'valhalla',
      }),
    )

    await expect(withRetry(fn, fast)).rejects.toThrow('persistent failure')
    expect(fn).toHaveBeenCalledTimes(4) // 1 initial + 3 retries
  })

  it('retries generic errors (non-NaviosError)', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('random'))
      .mockResolvedValue('ok')

    const result = await withRetry(fn, fast)
    expect(result).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('does not retry on INVALID_INPUT', async () => {
    const fn = vi.fn().mockRejectedValue(
      new NaviosError({
        message: 'bad request',
        code: NaviosErrorCode.INVALID_INPUT,
        service: 'valhalla',
      }),
    )

    await expect(withRetry(fn, fast)).rejects.toThrow('bad request')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries on RATE_LIMITED', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(
        new NaviosError({
          message: 'rate limited',
          code: NaviosErrorCode.RATE_LIMITED,
          service: 'nominatim',
          status: 429,
        }),
      )
      .mockResolvedValue('ok')

    const result = await withRetry(fn, fast)
    expect(result).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(2)
  })
})
