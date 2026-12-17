-- Oura OAuth connection (one per user). Applied to Supabase as migration add_oura_connection.
-- Generated with: prisma migrate diff (schema before -> after). RLS on with no policies, so only the
-- server's database role (which Prisma uses) can read it; the Supabase anon/public API cannot.

-- CreateTable
CREATE TABLE "OuraConnection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "ouraUserId" TEXT,
    "accessTokenEncrypted" TEXT NOT NULL,
    "refreshTokenEncrypted" TEXT NOT NULL,
    "accessTokenExpiresAt" TIMESTAMP(3) NOT NULL,
    "scopes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "backfillEarliestDate" TIMESTAMP(3),
    "backfillCursor" TIMESTAMP(3),
    "backfillCompletedAt" TIMESTAMP(3),
    "lastSyncAt" TIMESTAMP(3),
    "lastSyncError" TEXT,
    "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OuraConnection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OuraConnection_userId_key" ON "OuraConnection"("userId");

-- AddForeignKey
ALTER TABLE "OuraConnection" ADD CONSTRAINT "OuraConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Enable row level security like every other table.
ALTER TABLE "OuraConnection" ENABLE ROW LEVEL SECURITY;
