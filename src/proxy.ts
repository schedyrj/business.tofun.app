import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/signup'];
/** Hamıya açıq və girişdən asılı olmayan səhifələr (müqavilə mətnləri). */
const OPEN_PATHS = ['/legal'];

/**
 * Optimistik yoxlama: refresh cookie-si yoxdursa giriş səhifəsinə.
 * Həqiqi yoxlama API-dədir — vaxtı keçmiş sessiyanı `/api/proxy` aşkar edir.
 */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (OPEN_PATHS.some((p) => pathname.startsWith(`${p}/`))) return NextResponse.next();
  const hasSession = Boolean(req.cookies.get('tf_rt')?.value);
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!hasSession && !isPublic) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = pathname === '/' ? '' : `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  if (hasSession && isPublic && !pathname.startsWith('/signup')) {
    const url = req.nextUrl.clone();
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|images|favicon.ico|icon.png|robots.txt).*)'],
};
