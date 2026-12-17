import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { isAllowedEmail } from '@/lib/auth';

/**
 * Policy pages are public. The Oura cron handler verifies CRON_SECRET itself.
 * All other matched pages and APIs require a signed-in, allowlisted user.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === '/privacy' || pathname === '/terms' || pathname === '/api/cron/oura-sync') {
    return NextResponse.next();
  }

  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  if (token && isAllowedEmail(token.email)) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const signInUrl = new URL('/signin', request.url);
  signInUrl.searchParams.set('callbackUrl', `${pathname}${search}`);
  return NextResponse.redirect(signInUrl);
}

export const config = {
  matcher: ['/((?!api/auth|signin|_next/static|_next/image|favicon.ico|robots.txt).*)']
};
