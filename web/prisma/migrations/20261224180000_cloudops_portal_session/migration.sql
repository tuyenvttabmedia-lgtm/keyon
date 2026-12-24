-- CreateTable
CREATE TABLE "CloudPortalTicket" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CloudPortalTicket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CloudPortalTicket_codeHash_key" ON "CloudPortalTicket"("codeHash");

-- CreateIndex
CREATE INDEX "CloudPortalTicket_userId_expiresAt_idx" ON "CloudPortalTicket"("userId", "expiresAt");

-- AddForeignKey
ALTER TABLE "CloudPortalTicket" ADD CONSTRAINT "CloudPortalTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
