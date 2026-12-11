'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Chip, LinearProgress, Stack, Typography } from '@mui/material';

type OuraStatus = {
  configured: boolean;
  connected: boolean;
  status: 'active' | 'needs_reconnect' | null;
  connectedAt: string | null;
  lastSyncAt: string | null;
  lastSyncError: string | null;
  backfill: { complete: boolean; earliestDay: string | null; backfilledThrough: string | null } | null;
  daysStored: number;
};

const CALLBACK_MESSAGES: Record<string, { severity: 'success' | 'error' | 'warning'; text: string }> = {
  connected: { severity: 'success', text: 'Oura connected. Importing your full history now; keep this page open to speed it up.' },
  denied: { severity: 'warning', text: 'Oura access was not granted.' },
  invalid_state: { severity: 'error', text: 'The Oura sign-in could not be verified. Please try again.' },
  error: { severity: 'error', text: 'Connecting to Oura failed. Please try again.' },
  not_configured: { severity: 'error', text: 'Oura is not set up on the server yet (missing OURA_CLIENT_ID, OURA_CLIENT_SECRET or TOKEN_ENCRYPTION_KEY).' }
};

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'never';

function backfillProgress(backfill: NonNullable<OuraStatus['backfill']>) {
  if (backfill.complete) return 100;
  if (!backfill.earliestDay || !backfill.backfilledThrough) return 0;
  const earliest = new Date(backfill.earliestDay).getTime();
  const through = new Date(backfill.backfilledThrough).getTime();
  const total = Date.now() - earliest;
  return total > 0 ? Math.min(99, Math.max(1, Math.round(((Date.now() - through) / total) * 100))) : 0;
}

export function OuraConnectionCard() {
  const [status, setStatus] = useState<OuraStatus | null>(null);
  const [notice, setNotice] = useState<{ severity: 'success' | 'error' | 'warning' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const backfillRunning = useRef(false);

  const loadStatus = useCallback(async () => {
    const response = await fetch('/api/oura/status', { cache: 'no-store' });
    if (!response.ok) return null;
    const next = (await response.json()) as OuraStatus;
    setStatus(next);
    return next;
  }, []);

  const syncOnce = useCallback(async () => {
    const response = await fetch('/api/oura/sync', { method: 'POST' });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error ?? 'Sync failed.');
    return body as { daysSaved: number; backfillComplete: boolean };
  }, []);

  /** Keeps calling the sync route while the full-history import is unfinished. */
  const runBackfill = useCallback(async () => {
    if (backfillRunning.current) return;
    backfillRunning.current = true;
    setBusy(true);
    try {
      let complete = false;
      for (let step = 0; step < 100 && !complete; step += 1) {
        const result = await syncOnce();
        const latest = await loadStatus();
        complete = result.backfillComplete;
        if (!latest?.connected) break;
      }
      if (complete) {
        setNotice({ severity: 'success', text: 'Your full Oura history is imported. New data syncs automatically every day.' });
      }
    } catch (error) {
      setNotice({ severity: 'error', text: error instanceof Error ? error.message : 'Sync failed.' });
      await loadStatus();
    } finally {
      backfillRunning.current = false;
      setBusy(false);
    }
  }, [loadStatus, syncOnce]);

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('oura');
    if (result) window.history.replaceState(null, '', window.location.pathname);
    let cancelled = false;
    fetch('/api/oura/status', { cache: 'no-store' })
      .then((response) => (response.ok ? (response.json() as Promise<OuraStatus>) : null))
      .then((current) => {
        if (cancelled) return;
        if (current) setStatus(current);
        if (result && CALLBACK_MESSAGES[result]) setNotice(CALLBACK_MESSAGES[result]);
        if (current?.connected && current.status === 'active' && current.backfill && !current.backfill.complete) {
          void runBackfill();
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [runBackfill]);

  const syncNow = async () => {
    if (status?.backfill && !status.backfill.complete) return runBackfill();
    setBusy(true);
    try {
      const result = await syncOnce();
      setNotice({ severity: 'success', text: `Synced ${result.daysSaved} day${result.daysSaved === 1 ? '' : 's'} from Oura.` });
    } catch (error) {
      setNotice({ severity: 'error', text: error instanceof Error ? error.message : 'Sync failed.' });
    } finally {
      await loadStatus();
      setBusy(false);
    }
  };

  const disconnect = async () => {
    if (!window.confirm('Disconnect Oura? Data already imported stays in Health OS.')) return;
    setBusy(true);
    try {
      await fetch('/api/oura/disconnect', { method: 'POST' });
      setNotice({ severity: 'info', text: 'Oura disconnected. Your imported data was kept.' });
    } finally {
      await loadStatus();
      setBusy(false);
    }
  };

  const needsReconnect = status?.connected && status.status === 'needs_reconnect';
  const backfill = status?.backfill;

  return (
    <Card>
      <CardContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2}>
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
              <Typography variant="h6">Oura account</Typography>
              {status && (
                <Chip
                  size="small"
                  label={needsReconnect ? 'Reconnect needed' : status.connected ? 'Connected' : 'Not connected'}
                  color={needsReconnect ? 'warning' : status.connected ? 'success' : 'default'}
                />
              )}
            </Stack>
            <Typography color="text.secondary" variant="body2">
              {!status
                ? 'Checking connection...'
                : status.connected
                  ? `${status.daysStored} days stored. Last sync: ${formatDate(status.lastSyncAt)}. Syncs automatically every morning.`
                  : 'Sign in to Oura once and Health OS imports your full history, then syncs new data every day.'}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            {status && (!status.connected || needsReconnect) && (
              <Button variant="contained" href="/api/oura/connect" disabled={!status.configured}>
                {needsReconnect ? 'Reconnect Oura' : 'Connect Oura'}
              </Button>
            )}
            {status?.connected && !needsReconnect && (
              <Button variant="contained" onClick={syncNow} disabled={busy}>
                {busy ? 'Syncing...' : 'Sync now'}
              </Button>
            )}
            {status?.connected && (
              <Button variant="outlined" color="inherit" onClick={disconnect} disabled={busy}>
                Disconnect
              </Button>
            )}
          </Stack>
        </Stack>

        {status && !status.configured && (
          <Alert severity="info" sx={{ mt: 2 }}>
            Oura isn&apos;t set up on the server yet. Add OURA_CLIENT_ID, OURA_CLIENT_SECRET and TOKEN_ENCRYPTION_KEY to the
            environment, then redeploy.
          </Alert>
        )}

        {status?.connected && backfill && !backfill.complete && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {backfill.earliestDay
                ? `Importing full history (back to ${backfill.earliestDay}). Imported back to ${backfill.backfilledThrough ?? '...'}.`
                : 'Finding how far back your Oura history goes...'}
            </Typography>
            <LinearProgress variant={backfill.earliestDay ? 'determinate' : 'indeterminate'} value={backfillProgress(backfill)} />
          </Box>
        )}

        {status?.lastSyncError && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            Last sync problem: {status.lastSyncError}
          </Alert>
        )}
        {notice && (
          <Alert severity={notice.severity} sx={{ mt: 2 }} onClose={() => setNotice(null)}>
            {notice.text}
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
