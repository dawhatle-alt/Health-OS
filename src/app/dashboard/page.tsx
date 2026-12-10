import { getDashboardData } from '@/lib/server/dashboard-data';
import { DashboardView } from './DashboardView';

// Read fresh data on every request so new imports show up without a rebuild.
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const data = await getDashboardData();
  return <DashboardView data={data} />;
}
