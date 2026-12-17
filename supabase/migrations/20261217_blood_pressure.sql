-- measuredAt stays at the calendar-day anchor used by other vitals.
-- The monitor supplies local wall time to the minute, with no UTC offset.
ALTER TABLE public."VitalMeasurement"
  ADD COLUMN "bpTime" text,
  ADD COLUMN "cuffPulseBpm" integer,
  ADD COLUMN "bpOriginalKey" text,
  ADD CONSTRAINT "bp_clock_format" CHECK ("bpTime" IS NULL OR "bpTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  ADD CONSTRAINT "bp_pulse_positive" CHECK ("cuffPulseBpm" IS NULL OR "cuffPulseBpm" > 0);
CREATE UNIQUE INDEX "VitalMeasurement_userId_bpOriginalKey_key"
  ON public."VitalMeasurement" ("userId", "bpOriginalKey");
