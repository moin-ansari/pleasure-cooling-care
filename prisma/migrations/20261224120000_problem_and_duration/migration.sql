-- What the customer says is wrong, and how long each service usually takes (0 = not shown).
ALTER TABLE "bookings" ADD COLUMN     "problem" TEXT;
ALTER TABLE "services" ADD COLUMN     "durationMinutes" INTEGER NOT NULL DEFAULT 0;
