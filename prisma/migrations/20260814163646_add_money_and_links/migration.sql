-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "companions" JSONB,
ADD COLUMN     "links" JSONB,
ADD COLUMN     "ticketCount" INTEGER,
ADD COLUMN     "totalAmount" INTEGER;
