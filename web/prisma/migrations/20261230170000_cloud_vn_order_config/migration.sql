-- Extra configuration chosen with a Vietnam VPS order. Existing orders stay on the base plan.
CREATE TABLE "CloudVnOrderConfig" (
    "orderItemId" TEXT NOT NULL,
    "addCpu" INTEGER NOT NULL DEFAULT 0,
    "addRamGb" INTEGER NOT NULL DEFAULT 0,
    "addDiskGb" INTEGER NOT NULL DEFAULT 0,
    "addIp" INTEGER NOT NULL DEFAULT 0,
    "backup" TEXT NOT NULL DEFAULT '',
    "region" TEXT NOT NULL DEFAULT 'auto',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CloudVnOrderConfig_pkey" PRIMARY KEY ("orderItemId")
);

ALTER TABLE "CloudVnOrderConfig" ADD CONSTRAINT "CloudVnOrderConfig_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
