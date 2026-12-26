-- Hosting is an outer CloudOps family. Existing VPS and Dedicated rows stay unchanged.

ALTER TYPE "CloudProductFamily" ADD VALUE IF NOT EXISTS 'HOSTING';
ALTER TYPE "CloudResourceKind" ADD VALUE IF NOT EXISTS 'HOSTING';
