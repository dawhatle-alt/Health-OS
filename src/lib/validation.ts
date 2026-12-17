import { z } from 'zod';

export const ouraDailyImportSchema = z.object({
  date: z.string().min(8),
  sleepHours: z.coerce.number().min(0).max(24).optional(),
  sleepScore: z.coerce.number().int().min(0).max(100).optional(),
  readinessScore: z.coerce.number().int().min(0).max(100).optional(),
  activityScore: z.coerce.number().int().min(0).max(100).optional(),
  hrvMs: z.coerce.number().positive().optional(),
  restingHeartRateBpm: z.coerce.number().positive().optional(),
  respiratoryRate: z.coerce.number().positive().optional(),
  temperatureDeviation: z.coerce.number().optional(),
  stressScore: z.coerce.number().int().min(0).max(100).optional()
});

export const uploadMetadataSchema = z.object({
  title: z.string().min(2),
  category: z.enum([
    'bloodwork',
    'insurance',
    'doctor_visit',
    'scan',
    'oura_export',
    'nutrition',
    'medication',
    'other'
  ]),
  fileName: z.string().min(1),
  mimeType: z.enum(['application/pdf', 'text/csv', 'image/png', 'image/jpeg']),
  sizeBytes: z.coerce.number().int().positive().max(25 * 1024 * 1024),
  notes: z.string().optional()
});

export const manualLabResultSchema = z.object({
  testName: z.string().min(1),
  value: z.coerce.number(),
  unit: z.string().min(1),
  referenceRange: z.string().optional(),
  status: z.enum(['optimal', 'watch', 'high', 'low']).optional(),
  labDate: z.string().min(8),
  notes: z.string().optional()
});
