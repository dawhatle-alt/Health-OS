import { redirect } from 'next/navigation';
import { getAllowedSession } from '@/lib/auth';
import { getDashboardData } from '@/lib/server/dashboard-data';
import { AppFrame } from '@/components/AppFrame';

export const dynamic = 'force-dynamic';

export default async function HealthLayout({ children }: { children: React.ReactNode }) {
  const session = await getAllowedSession();
  if (!session) redirect('/signin');
  const data = await getDashboardData().catch(() => null);
  if (!data) {
    return <main className="load-error">
      <h1>Health OS</h1>
      <p>Your records are unavailable. No sample readings have been substituted.</p>
      <form action="/dashboard" method="get"><button type="submit">Try again</button></form>
    </main>;
  }
  return <AppFrame data={data} name={session.user?.name ?? ''}>{children}</AppFrame>;
}
