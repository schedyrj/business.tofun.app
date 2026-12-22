import { NextResponse, type NextRequest } from 'next/server';

import {
  apiBase,
  clearTrust,
  isSameOrigin,
  parseTokens,
  parseTrust,
  readTrust,
  writeTokens,
  writeTrust,
} from '@/lib/server/session';

export const dynamic = 'force-dynamic';

/**
 * "BU BRAUZERİ XATIRLA" İLƏ GİRİŞ — SMS kodu olmadan.
 *
 * Giriş səhifəsi nömrəni bura göndərir. Brauzerdə 10 günlük `tf_tb` cookie-si
 * varsa onu serverdə backend-ə veririk (`/auth/phone/trusted-login`): nömrə,
 * brauzer və hesab uyğun gəlsə sessiya cookie-ləri və YENİLƏNMİŞ token yazılır.
 * Uyğun gəlməsə `trusted: false` — səhifə adi SMS koduna keçir.
 *
 * Token heç vaxt cavaba düşmür; səhifə yalnız "oldu / olmadı" bilir.
 */
export async function POST(req: NextRequest) {
  const no = (res = NextResponse.json({ success: true, data: { trusted: false } })) => {
    res.headers.set('cache-control', 'no-store');
    return res;
  };

  if (!isSameOrigin(req)) return no();

  const token = readTrust(req);
  if (!token) return no();

  const body = (await req.json().catch(() => null)) as { phone?: unknown; device_id?: unknown } | null;
  const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
  const deviceId = typeof body?.device_id === 'string' ? body.device_id.slice(0, 128) : undefined;
  if (!/^\+?\d{9,15}$/.test(phone)) return no();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'Accept-Language': req.cookies.get('tf_locale')?.value || 'az',
    'X-App-Platform': 'web',
    'X-App-Version': process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
    'X-App-Build': process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
  };
  const ua = req.headers.get('user-agent');
  if (ua) headers['User-Agent'] = ua;
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) headers['X-Forwarded-For'] = forwardedFor;

  let upstream: Response;
  try {
    upstream = await fetch(`${apiBase()}/auth/phone/trusted-login`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ phone, trusted_token: token, ...(deviceId ? { device_id: deviceId } : {}) }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    // Şəbəkə: tokeni saxla, bu dəfə SMS kodu ilə.
    return no();
  }

  const json = (await upstream.json().catch(() => null)) as Record<string, unknown> | null;
  const data = json && typeof json.data === 'object' ? (json.data as Record<string, unknown>) : null;
  const tokens = parseTokens(data?.tokens);
  const trust = parseTrust(data?.trusted_browser);

  if (upstream.ok && tokens && trust) {
    const res = NextResponse.json({ success: true, data: { trusted: true, next_action: 'GO_MAIN' } });
    writeTokens(res, req, tokens);
    writeTrust(res, req, trust);
    res.headers.set('cache-control', 'no-store');
    return res;
  }

  const res = no();
  // Server "yox" dedi — bu brauzer artıq tanınmır. Çox cəhd (429) və ya
  // server xətası isə tokeni öldürmür.
  if (upstream.status === 401 || upstream.status === 403) clearTrust(res);
  return res;
}
