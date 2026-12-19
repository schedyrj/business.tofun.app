import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Docker HEALTHCHECK üçün — sessiyasız, backend-ə getmir. */
export function GET() {
  return NextResponse.json({ status: 'ok' }, { headers: { 'cache-control': 'no-store' } });
}
