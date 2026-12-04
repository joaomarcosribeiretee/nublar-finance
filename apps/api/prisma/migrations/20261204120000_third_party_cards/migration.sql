-- CreateEnum
CREATE TYPE "CardOwnership" AS ENUM ('OWN', 'THIRD_PARTY');

-- AlterTable
ALTER TABLE "CreditCard" ADD COLUMN     "ownership" "CardOwnership" NOT NULL DEFAULT 'OWN',
ADD COLUMN     "ownerName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "monthlyCap" BIGINT;
