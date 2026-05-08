export enum NaviosErrorCode {
  NETWORK_ERROR = 'NETWORK_ERROR',
  RATE_LIMITED = 'RATE_LIMITED',
  SERVICE_ERROR = 'SERVICE_ERROR',
  NOT_FOUND = 'NOT_FOUND',
  INVALID_INPUT = 'INVALID_INPUT',
  PARSE_ERROR = 'PARSE_ERROR',
  OFFLINE = 'OFFLINE',
}

export type ServiceName = 'valhalla' | 'nominatim' | 'photon'

const RETRYABLE = new Set<NaviosErrorCode>([
  NaviosErrorCode.NETWORK_ERROR,
  NaviosErrorCode.RATE_LIMITED,
  NaviosErrorCode.SERVICE_ERROR,
])

export class NaviosError extends Error {
  readonly code: NaviosErrorCode
  readonly status?: number
  readonly service: ServiceName
  readonly retryable: boolean

  constructor(opts: {
    message: string
    code: NaviosErrorCode
    status?: number
    service: ServiceName
    cause?: unknown
  }) {
    super(opts.message, { cause: opts.cause })
    this.name = 'NaviosError'
    this.code = opts.code
    this.status = opts.status
    this.service = opts.service
    this.retryable = RETRYABLE.has(opts.code)
  }
}

export function errorFromResponse(
  res: Response,
  service: ServiceName,
  body?: string,
): NaviosError {
  const status = res.status
  let code: NaviosErrorCode

  if (status === 429) code = NaviosErrorCode.RATE_LIMITED
  else if (status >= 500) code = NaviosErrorCode.SERVICE_ERROR
  else if (status === 404) code = NaviosErrorCode.NOT_FOUND
  else code = NaviosErrorCode.INVALID_INPUT

  const detail = body ? `: ${body.slice(0, 200)}` : ''
  return new NaviosError({
    message: `${service} request failed (${status})${detail}`,
    code,
    status,
    service,
  })
}

export function networkError(
  service: ServiceName,
  cause: unknown,
): NaviosError {
  return new NaviosError({
    message: `${service} request failed: network error`,
    code: NaviosErrorCode.NETWORK_ERROR,
    service,
    cause,
  })
}
