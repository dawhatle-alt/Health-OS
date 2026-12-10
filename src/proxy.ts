import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { isAllowedEmail } from '@/lib/auth';

/**
 * Next.js 16 proxy (formerly middleware): every page and API route requires a
 * signed-in, allowlisted user. Only the sign-in page, NextAuth's own routes and
 * static assets are public (see config.matcher).
 */
export async function proxy(request: NextRequest) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  if (token && isAllowedEmail(token.email)) {
    return NextResponse.next();
  }

  const { pathname, search } = request.nextUrl;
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
