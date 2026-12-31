-- CreateTable
CREATE TABLE "households" (
    "id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "area_name" TEXT,
    "answers" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "households_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingredients" (
    "key" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ingredients_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "recipes" (
    "id" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recipes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_variants" (
    "id" UUID NOT NULL,
    "recipe_id" TEXT NOT NULL,
    "need_key" TEXT NOT NULL,
    "data" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recipe_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_products" (
    "id" UUID NOT NULL,
    "store" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "grams" DOUBLE PRECISION NOT NULL,
    "ingredient_key" TEXT NOT NULL,
    "source" TEXT NOT NULL,

    CONSTRAINT "store_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_prices" (
    "id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "zone" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "in_stock" BOOLEAN NOT NULL DEFAULT true,
    "seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_refreshes" (
    "id" UUID NOT NULL,
    "store" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "note" TEXT,
    "prices" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "price_refreshes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "week_plans" (
    "id" UUID NOT NULL,
    "household_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "week_start" DATE NOT NULL,
    "answers" JSONB NOT NULL,
    "meals" JSONB NOT NULL,
    "budget" INTEGER NOT NULL,
    "minimum" INTEGER NOT NULL,
    "maximum" INTEGER NOT NULL,
    "grocery" JSONB NOT NULL DEFAULT '{}',
    "stock" JSONB NOT NULL DEFAULT '{}',
    "history" JSONB NOT NULL DEFAULT '[]',
    "revision" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "week_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "word_meanings" (
    "field" TEXT NOT NULL,
    "word" TEXT NOT NULL,
    "ids" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "word_meanings_pkey" PRIMARY KEY ("field","word")
);

-- CreateIndex
CREATE UNIQUE INDEX "households_token_hash_key" ON "households"("token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "recipe_variants_recipe_id_need_key_key" ON "recipe_variants"("recipe_id", "need_key");

-- CreateIndex
CREATE UNIQUE INDEX "store_products_store_sku_ingredient_key_key" ON "store_products"("store", "sku", "ingredient_key");

-- CreateIndex
CREATE INDEX "product_prices_product_id_zone_seen_at_idx" ON "product_prices"("product_id", "zone", "seen_at" DESC);

-- CreateIndex
CREATE INDEX "price_refreshes_store_zone_started_at_idx" ON "price_refreshes"("store", "zone", "started_at" DESC);

-- CreateIndex
CREATE INDEX "week_plans_household_id_status_idx" ON "week_plans"("household_id", "status");

-- AddForeignKey
ALTER TABLE "recipe_variants" ADD CONSTRAINT "recipe_variants_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "store_products" ADD CONSTRAINT "store_products_ingredient_key_fkey" FOREIGN KEY ("ingredient_key") REFERENCES "ingredients"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_prices" ADD CONSTRAINT "product_prices_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "store_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "week_plans" ADD CONSTRAINT "week_plans_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
