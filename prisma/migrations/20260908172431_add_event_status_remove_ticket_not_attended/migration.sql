-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('POSTPONED', 'CANCELLED', 'NOT_ATTENDED');

-- AlterTable: add the new, independent "event status" column
ALTER TABLE "Event" ADD COLUMN "eventStatus" "EventStatus";

-- Data migration: fold the old TicketStatus.NOT_ATTENDED value into the new
-- column before the TicketStatus enum is narrowed below.
UPDATE "Event" SET "eventStatus" = 'NOT_ATTENDED' WHERE "ticketStatus" = 'NOT_ATTENDED';
UPDATE "Event" SET "ticketStatus" = 'PURCHASED' WHERE "ticketStatus" = 'NOT_ATTENDED';

-- AlterEnum: PostgreSQL can't drop an enum value directly, so recreate the
-- type without NOT_ATTENDED and swap it in.
CREATE TYPE "TicketStatus_new" AS ENUM ('PURCHASED', 'APPLIED', 'NOT_PURCHASED', 'LOST');
ALTER TABLE "Event" ALTER COLUMN "ticketStatus" DROP DEFAULT;
ALTER TABLE "Event" ALTER COLUMN "ticketStatus" TYPE "TicketStatus_new" USING ("ticketStatus"::text::"TicketStatus_new");
ALTER TABLE "Event" ALTER COLUMN "ticketStatus" SET DEFAULT 'NOT_PURCHASED';
DROP TYPE "TicketStatus";
ALTER TYPE "TicketStatus_new" RENAME TO "TicketStatus";
