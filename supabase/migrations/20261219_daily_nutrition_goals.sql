-- Goals take effect on the account's calendar date and carry forward until edited.
CREATE TABLE public."NutritionGoal" (
  "userId" text NOT NULL REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "effectiveFrom" date NOT NULL,
  "calories" integer CHECK ("calories" BETWEEN 1 AND 1000000),
  "proteinG" double precision CHECK ("proteinG" BETWEEN 0.01 AND 100000),
  "carbsG" double precision CHECK ("carbsG" BETWEEN 0.01 AND 100000),
  "fatG" double precision CHECK ("fatG" BETWEEN 0.01 AND 100000),
  PRIMARY KEY ("userId", "effectiveFrom")
);
ALTER TABLE public."NutritionGoal" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."NutritionGoal" FROM PUBLIC, anon, authenticated;
