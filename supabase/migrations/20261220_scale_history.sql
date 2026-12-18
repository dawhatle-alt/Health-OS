CREATE TABLE public."ScaleReading" (
  "userId" text NOT NULL REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "taken" text NOT NULL CHECK ("taken" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]$'),
  "source" text NOT NULL CHECK ("source" IN ('csv','manual')),
  "fingerprint" text NOT NULL CHECK ("fingerprint" ~ '^[a-f0-9]{64}$'),
  "completeness" integer NOT NULL CHECK ("completeness" BETWEEN 1 AND 14),
  "weightLb" double precision NOT NULL CHECK ("weightLb" > 0 AND "weightLb" <= 2000),
  "bmi" double precision CHECK ("bmi" >= 0 AND "bmi" <= 300),
  "bodyFatPct" double precision CHECK ("bodyFatPct" >= 0 AND "bodyFatPct" <= 100),
  "fatFreeLb" double precision CHECK ("fatFreeLb" >= 0 AND "fatFreeLb" <= 2000),
  "subcutaneousFatPct" double precision CHECK ("subcutaneousFatPct" >= 0 AND "subcutaneousFatPct" <= 100),
  "visceralFat" double precision CHECK ("visceralFat" >= 0 AND "visceralFat" <= 500),
  "waterPct" double precision CHECK ("waterPct" >= 0 AND "waterPct" <= 100),
  "skeletalMusclePct" double precision CHECK ("skeletalMusclePct" >= 0 AND "skeletalMusclePct" <= 100),
  "muscleLb" double precision CHECK ("muscleLb" >= 0 AND "muscleLb" <= 2000),
  "boneLb" double precision CHECK ("boneLb" >= 0 AND "boneLb" <= 2000),
  "proteinPct" double precision CHECK ("proteinPct" >= 0 AND "proteinPct" <= 100),
  "bmrKcal" double precision CHECK ("bmrKcal" >= 0 AND "bmrKcal" <= 50000),
  "metabolicAge" double precision CHECK ("metabolicAge" >= 0 AND "metabolicAge" <= 200),
  "pulseBpm" double precision CHECK ("pulseBpm" >= 0 AND "pulseBpm" <= 400),
  PRIMARY KEY ("userId", "fingerprint")
);
CREATE INDEX "ScaleReading_userId_taken_idx" ON public."ScaleReading" ("userId", "taken");
ALTER TABLE public."ScaleReading" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."ScaleReading" FROM PUBLIC, anon, authenticated;
