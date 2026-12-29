/** The server answered and refused. Any other failure means it could not be reached. */
export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`API ${status}`)
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: options.method ?? 'GET',
    headers: options.body === undefined ? undefined : { 'content-type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    // On the free plan the server sleeps when unused and takes about a minute to wake up.
    signal: AbortSignal.timeout(90_000),
  })
  // A Wi-Fi sign-in page answers 200 with HTML: that is not our server.
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Not the API')
  if (!response.ok) throw new ApiError(response.status)
  return response.json()
}

export const isSignedOut = (error: unknown) => error instanceof ApiError && error.status === 401
