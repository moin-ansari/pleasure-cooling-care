-- The customer heard the cost and said no: only the visit fee is paid and no guarantee starts.
ALTER TABLE "bookings" ADD COLUMN     "repairDeclined" BOOLEAN NOT NULL DEFAULT false;
