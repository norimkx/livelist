-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('PURCHASED', 'APPLIED', 'NOT_PURCHASED', 'LOST');

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "eventDate" TIMESTAMP(3) NOT NULL,
    "openTime" TEXT,
    "startTime" TEXT,
    "endTime" TEXT,
    "isOvernightEnd" BOOLEAN NOT NULL DEFAULT false,
    "venue" TEXT NOT NULL,
    "artists" TEXT[],
    "ticketStatus" "TicketStatus" NOT NULL DEFAULT 'NOT_PURCHASED',
    "companions" TEXT[],
    "memo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Event_eventDate_idx" ON "Event"("eventDate");

-- CreateIndex
CREATE INDEX "Event_venue_idx" ON "Event"("venue");
