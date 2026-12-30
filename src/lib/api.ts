export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  owner?: string,
  revision?: string,
): Promise<T> {
  const response = await fetch('/api/' + path, {
    method,
    credentials: 'same-origin',
    signal: AbortSignal.timeout(15000),
    headers: {
      'X-Planet': '1',
      'Content-Type': 'application/json',
      ...(owner ? { 'X-Account': owner } : {}),
      ...(revision ? { 'If-Match': revision } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error('Planner API unavailable. Please try again.');
  const data = await response.json();
  if (!response.ok) throw new ApiError(response.status, data.error);
  return data;
}
