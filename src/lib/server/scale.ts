import { prisma } from './db';

export const scaleOrder = [
  { taken: 'desc' as const }, { completeness: 'desc' as const }, { fingerprint: 'asc' as const }
];

export function scaleHistory(userId: string) {
  return prisma.scaleReading.findMany({ where: { userId }, orderBy: scaleOrder, select: {
    taken: true, source: true, fingerprint: true,
    weightLb: true,
    bmi: true,
    bodyFatPct: true,
    fatFreeLb: true,
    subcutaneousFatPct: true,
    visceralFat: true,
    waterPct: true,
    skeletalMusclePct: true,
    muscleLb: true,
    boneLb: true,
    proteinPct: true,
    bmrKcal: true,
    metabolicAge: true,
    pulseBpm: true
  } });
}
