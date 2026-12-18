BEGIN;

ALTER TABLE "RouteSegment" ADD COLUMN "segmentId" UUID NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX "RouteSegment_segmentId_key" ON "RouteSegment"("segmentId");

COMMIT;
