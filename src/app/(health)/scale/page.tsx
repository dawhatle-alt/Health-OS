import { ScaleTracker } from '@/components/ScaleTracker';
import { getCurrentUserId } from '@/lib/server/current-user';
import { isDatabaseConfigured } from '@/lib/server/db';
import { scaleHistory } from '@/lib/server/scale';
import './scale.css';

export default async function ScalePage() {
  const userId = isDatabaseConfigured() ? await getCurrentUserId() : null;
  if (!userId) return <p className="hos-pane">Sign in to your private account to use the scale tracker.</p>;
  const rows = await scaleHistory(userId);
  return <ScaleTracker rows={rows} account={userId} />;
}
