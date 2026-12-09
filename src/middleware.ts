import { NextRequest, NextResponse } from 'next/server';

/**
 * A quick gate: without a session cookie, pages go to sign-in and API calls
 * get a 401. The session itself (and the person's role) is checked in every
 * page and route on the server, so this is only the first line.
 */
const PUBLIC = ['/login', '/api/auth/login'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC.includes(pathname)) return NextResponse.next();
  if (request.cookies.get('ab_session')?.value) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json(
      { error: 'Your session has ended. Sign in again.' },
      { status: 401 }
    );
  }
  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.search = pathname === '/' ? '' : `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except Next's own assets and the static files in /public
  matcher: ['/((?!_next/static|_next/image|brand/|auth/|favicon\\.|apple-touch-icon).*)'],
};
