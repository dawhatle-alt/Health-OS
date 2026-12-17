-- Additive only. Existing document catalog rows have no binary payload.
ALTER TABLE public."NutritionLog" ADD COLUMN "meal" text, ADD COLUMN "portion" text;
ALTER TABLE public."HealthDocument"
  ADD COLUMN "content" bytea,
  ADD COLUMN "workoutId" text REFERENCES public."Workout"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "document_upload_limit" CHECK ("content" IS NULL OR
    (octet_length("content") BETWEEN 1 AND 3000000 AND octet_length("content") = "sizeBytes"));
CREATE UNIQUE INDEX "HealthDocument_workoutId_key" ON public."HealthDocument"("workoutId");
CREATE TABLE public."AssistantConnection" (
  "userId" text PRIMARY KEY REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "encryptedKey" text,
  "quotaDay" text NOT NULL DEFAULT '',
  "requests" integer NOT NULL DEFAULT 0,
  "updatedAt" timestamp(3) NOT NULL
);
ALTER TABLE public."AssistantConnection" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."AssistantConnection" FROM PUBLIC, anon, authenticated;
