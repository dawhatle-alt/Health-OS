'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Alert, Box, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { Activity, LogIn } from 'lucide-react';

const errorMessages: Record<string, string> = {
  AccessDenied: 'This Google account can’t access Health OS. If your approved account isn’t listed, tap “Use another account” on Google’s screen.',
  Configuration: 'Sign-in is not configured yet. Check the Google and NextAuth environment variables.',
  OAuthSignin: 'Could not start Google sign-in. Please try again.',
  OAuthCallback: 'Google sign-in did not complete. Please try again.'
};

/** Only allow same-site relative callback paths. */
function safeCallbackUrl(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/dashboard';
  return value;
}

export function SignInCard() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'idle' | 'redirecting' | 'failed'>('idle');
  const loading = status === 'redirecting';
  const error = status === 'failed' ? 'OAuthSignin' : searchParams.get('error');
  const buttonLabel = error === 'AccessDenied' ? 'Choose another account' : 'Continue with Google';
  const callbackUrl = safeCallbackUrl(searchParams.get('callbackUrl'));

  // Safari can restore the page with the sign-in button still disabled after Back.
  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) setStatus('idle');
    }
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  async function chooseAccount() {
    setStatus('redirecting');
    try {
      // Always offer a choice, even if Google has just one active account.
      await signIn('google', { callbackUrl }, { prompt: 'select_account' });
    } catch {
      setStatus('failed');
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: theme => theme.palette.mode === 'dark'
          ? 'radial-gradient(ellipse at 75% 5%, #414b4e, #181e21 80%)'
          : 'linear-gradient(140deg, #edf1ef, #d9e4e2)',
        px: 2
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 420, borderRadius: '22px',
        background: theme => theme.palette.mode === 'dark' ? 'linear-gradient(145deg, #3a4247, #272e33)' : '#fff',
        boxShadow: 'inset 1px 1px 2px #ffffff30, 0 12px 26px #070b102b' }}>
        <CardContent sx={{ p: 4 }}>
          <Stack spacing={3} alignItems="center" textAlign="center">
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: 2,
                display: 'grid',
                placeItems: 'center',
                color: 'primary.contrastText',
                bgcolor: 'primary.main'
              }}
            >
              <Activity size={28} />
            </Box>
            <Box>
              <Typography variant="h5">Sign in to Health OS</Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                Your readings, records and routines in one private space.
              </Typography>
            </Box>
            {error && (
              <Alert severity="error" sx={{ width: '100%', textAlign: 'left' }}>
                {errorMessages[error] ?? 'Sign-in failed. Please try again.'}
              </Alert>
            )}
            <Button
              fullWidth
              size="large"
              variant="contained"
              startIcon={<LogIn size={18} />}
              disabled={loading}
              onClick={chooseAccount}
            >
              {loading ? 'Redirecting to Google…' : buttonLabel}
            </Button>
            <Stack
              component="nav"
              aria-label="Policies"
              direction="row"
              sx={{
                flexWrap: 'wrap', justifyContent: 'center', columnGap: 3,
                fontSize: 14, '& a': { py: 1, textDecoration: 'underline', textUnderlineOffset: '3px' }
              }}
            >
              <Link href="/privacy">Privacy Policy</Link>
              <Link href="/terms">Terms of Service</Link>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
