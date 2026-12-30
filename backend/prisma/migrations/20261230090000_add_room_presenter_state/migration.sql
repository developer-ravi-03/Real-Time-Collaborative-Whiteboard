-- Persist the single active room presenter and their last presented page.
ALTER TABLE "rooms"
  ADD COLUMN "presenterUserId" TEXT,
  ADD COLUMN "presenterBoardId" TEXT,
  ADD COLUMN "presenterPageId" TEXT;

ALTER TABLE "rooms"
  ADD CONSTRAINT "rooms_presenterUserId_fkey"
  FOREIGN KEY ("presenterUserId")
  REFERENCES "users"("id")
  ON DELETE SET NULL
  ON UPDATE CASCADE;
