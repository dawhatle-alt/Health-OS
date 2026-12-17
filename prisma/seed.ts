import { PrismaClient, SourceType, DocumentCategory, HealthEventType } from '@prisma/client';
import {
  bloodPressureReadings,
  dailyMetrics,
  documents,
  events,
  imports,
  labPanels,
  medications,
  supplements,
  vitals,
  workouts
} from '../src/lib/demo-data';
import { deterministicInsights } from '../src/lib/insights';

const prisma = new PrismaClient();

const asDate = (value: string) => new Date(`${value}T12:00:00.000Z`);

const categoryMap: Record<string, DocumentCategory> = {
  Bloodwork: DocumentCategory.BLOODWORK,
  Insurance: DocumentCategory.INSURANCE,
  'Doctor visit': DocumentCategory.DOCTOR_VISIT,
  Scan: DocumentCategory.SCAN,
  'Oura export': DocumentCategory.OURA_EXPORT,
  Nutrition: DocumentCategory.NUTRITION,
  Medication: DocumentCategory.MEDICATION,
  Other: DocumentCategory.OTHER
};

const eventTypeMap: Record<string, HealthEventType> = {
  'Lab panel': HealthEventType.LAB_PANEL,
  Vital: HealthEventType.VITAL,
  'Medication start': HealthEventType.MEDICATION_START,
  'Medication stop': HealthEventType.MEDICATION_STOP,
  'Supplement start': HealthEventType.SUPPLEMENT_START,
  'Supplement stop': HealthEventType.SUPPLEMENT_STOP,
  Workout: HealthEventType.WORKOUT,
  Symptom: HealthEventType.SYMPTOM,
  'Doctor visit': HealthEventType.DOCTOR_VISIT,
  Document: HealthEventType.DOCUMENT,
  Note: HealthEventType.NOTE
};

