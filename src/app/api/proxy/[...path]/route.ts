import { createProxy } from '@/lib/server/proxy';
import { apiBase } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

const handle = createProxy(apiBase, { authRoutes: true });

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
