-- Made-up development prices are gone for good
DELETE FROM "store_products" WHERE "source" = 'sample';

-- One row for each time an area's prices were fetched
ALTER TABLE "price_refreshes" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'area',
ADD COLUMN "keys" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "missing" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "heartbeat_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Every paid Apify run, counted before it starts
CREATE TABLE "apify_runs" (
    "id" UUID NOT NULL,
    "refresh_id" UUID NOT NULL,
    "pass" INTEGER NOT NULL,
    "terms" TEXT[],
    "run_id" TEXT,
    "max_usd" DOUBLE PRECISION NOT NULL,
    "cost_usd" DOUBLE PRECISION,
    "results" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "apify_runs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "apify_runs_refresh_id_idx" ON "apify_runs"("refresh_id");
CREATE INDEX "apify_runs_started_at_idx" ON "apify_runs"("started_at");
ALTER TABLE "apify_runs" ADD CONSTRAINT "apify_runs_refresh_id_fkey" FOREIGN KEY ("refresh_id") REFERENCES "price_refreshes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Which prices a week was last shown with, to say why its total changed
ALTER TABLE "week_plans" ADD COLUMN "priced" JSONB NOT NULL DEFAULT '{}';
