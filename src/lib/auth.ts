import type { NextAuthOptions } from 'next-auth';
import { getServerSession } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';

/**
 * Emails allowed to sign in, from the comma-separated ALLOWED_EMAILS env var.
 * An empty list lets nobody in: the app fails closed.
 */
export function allowedEmails(): string[] {
  return (process.env.ALLOWED_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return allowedEmails().includes(email.trim().toLowerCase());
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? ''
    })
  ],
  session: {
    strategy: 'jwt',
    maxAge: 60 * 60 * 12 // 12 hours
  },
  pages: {
    signIn: '/signin',
    error: '/signin'
  },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return false;
      const googleProfile = profile as { email?: string; email_verified?: boolean } | undefined;
      // Only verified Google emails on the allowlist get a session.
      return Boolean(googleProfile?.email_verified) && isAllowedEmail(googleProfile?.email);
    }
  }
};

/** Returns the signed-in, allowlisted user's session, or null. */
export async function getAllowedSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email || !isAllowedEmail(session.user.email)) return null;
  return session;
}
