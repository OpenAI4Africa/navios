import { NaviosError } from '../errors'

export interface RetryConfig {
  maxRetries: number
  baseDelay: number
  maxDelay: number
}

export const DEFAULT_RETRY: RetryConfig = {
  maxRetries: 3,
  baseDelay: 300,
  maxDelay: 5000,
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  config: RetryConfig = DEFAULT_RETRY,
): Promise<T> {
  let lastError: unknown

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      return await fn()
    } catch (err) {
      lastError = err

      if (err instanceof NaviosError && !err.retryable) throw err
      if (attempt === config.maxRetries) throw err

      const backoff = Math.min(
        config.baseDelay * 2 ** attempt + Math.random() * 100,
        config.maxDelay,
      )
      await delay(backoff)
    }
  }

  throw lastError
}