async function main() {
  const user = await prisma.user.upsert({
    where: { email: 'demo@health-os.local' },
    update: {},
    create: {
      email: 'demo@health-os.local',
      name: 'Demo User',
      timezone: 'America/Chicago'
    }
  });

  await prisma.$transaction([
    prisma.sourceReference.deleteMany({ where: { userId: user.id } }),
    prisma.dataImport.deleteMany({ where: { userId: user.id } }),
    prisma.insight.deleteMany({ where: { userId: user.id } }),
    prisma.nutritionLog.deleteMany({ where: { userId: user.id } }),
    prisma.symptomLog.deleteMany({ where: { userId: user.id } }),
    prisma.healthEvent.deleteMany({ where: { userId: user.id } }),
    prisma.workout.deleteMany({ where: { userId: user.id } }),
    prisma.supplement.deleteMany({ where: { userId: user.id } }),
    prisma.medication.deleteMany({ where: { userId: user.id } }),
    prisma.vitalMeasurement.deleteMany({ where: { userId: user.id } }),
    prisma.labResult.deleteMany({ where: { panel: { userId: user.id } } }),
    prisma.labPanel.deleteMany({ where: { userId: user.id } }),
    prisma.healthDocument.deleteMany({ where: { userId: user.id } }),
    prisma.ouraDailySummary.deleteMany({ where: { userId: user.id } }),
    prisma.healthMetricDaily.deleteMany({ where: { userId: user.id } })
  ]);

  await prisma.healthMetricDaily.createMany({
    data: dailyMetrics.map((metric) => ({
      userId: user.id,
      date: asDate(metric.date),
      sleepScore: metric.sleepScore,
      readinessScore: metric.readinessScore,
      activityScore: metric.activityScore,
      hrvMs: metric.hrvMs,
      restingHeartRateBpm: metric.restingHeartRateBpm,
      respiratoryRate: metric.respiratoryRate,
      temperatureDeviation: metric.temperatureDeviation,
      stressScore: metric.stressScore,
      steps: metric.steps,
      caloriesActive: metric.caloriesActive,
      sleepHours: metric.sleepHours,
      weightLb: metric.weightLb,
      systolicBp: metric.systolicBp,
      diastolicBp: metric.diastolicBp,
      source: 'demo-seed',
      sourceType: SourceType.IMPORT
    }))
  });

  await prisma.ouraDailySummary.createMany({
    data: dailyMetrics.map((metric) => ({
      userId: user.id,
      date: asDate(metric.date),
      sleepScore: metric.sleepScore,
      readinessScore: metric.readinessScore,
      activityScore: metric.activityScore,
      hrvMs: metric.hrvMs,
      restingHeartRateBpm: metric.restingHeartRateBpm,
      respiratoryRate: metric.respiratoryRate,
      temperatureDeviation: metric.temperatureDeviation,
      stressScore: metric.stressScore,
      workoutCount: workouts.filter((workout) => workout.workoutAt === metric.date).length,
      rawPayload: metric,
      source: 'demo-oura-export',
      sourceType: SourceType.IMPORT
    }))
  });

  const documentByTitle = new Map<string, string>();
  for (const document of documents) {
    const created = await prisma.healthDocument.create({
      data: {
        userId: user.id,
        title: document.title,
        category: categoryMap[document.category] ?? DocumentCategory.OTHER,
        fileName: document.fileName,
        mimeType: document.mimeType,
        storagePath: `demo/${document.fileName}`,
        sizeBytes: document.sizeBytes,
        uploadedAt: asDate(document.uploadedAt),
        notes: document.notes
      }
    });
    documentByTitle.set(document.title, created.id);
  }

  for (const panel of labPanels) {
    await prisma.labPanel.create({
      data: {
        userId: user.id,
        panelName: panel.panelName,
        labDate: asDate(panel.labDate),
        provider: panel.provider,
        notes: panel.notes,
        sourceDocumentId: panel.id === 'panel-2026-06' ? documentByTitle.get('Advanced Lipids + Hormones PDF') : undefined,
        results: {
          create: panel.results.map((result) => ({
            testName: result.testName,
            value: result.value,
            unit: result.unit,
            referenceText: result.referenceRange,
            status: result.status,
            source: 'demo-seed'
          }))
        }
      }
    });
  }

  await prisma.vitalMeasurement.createMany({
    data: [...vitals, ...bloodPressureReadings].map((vital) => ({
      userId: user.id,
      measuredAt: asDate(vital.measuredAt),
      weightLb: vital.weightLb,
      bodyFatPct: vital.bodyFatPct,
      systolicBp: vital.systolicBp,
      diastolicBp: vital.diastolicBp,
      restingHeartRateBpm: vital.restingHeartRateBpm,
      waistIn: vital.waistIn,
      sleepHours: vital.sleepHours,
      dailyNotes: vital.dailyNotes
    }))
  });

  await prisma.medication.createMany({
    data: medications.map((item) => ({
      userId: user.id,
      name: item.name,
      dosage: item.dosage,
      frequency: item.frequency,
      startDate: asDate(item.startDate),
      endDate: item.endDate ? asDate(item.endDate) : undefined,
      purpose: item.purpose,
      sideEffects: item.sideEffects,
      notes: item.notes
    }))
  });

  await prisma.supplement.createMany({
    data: supplements.map((item) => ({
      userId: user.id,
      name: item.name,
      dosage: item.dosage,
      frequency: item.frequency,
      startDate: asDate(item.startDate),
      endDate: item.endDate ? asDate(item.endDate) : undefined,
      purpose: item.purpose,
      sideEffects: item.sideEffects,
      notes: item.notes
    }))
  });

  await prisma.workout.createMany({
    data: workouts.map((workout) => ({
      userId: user.id,
      workoutAt: asDate(workout.workoutAt),
      type: workout.type,
      durationMin: workout.durationMin,
      intensity: workout.intensity,
      calories: workout.calories,
      recoveryScore: workout.recoveryScore,
      notes: workout.notes
    }))
  });

  await prisma.healthEvent.createMany({
    data: events.map((event) => ({
      userId: user.id,
      eventAt: asDate(event.eventAt),
      type: eventTypeMap[event.type] ?? HealthEventType.NOTE,
      title: event.title,
      description: event.description
    }))
  });

  await prisma.dataImport.createMany({
    data: imports.map((item) => ({
      userId: user.id,
      importType: item.importType,
      fileName: item.fileName,
      status: item.status,
      rowsProcessed: item.rowsProcessed,
      completedAt: asDate(item.completedAt)
    }))
  });

  await prisma.insight.createMany({
    data: deterministicInsights(dailyMetrics).map((insight) => ({
      userId: user.id,
      title: insight.title,
      summary: insight.summary,
      severity: insight.severity,
      ruleId: insight.ruleId,
      sourceRecordIds: insight.sources.map((source) => source.href)
    }))
  });

  await prisma.symptomLog.createMany({
    data: [
      {
        userId: user.id,
        loggedAt: asDate('2026-06-29'),
        symptom: 'Afternoon fatigue',
        severity: 3,
        notes: 'Occurred after two nights below sleep baseline.'
      },
      {
        userId: user.id,
        loggedAt: asDate('2026-07-03'),
        symptom: 'Mild headache',
        severity: 2,
        notes: 'Resolved after hydration and meal.'
      }
    ]
  });

  await prisma.nutritionLog.createMany({
    data: [
      {
        userId: user.id,
        loggedAt: asDate('2026-07-04'),
        summary: 'Higher sodium holiday meal',
        calories: 2650,
        proteinG: 165,
        carbsG: 240,
        fatG: 90,
        notes: 'Use as context for BP and next-day readiness.'
      },
      {
        userId: user.id,
        loggedAt: asDate('2026-07-07'),
        summary: 'High fiber, lower saturated fat day',
        calories: 2200,
        proteinG: 178,
        carbsG: 185,
        fatG: 72,
        notes: 'Aligned with lipid-focused nutrition plan.'
      }
    ]
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
