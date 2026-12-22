import 'server-only';

import type { NextRequest, NextResponse } from 'next/server';

/**
 * Sessiya brauzerdə YALNIZ httpOnly cookie-lərdədir — JS tokenləri heç vaxt
 * görmür. Bütün API sorğuları `/api/proxy/*`-dan keçir və token orada,
 * serverdə qoşulur (mobil tətbiqdəki `ApiService` interceptor-unun işi).
 */
export const ACCESS_COOKIE = 'tf_at';
export const REFRESH_COOKIE = 'tf_rt';
export const SESSION_HINT_COOKIE = 'tf_session';

/**
 * "BU BRAUZERİ XATIRLA" — SMS kodu ilə girişdən sonra backend bu brauzer üçün
 * 10 günlük token verir (`TrustedBrowserService`). O, YALNIZ httpOnly cookie-də
 * durur və yalnız `/api/session/*` yollarına gedir: səhifənin JS-i onu görmür,
 * proksiyə də düşmür. Normal çıxışda qalır, "Güvənli çıxış"da silinir.
 */
export const TRUST_COOKIE = 'tf_tb';
const TRUST_PATH = '/api/session';

const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;

export function apiRoot(): string {
  const root = process.env.TOFUN_API_ROOT || 'https://b2b-api.tofun.app';
  return root.replace(/\/+$/, '');
}

export function apiBase(): string {
  return `${apiRoot()}/api/v1`;
}

/** Mesajlaşma servisinin kökü — mobil `MessengerConfig` ilə eyni defolt. */
export function messengerBase(): string {
  const root = (process.env.TOFUN_MESSENGER_ROOT || 'https://messenger.tofun.app').replace(/\/+$/, '');
  return `${root}/api/v1`;
}

export type Tokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

export function readTokens(req: NextRequest): { access?: string; refresh?: string } {
  return {
    access: req.cookies.get(ACCESS_COOKIE)?.value,
    refresh: req.cookies.get(REFRESH_COOKIE)?.value,
  };
}

function isSecure(req: NextRequest): boolean {
  const proto = req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol.replace(':', '');
  return proto === 'https';
}

export function writeTokens(res: NextResponse, req: NextRequest, tokens: Tokens) {
  const secure = isSecure(req);
  const accessAge = tokens.expiresIn > 0 ? tokens.expiresIn : 60 * 60;

  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: accessAge,
  });
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: REFRESH_MAX_AGE,
  });
  // JS-in oxuya bildiyi bayraq: "sessiya var" — tokenin özü deyil.
  res.cookies.set(SESSION_HINT_COOKIE, '1', {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: REFRESH_MAX_AGE,
  });
}

export function clearTokens(res: NextResponse) {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, SESSION_HINT_COOKIE]) {
    res.cookies.set(name, '', { path: '/', maxAge: 0 });
  }
}

export type Trust = { token: string; expiresAt: number };

/** Backend-in `data.trusted_browser`-i: `{ token, expires_at }`. */
export function parseTrust(raw: unknown): Trust | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const token = t.token;
  const expiresAt = typeof t.expires_at === 'string' ? Date.parse(t.expires_at) : NaN;
  if (typeof token !== 'string' || token.length < 32 || token.length > 128 || !Number.isFinite(expiresAt)) {
    return null;
  }
  return { token, expiresAt };
}

export function readTrust(req: NextRequest): string | undefined {
  return req.cookies.get(TRUST_COOKIE)?.value;
}

export function writeTrust(res: NextResponse, req: NextRequest, trust: Trust) {
  const maxAge = Math.floor((trust.expiresAt - Date.now()) / 1000);
  if (maxAge <= 0) return;
  res.cookies.set(TRUST_COOKIE, trust.token, {
    httpOnly: true,
    secure: isSecure(req),
    // Yalnız öz saytımızdan gələn sorğu — başqa saytdan göndərilən forma
    // bu cookie-ni daşımır.
    sameSite: 'strict',
    path: TRUST_PATH,
    maxAge,
  });
}

