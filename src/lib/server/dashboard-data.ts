import type { Medication } from '@prisma/client';
import { accountDay, iso, mergeVitals, type Snapshot } from '../health';
import { withScaleWeights } from '../scale';
import { scaleOrder } from './scale';
import { getCurrentUserId } from './current-user';
import { isDatabaseConfigured, prisma } from './db';

function regimen(item: Medication) {
  return {
    id: item.id, name: item.name, dosage: item.dosage, frequency: item.frequency,
    purpose: item.purpose ?? '', notes: item.notes ?? '', sideEffects: item.sideEffects ?? undefined,
    startDate: iso(item.startDate), endDate: item.endDate ? iso(item.endDate) : undefined
  };
}

export async function getDashboardData(fullHistory = false): Promise<Snapshot> {
  if (!isDatabaseConfigured()) {
    const { demoSnapshot } = await import('./demo-snapshot');
    return demoSnapshot();
  }
  const userId = await getCurrentUserId();
  if (!userId) throw new Error('Sign in required.');
  const where = { userId };
  const [daily, measurements, panels, drugs, supplements, workouts, docs, imports, events, user, meals, assistant, goals, scale] =
    await Promise.all([
      prisma.healthMetricDaily.findMany({
        where, orderBy: { date: 'desc' }, take: fullHistory ? undefined : 400,
        select: {
          temperatureDeviation: true, respiratoryRate: true, stressScore: true, steps: true, caloriesActive: true,
          date: true, sleepScore: true, readinessScore: true, activityScore: true, hrvMs: true,
          restingHeartRateBpm: true, weightLb: true, systolicBp: true, diastolicBp: true, sleepHours: true }
      }),
      prisma.vitalMeasurement.findMany({ where, orderBy: [{ measuredAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }] }),
      prisma.labPanel.findMany({ where, include: { results: true }, orderBy: { labDate: 'asc' } }),
      prisma.medication.findMany({ where, orderBy: { startDate: 'desc' } }),
      prisma.supplement.findMany({ where, orderBy: { startDate: 'desc' } }),
      prisma.workout.findMany({ where, include: { photo: { select: { id: true } } }, orderBy: { workoutAt: 'desc' }, take: fullHistory ? undefined : 500 }),
      prisma.healthDocument.findMany({ where, select: {
        id: true, title: true, category: true, notes: true, fileName: true, mimeType: true, sizeBytes: true,
        uploadedAt: true, source: true
      }, orderBy: { uploadedAt: 'desc' }, take: fullHistory ? undefined : 200 }),
      prisma.dataImport.findMany({ where, orderBy: { startedAt: 'desc' }, take: fullHistory ? undefined : 100 }),
      prisma.healthEvent.findMany({ where, orderBy: { eventAt: 'desc' }, take: fullHistory ? undefined : 500 }),
      prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } }),
      prisma.nutritionLog.findMany({ where, orderBy: [{ loggedAt: 'desc' }, { createdAt: 'desc' }] }),
      prisma.assistantConnection.findFirst({ where: { userId, encryptedKey: { not: null } }, select: { userId: true } }),
      prisma.nutritionGoal.findMany({ where, orderBy: { effectiveFrom: 'asc' },
        select: { effectiveFrom: true, calories: true, proteinG: true, carbsG: true, fatG: true } }),
      prisma.scaleReading.findMany({ where, orderBy: scaleOrder, select: { taken: true, weightLb: true } })
    ]);

  const vitals = measurements.reverse().map(v => ({
    id: v.id, measuredAt: iso(v.measuredAt), bpTime: v.bpTime ?? undefined,
    cuffPulseBpm: v.cuffPulseBpm ?? undefined, bpImported: v.source === 'bp-csv', weightLb: v.weightLb ?? undefined,
    bodyFatPct: v.bodyFatPct ?? undefined, systolicBp: v.systolicBp ?? undefined,
    diastolicBp: v.diastolicBp ?? undefined, sleepHours: v.sleepHours ?? undefined,
    restingHeartRateBpm: v.restingHeartRateBpm ?? undefined, waistIn: v.waistIn ?? undefined,
    dailyNotes: v.dailyNotes ?? undefined
  }));
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: user.timezone, hour: '2-digit', hourCycle: 'h23'
  }).format(now));
  return {
    greeting: hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening',
    source: 'database', account: userId,
    timezone: user.timezone, today: accountDay(user.timezone, now),
    nutritionGoals: goals.map(g => ({ ...g, effectiveFrom: iso(g.effectiveFrom) })),
    metrics: mergeVitals(withScaleWeights(daily.reverse().map(row => ({ ...row, date: iso(row.date) })), scale), vitals),
    vitals,
    ai: assistant ? 'personal' : process.env.OPENAI_API_KEY ? 'server' : 'off',
    meals: meals.map(m => ({
      id: m.id, date: iso(m.loggedAt), meal: m.meal ?? 'Meal', summary: m.summary, portion: m.portion ?? '',
      calories: m.calories, proteinG: m.proteinG, carbsG: m.carbsG, fatG: m.fatG, notes: m.notes ?? ''
    })),
    medications: drugs.map(regimen), supplements: supplements.map(regimen),
    panels: panels.map(p => ({
      id: p.id, panelName: p.panelName, provider: p.provider ?? '', labDate: iso(p.labDate),
      notes: p.notes ?? '', documentId: p.sourceDocumentId ?? undefined,
      results: p.results.map(r => ({
        testName: r.testName, value: r.value, unit: r.unit, status: r.status ?? '',
        referenceRange: r.referenceText ?? (r.referenceLow == null && r.referenceHigh == null ? '' :
          (r.referenceLow ?? '…') + '–' + (r.referenceHigh ?? '…'))
      }))
    })),
    workouts: workouts.map(w => ({
      id: w.id, photoId: w.photo?.id, workoutAt: iso(w.workoutAt), durationMin: w.durationMin, intensity: w.intensity,
      type: w.type, calories: w.calories, recoveryScore: w.recoveryScore, notes: w.notes ?? ''
    })),
    documents: docs.map(d => ({
      id: d.id, downloadable: d.source === 'private-upload', title: d.title, category: d.category.replaceAll('_', ' '), notes: d.notes ?? '',
      fileName: d.fileName, mimeType: d.mimeType, sizeBytes: d.sizeBytes, uploadedAt: iso(d.uploadedAt)
    })),
    imports: imports.map(i => ({
      id: i.id, status: i.status, fileName: i.fileName ?? '', rowsProcessed: i.rowsProcessed,
      completedAt: iso(i.completedAt ?? i.startedAt), importType: i.importType
    })),
    events: events.map(e => ({
      id: e.id, title: e.title, type: e.type.replaceAll('_', ' ').toLowerCase().replace(/^./, c => c.toUpperCase()),
      eventAt: iso(e.eventAt), description: e.description ?? ''
    }))
  };
}
