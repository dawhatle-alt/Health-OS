import type { OuraConnection } from '@prisma/client';

// Oura can return extapi:daily even though the consent request uses daily.
// Match complete names only. A missing scope list leaves authorization to Oura.
export function ouraGrants(scopes: string | null) {
  const raw = scopes?.split(/[\s,]+/).filter(Boolean) ?? [];
  const names = raw.map(name => name.replace(/^extapi:(daily|workout)$/, '$1'));
  const daily = names.includes('daily');
  const workout = names.includes('workout');
  return {
    daily: !raw.length || daily,
    workout: !raw.length || workout,
    canonical: names.join(' ') || null,
    // The old exact-name filter skipped every collection for these grants.
    previouslySkipped: (daily || workout) && !raw.includes('daily') && !raw.includes('workout')
  };
}

type HistoryState = Pick<OuraConnection, 'scopes' | 'backfillCompletedAt' | 'backfillEarliestDate' | 'backfillCursor'>;

/** Status, manual sync and scheduled sync must agree on whether history still needs to run. */
export function hasCompletedOuraHistory(connection: HistoryState) {
  if (!connection.backfillCompletedAt) return false;
  if (connection.backfillEarliestDate || connection.backfillCursor) return true;
  return !ouraGrants(connection.scopes).previouslySkipped;
}
