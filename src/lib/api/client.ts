/**
 * Brauzer tərəfi API klienti. Bütün sorğular `/api/proxy/*`-a gedir;
 * token orada cookie-dən qoşulur. Backend zərfi:
 *   { success, data, meta, error: { code, message, details } }
 */

export type ApiMeta = {
  requestId?: string;
  timestamp?: string;
  current_page?: number;
  per_page?: number;
  total?: number;
  last_page?: number;
  has_more?: boolean;
  [key: string]: unknown;
};

export type Envelope<T> = {
  success: boolean;
  data: T;
  meta?: ApiMeta;
  error?: { code?: string; message?: string; details?: Record<string, unknown> } | null;
};

export type Paged<T> = { items: T[]; meta: ApiMeta };

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isNetwork() {
    return this.code === 'NETWORK_ERROR' || this.code === 'REQUEST_TIMEOUT';
  }

  /** Sahə xətaları (`VALIDATION_FAILED` → details). */
  fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    const source = (this.details?.errors ?? this.details) as Record<string, unknown>;
    if (!source || typeof source !== 'object') return out;
    for (const [field, value] of Object.entries(source)) {
      if (Array.isArray(value) && typeof value[0] === 'string') out[field] = value[0];
      else if (typeof value === 'string') out[field] = value;
    }
    return out;
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

type RequestOptions = {
  /** BFF yolu: `/api/proxy` (biznes API) və ya `/api/messenger`. */
  prefix?: string;
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
};

const sessionListeners = new Set<() => void>();

/** Server sessiyanı bitirdi (refresh rədd olundu) — tətbiq girişə qayıdır. */
export function onSessionEnded(listener: () => void) {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

function buildUrl(path: string, query?: Query, prefix = '/api/proxy') {
  const clean = path.startsWith('/') ? path.slice(1) : path;
  const url = `${prefix}/${clean}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(buildUrl(path, options.query, options.prefix), {
      method,
      headers,
      body:
        options.body === undefined
          ? undefined
          : isForm
            ? (options.body as FormData)
            : JSON.stringify(options.body),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK_ERROR', 'Network error');
  }

  if (res.headers.get('x-session-ended') === '1') {
    sessionListeners.forEach((listener) => listener());
  }

  const json = (await res.json().catch(() => null)) as Envelope<T> | null;

  if (!res.ok || !json || json.success === false) {
    const code = json?.error?.code || (res.status === 401 ? 'UNAUTHENTICATED' : `HTTP_${res.status}`);
    const message = json?.error?.message || res.statusText || 'Request failed';
    throw new ApiError(res.status, code, message, (json?.error?.details as Record<string, unknown>) ?? {});
  }

  return json;
}

export const api = {
  get: async <T>(path: string, query?: Query, signal?: AbortSignal) =>
    (await request<T>('GET', path, { query, signal })).data,
  getEnvelope: <T>(path: string, query?: Query, signal?: AbortSignal) =>
    request<T>('GET', path, { query, signal }),
  getPaged: async <T>(path: string, query?: Query, signal?: AbortSignal): Promise<Paged<T>> => {
    const env = await request<T[]>('GET', path, { query, signal });
    return { items: Array.isArray(env.data) ? env.data : [], meta: env.meta ?? {} };
  },
  post: async <T>(path: string, body?: unknown, query?: Query) =>
    (await request<T>('POST', path, { body: body ?? {}, query })).data,
  put: async <T>(path: string, body?: unknown) => (await request<T>('PUT', path, { body: body ?? {} })).data,
  patch: async <T>(path: string, body?: unknown) => (await request<T>('PATCH', path, { body: body ?? {} })).data,
  delete: async <T>(path: string, body?: unknown) => (await request<T>('DELETE', path, { body })).data,
  upload: async <T>(path: string, form: FormData) => (await request<T>('POST', path, { body: form })).data,
};

export function isApiError(error: unknown, code?: string): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code);
}

/** Mesajlaşma servisi — eyni zərf, eyni sessiya, ayrı BFF yolu. */
export const messengerHttp = {
  get: async <T>(path: string, query?: Query, signal?: AbortSignal) =>
    (await request<T>('GET', path, { query, signal, prefix: '/api/messenger' })).data,
  post: async <T>(path: string, body?: unknown) =>
    (await request<T>('POST', path, { body: body ?? {}, prefix: '/api/messenger' })).data,
  delete: async <T>(path: string) => (await request<T>('DELETE', path, { prefix: '/api/messenger' })).data,
};
