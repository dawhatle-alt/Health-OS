import { notFound } from 'next/navigation';
import { DashboardView } from '@/app/dashboard/DashboardView';
import { Trends, Timeline } from '@/components/Trends';
import { Labs } from '@/components/Labs';
import { Goals, Insights, Visit, Settings, Records } from '@/components/Records';
import { AddRecord, Imports } from '@/components/Entry';

const pages = {
  dashboard: DashboardView, trends: Trends, timeline: Timeline, labs: Labs,
  goals: Goals, insights: Insights, visit: Visit, settings: Settings, imports: Imports,
  add: AddRecord, oura: Records, medications: Records, supplements: Records,
  workouts: Records, documents: Records, vitals: Records
};

export default async function Section({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!Object.hasOwn(pages, section)) notFound();
  const View = pages[section as keyof typeof pages];
  return <View />;
}
