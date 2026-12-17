'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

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

const messages: Record<string, string> = {
  connected: 'Oura connected. Keep this page open while your history imports.',
  denied: 'Oura access was not granted.',
  invalid_state: 'We could not verify your Oura sign-in. Please try again.',
  error: 'Could not connect to Oura. Please try again.',
  not_configured: 'Oura setup is incomplete.'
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

async function readStatus(): Promise<OuraStatus> {
  const response = await fetch('/api/oura/status', { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not check your Oura connection.');
  return response.json();
}

export function OuraConnectionCard() {
  const router = useRouter();
  const [status, setStatus] = useState<OuraStatus | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const mounted = useRef(false);

  // One POST may cover several 90-day windows. The server saves a cursor after each window.
  const sync = useCallback(async (importHistory: boolean) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setNotice('');
    let saved = 0;
    try {
      for (let step = 0; step < 100 && mounted.current; step += 1) {
        const response = await fetch('/api/oura/sync', { method: 'POST' });
        if (!response.ok) throw new Error('Sync failed. Please check the connection and try again.');
        const result = await response.json() as { daysSaved: number; backfillComplete: boolean };
        saved += result.daysSaved;
        if (!mounted.current) return;
        const latest = await readStatus();
        setStatus(latest);
        if (result.backfillComplete) {
          if (importHistory && !latest.backfill?.earliestDay && saved === 0) {
            setNotice('Oura returned no readings. Check your Oura account and sync your ring in the Oura app.');
          } else {
            setNotice(importHistory ? 'Oura history imported.' :
              `Synced ${saved} day${saved === 1 ? '' : 's'} from Oura.`);
          }
          return;
        }
        if (!latest.connected || latest.status !== 'active') return;
      }
      setNotice('Import paused. Choose Sync now to continue.');
    } catch {
      const latest = await readStatus().catch(() => null);
      if (latest) setStatus(latest);
      setNotice(latest?.lastSyncError ? '' : 'Could not finish syncing. Please try again.');
    } finally {
      running.current = false;
      setBusy(false);
      // The shared layout supplies the table, dashboard and trends from one server snapshot.
      if (saved > 0 && mounted.current) router.refresh();
    }
  }, [router]);

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    readStatus().then(current => {
      if (cancelled) return;
      setStatus(current);
      const url = new URL(window.location.href);
      const result = url.searchParams.get('oura');
      if (result) {
        if (Object.hasOwn(messages, result)) setNotice(messages[result]);
        url.searchParams.delete('oura');
        window.history.replaceState(window.history.state, '', url);
      }
      if (current.configured && current.connected && current.status === 'active' &&
          current.backfill && !current.backfill.complete) {
        void sync(true);
      }
    }).catch(() => {
      if (!cancelled) setNotice('Could not check your Oura connection. Reload the page to try again.');
    });
    return () => {
      cancelled = true;
      mounted.current = false;
    };
  }, [sync]);

  async function disconnect() {
    if (!window.confirm('Disconnect Oura? Imported records will stay in Health OS.')) return;
    setBusy(true);
    try {
      const response = await fetch('/api/oura/disconnect', { method: 'POST' });
      if (!response.ok) throw new Error('Disconnect failed.');
      setStatus(await readStatus());
      setNotice('Oura disconnected. Your imported records were kept.');
    } catch {
      setNotice('Could not confirm disconnection. Reload the page to check.');
    } finally {
      setBusy(false);
    }
  }

  const reconnect = status?.status === 'needs_reconnect';
  const history = status?.backfill;
  return <section className="hos-pane hos-stack" aria-label="Oura account">
    <div className="hos-between">
      <h2>Oura account</h2>
      {status && <b>{reconnect ? 'Reconnect needed' : status.connected ? 'Connected' : 'Not connected'}</b>}
    </div>
    {!status && !notice && <p role="status">Checking connection…</p>}
    {status && <>
      <p className="hos-note">{status.connected
        ? `${status.daysStored} days stored · Last sync ${formatDate(status.lastSyncAt)}`
        : 'Connect your Oura account to import your history and keep your readings up to date.'}</p>
      {!status.configured && <p>Set OURA_CLIENT_ID, OURA_CLIENT_SECRET and TOKEN_ENCRYPTION_KEY on the server, then redeploy.</p>}
      <div className="hos-row">
        {status.configured && (!status.connected || reconnect) &&
          <form action="/api/oura/connect" method="get">
            <button className="hos-action" type="submit">{reconnect ? 'Reconnect Oura' : 'Connect Oura'}</button>
          </form>}
        {status.configured && status.connected && !reconnect &&
          <button className="hos-action" onClick={() => void sync(Boolean(history && !history.complete))} disabled={busy}>
            {busy ? 'Working…' : 'Sync now'}
          </button>}
        {status.connected && <button className="hos-link" onClick={disconnect} disabled={busy}>Disconnect</button>}
      </div>
      {history && !history.complete && !reconnect && <>
        <p className="hos-note" role="status">{history.earliestDay
          ? `Importing back to ${history.earliestDay}. Latest checkpoint ${history.backfilledThrough ?? 'pending'}.`
          : 'Looking for your earliest Oura readings…'}</p>
        <progress max={100} value={history.earliestDay ? backfillProgress(history) : undefined} aria-label="Oura history import" />
      </>}
      {status.lastSyncError && <p role="alert">{status.lastSyncError}</p>}
    </>}
    {notice && <p role="status">{notice}</p>}
  </section>;
}
