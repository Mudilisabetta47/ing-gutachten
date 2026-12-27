/** Browser helper for the JSON API. Throws `ApiClientError` with the server's error code. */
export class ApiClientError extends Error {
  constructor(
    public code: string,
    public status: number,
    public details?: unknown,
  ) {
    super(code);
  }
}

export async function api<T = unknown>(url: string, init?: Omit<RequestInit, 'body'> & { body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      method: init?.method ?? (init?.body !== undefined ? 'POST' : 'GET'),
      headers: { ...(init?.body !== undefined && !(init.body instanceof FormData) ? { 'content-type': 'application/json' } : {}), ...init?.headers },
      body: init?.body instanceof FormData ? init.body : init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiClientError('network', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiClientError((data as { error?: string }).error ?? 'server_error', res.status, (data as { details?: unknown }).details);
  return data as T;
}
