import { NextResponse, type NextRequest } from 'next/server';

import { apiBase, clearTokens, readTokens } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const { access, refresh } = readTokens(req);

  if (access) {
    // Server tərəfdə tokeni ləğv etmək "best effort"-dur: alınmasa da
    // cookie-lər silinir və istifadəçi çıxmış olur.
    await fetch(`${apiBase()}/auth/logout`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${access}`,
        'X-App-Platform': 'web',
      },
      body: JSON.stringify(refresh ? { refresh_token: refresh } : {}),
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
    }).catch(() => null);
  }

  const res = NextResponse.json({ success: true, data: null });
  clearTokens(res);
  return res;
}