export function clearTrust(res: NextResponse) {
  res.cookies.set(TRUST_COOKIE, '', { path: TRUST_PATH, maxAge: 0 });
}

/**
 * Brauzerin öz sorğusudurmu: `Origin` (və ya `Referer`) bizim hostdur.
 * Sessiya yollarını başqa saytın göndərdiyi sorğulardan qoruyur.
 */
export function isSameOrigin(req: NextRequest): boolean {
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  const source = req.headers.get('origin') ?? req.headers.get('referer');
  if (!host || !source) return false;
  try {
    return new URL(source).host === host;
  } catch {
    return false;
  }
}

export function parseTokens(raw: unknown): Tokens | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const access = t.access_token;
  const refresh = t.refresh_token;
  if (typeof access !== 'string' || !access || typeof refresh !== 'string' || !refresh) {
    return null;
  }
  const expires = typeof t.expires_in === 'number' ? t.expires_in : Number(t.expires_in) || 0;
  return { accessToken: access, refreshToken: refresh, expiresIn: expires };
}

/** JWT-nin `exp`-i (saniyə). İmza YOXLANMIR — yalnız "refresh-ə dəyərmi" sualıdır. */
export function tokenExpiry(token: string | undefined): number | null {
  if (!token) return null;
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const json = JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
    return typeof json.exp === 'number' ? json.exp : null;
  } catch {
    return null;
  }
}

export function isExpiringSoon(token: string | undefined, skewSeconds = 30): boolean {
  const exp = tokenExpiry(token);
  if (exp == null) return false;
  return exp - Math.floor(Date.now() / 1000) <= skewSeconds;
}

type RefreshOutcome =
  | { kind: 'refreshed'; tokens: Tokens }
  | { kind: 'rejected' }
  | { kind: 'unavailable' };

/**
 * Refresh token BİRDƏFƏLİKDİR. Eyni anda gələn bir neçə 401 eyni refresh-i
 * gözləməlidir, yoxsa ikinci paralel refresh rədd olunur və istifadəçi
 * səbəbsiz yerə çıxarılır. Nəticə qısa müddət yaddaşda saxlanılır ki,
 * gecikən sorğular da eyni yeni tokenləri alsın.
 */
const inflight = new Map<string, Promise<RefreshOutcome>>();
const recent = new Map<string, { at: number; outcome: RefreshOutcome }>();
const RECENT_TTL_MS = 30_000;

export function refreshSession(refreshToken: string, headers: HeadersInit): Promise<RefreshOutcome> {
  const cached = recent.get(refreshToken);
  if (cached && Date.now() - cached.at < RECENT_TTL_MS) {
    return Promise.resolve(cached.outcome);
  }

  const existing = inflight.get(refreshToken);
  if (existing) return existing;

  const run = (async (): Promise<RefreshOutcome> => {
    try {
      const res = await fetch(`${apiBase()}/auth/token/refresh`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      });

      if (res.status >= 500) return { kind: 'unavailable' };

      const body = await res.json().catch(() => null);
      const data = body && typeof body === 'object' ? (body as Record<string, unknown>).data : null;
      const tokens =
        parseTokens(data) ??
        parseTokens(data && typeof data === 'object' ? (data as Record<string, unknown>).tokens : null);

      if (res.ok && tokens) return { kind: 'refreshed', tokens };

      // Server danışdı və "yox" dedi — sessiya həqiqətən bitib.
      return { kind: 'rejected' };
    } catch {
      // Şəbəkə: sessiyanı saxla, növbəti sorğu yenə cəhd edəcək.
      return { kind: 'unavailable' };
    }
  })();

  inflight.set(refreshToken, run);
  run.then((outcome) => {
    inflight.delete(refreshToken);
    recent.set(refreshToken, { at: Date.now(), outcome });
    if (recent.size > 500) {
      const cutoff = Date.now() - RECENT_TTL_MS;
      for (const [key, value] of recent) if (value.at < cutoff) recent.delete(key);
    }
  });

  return run;
}
