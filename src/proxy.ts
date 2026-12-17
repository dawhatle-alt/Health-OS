import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { isAllowedEmail } from '@/lib/auth';

/**
 * Next.js 16 proxy (formerly middleware): every page and API route requires a
 * signed-in, allowlisted user except the two public policy pages below,
 * sign-in, NextAuth routes and static assets (see config.matcher).
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === '/privacy' || pathname === '/terms') {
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
