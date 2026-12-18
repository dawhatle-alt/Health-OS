-- Private server-side storage. No rows are created by this migration.
CREATE TABLE public."GeneticReport" (
  "id" text PRIMARY KEY,
  "userId" text NOT NULL REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "fingerprint" text NOT NULL,
  "encryptedData" text NOT NULL,
  "encryptedPdf" text,
  "revision" integer NOT NULL DEFAULT 1,
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GeneticReport_size" CHECK (octet_length("encryptedData") <= 2000000
    AND ("encryptedPdf" IS NULL OR octet_length("encryptedPdf") <= 4100000))
);
ALTER TABLE public."GeneticReport" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."GeneticReport" FROM PUBLIC, anon, authenticated;
CREATE UNIQUE INDEX "GeneticReport_userId_fingerprint_key" ON public."GeneticReport" ("userId", "fingerprint");
