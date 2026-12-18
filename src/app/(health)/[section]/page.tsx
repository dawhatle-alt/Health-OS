import { notFound } from 'next/navigation';
import { DashboardView } from '@/app/dashboard/DashboardView';
import { Trends, Timeline } from '@/components/Trends';
import { Labs } from '@/components/Labs';
import { Goals, Insights, Visit, Settings, Records } from '@/components/Records';
import { AddRecord, Imports } from '@/components/Entry';

import { BloodPressure } from '@/components/BloodPressure';
import { Food } from '@/components/Food';
import { Assistant } from '@/components/Assistant';
import '@/app/genetics.css';
import '@/app/nutrition.css';
import { Genetics } from '@/components/Genetics';
import { Vault } from '@/components/Vault';

const pages = {
  genetics: Genetics,
  'blood-pressure': BloodPressure, food: Food, ask: Assistant, vault: Vault,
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
