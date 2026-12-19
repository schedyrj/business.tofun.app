import { createProxy } from '@/lib/server/proxy';
import { messengerBase } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

/** Mesajlaşma servisi (`tofun_messenger`) — eyni sessiya, ayrı kök ünvan. */
const handle = createProxy(messengerBase, { authRoutes: false });

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
