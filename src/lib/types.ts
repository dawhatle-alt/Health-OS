export type DailyMetric = {
  id: string;
  date: string;
  sleepScore: number;
  readinessScore: number;
  activityScore: number;
  hrvMs: number;
  restingHeartRateBpm: number;
  respiratoryRate: number;
  temperatureDeviation: number;
  stressScore: number;
  steps: number;
  caloriesActive: number;
  sleepHours: number;
  weightLb?: number;
  systolicBp?: number;
  diastolicBp?: number;
};

export type LabResult = {
  testName: string;
  value: number;
  unit: string;
  referenceRange: string;
  status: 'optimal' | 'watch' | 'high' | 'low';
};

export type LabPanel = {
  id: string;
  panelName: string;
  labDate: string;
  provider: string;
  notes: string;
  results: LabResult[];
};

export type VitalMeasurement = {
  id: string;
  measuredAt: string;
  bpTime?: string;
  cuffPulseBpm?: number;
  bpImported?: boolean;
  weightLb?: number;
  bodyFatPct?: number;
  systolicBp?: number;
  diastolicBp?: number;
  restingHeartRateBpm?: number;
  waistIn?: number;
  sleepHours?: number;
  dailyNotes?: string;
};

export type ProtocolItem = {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  startDate: string;
  endDate?: string;
  purpose: string;
  sideEffects?: string;
  notes: string;
};

export type Workout = {
  id: string;
  workoutAt: string;
  type: string;
  durationMin: number;
  intensity: 'Low' | 'Moderate' | 'High';
  calories: number;
  recoveryScore: number;
  notes: string;
};

export type HealthDocument = {
  id: string;
  title: string;
  category: string;
  fileName: string;
  downloadable?: boolean;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  notes: string;
};

export type HealthEvent = {
  id: string;
  eventAt: string;
  type: string;
  title: string;
  description: string;
};

export type Insight = {
  id: string;
  title: string;
  summary: string;
  severity: 'info' | 'watch' | 'positive';
  ruleId: string;
  sources: { label: string; href: string }[];
};

export type DataImport = {
  id: string;
  importType: string;
  fileName: string;
  status: 'Completed' | 'Needs review' | 'Failed';
  rowsProcessed: number;
  completedAt: string;
};
