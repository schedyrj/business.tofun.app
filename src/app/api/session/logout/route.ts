import { NextResponse, type NextRequest } from 'next/server';

import { apiBase, clearTokens, clearTrust, isSameOrigin, readTokens, readTrust } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

/**
 * Çıxış. `{ forget_browser: true }` — "Güvənli çıxış": bu brauzer unudulur və
 * növbəti girişdə SMS kodu istənir. Adi çıxışda "bu brauzeri xatırla" qalır
 * (10 günün sonuna qədər).
 */
export async function POST(req: NextRequest) {
  const { access, refresh } = readTokens(req);
  const body = (await req.json().catch(() => null)) as { forget_browser?: unknown } | null;
  const forget = body?.forget_browser === true;
  const trust = readTrust(req);

  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-App-Platform': 'web',
  };

  if (access) {
    // Server tərəfdə tokeni ləğv etmək "best effort"-dur: alınmasa da
    // cookie-lər silinir və istifadəçi çıxmış olur.
    await fetch(`${apiBase()}/auth/logout`, {
      method: 'POST',
      headers: { ...headers, Authorization: `Bearer ${access}` },
      body: JSON.stringify(refresh ? { refresh_token: refresh } : {}),
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
    }).catch(() => null);
  }

  // Başqa saytın göndərdiyi sorğu brauzeri unutdura bilməz — yalnız öz səhifəmiz.
  if (forget && trust && isSameOrigin(req)) {
    await fetch(`${apiBase()}/auth/trusted-browser/forget`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ trusted_token: trust }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
    }).catch(() => null);
  }

  const res = NextResponse.json({ success: true, data: null });
  clearTokens(res);
  // Server cavab verməsə də cookie silinir: bu brauzer artıq tokeni göndərə bilmir.
  if (forget) clearTrust(res);
  return res;
}
