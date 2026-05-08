import { NaviosError } from '../errors'

export function normalizeUrls(
  input: string | string[] | undefined,
  defaultUrl: string,
): string[] {
  if (!input) return [defaultUrl]
  return Array.isArray(input) ? input : [input]
}

export async function withFallback<T>(
  urls: string[],
  fn: (url: string) => Promise<T>,
): Promise<T> {
  let lastError: unknown

  for (const url of urls) {
    try {
      return await fn(url)
    } catch (err) {
      lastError = err
      if (err instanceof NaviosError && !err.retryable) throw err
    }
  }

  throw lastError
}
