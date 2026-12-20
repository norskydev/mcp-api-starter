// A thin client for the REST API this server wraps. Keep all HTTP details here so tools stay small.
// Configure with API_BASE_URL and (optionally) API_KEY. The demo defaults to JSONPlaceholder.

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const BASE = (process.env.API_BASE_URL || "https://jsonplaceholder.typicode.com").replace(/\/$/, "");
const TIMEOUT_MS = Number(process.env.API_TIMEOUT_MS || 10_000);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Calls the API with a timeout and a couple of retries on 429 and 5xx (honouring Retry-After).
// `token` is the end user's own credential when you run the HTTP transport, so every call
// runs with that user's permissions, never with one shared admin key.
export async function api<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const key = token || process.env.API_KEY;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(BASE + path, {
      ...init,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "content-type": "application/json",
        ...(key ? { authorization: `Bearer ${key}` } : {}),
        ...init.headers,
      },
    });
    if (res.ok) return (await res.json()) as T;
    const retryable = res.status === 429 || res.status >= 500;
    if (retryable && attempt < 2) {
      const after = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(after) && after > 0 ? after * 1000 : 500 * 2 ** attempt);
      continue;
    }
    throw new ApiError(res.status, await res.text().catch(() => res.statusText));
  }
}
