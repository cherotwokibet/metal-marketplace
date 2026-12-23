import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261223093112 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "offer_pricing" drop constraint if exists "offer_pricing_offer_id_unique";`);
    this.addSql(`create table if not exists "offer_pricing" ("id" text not null, "offer_id" text not null, "seller_id" text not null, "mode" text check ("mode" in ('fixed', 'per_sqft', 'per_metre')) not null default 'fixed', "rate" integer not null, "min_charge" integer not null default 0, "min_width_mm" integer null, "max_width_mm" integer null, "min_height_mm" integer null, "max_height_mm" integer null, "size_class" text check ("size_class" in ('S', 'M', 'L', 'XL')) not null default 'M', "lead_time_days" integer not null default 3, "material" text null, "gauge" text null, "finish" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "offer_pricing_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_offer_pricing_offer_id_unique" ON "offer_pricing" ("offer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_offer_pricing_seller_id" ON "offer_pricing" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_offer_pricing_deleted_at" ON "offer_pricing" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "offer_pricing" cascade;`);
  }

}
