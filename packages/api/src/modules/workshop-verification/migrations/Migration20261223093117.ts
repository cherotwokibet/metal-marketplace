import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261223093117 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "workshop_profile" drop constraint if exists "workshop_profile_seller_id_unique";`);
    this.addSql(`create table if not exists "workshop_profile" ("id" text not null, "seller_id" text not null, "is_anchor" boolean not null default false, "owner_name" text null, "owner_id_number" text null, "kra_pin" text null, "is_vat_registered" boolean not null default false, "documents" jsonb null, "phone" text null, "till_number" text null, "address" text null, "opening_hours" text null, "lat" real null, "lng" real null, "categories" jsonb null, "work_photos" jsonb null, "visit_date" timestamptz null, "visit_note" text null, "verified_at" timestamptz null, "verified_by" text null, "trial_ends_at" timestamptz null, "trial_order_limit" integer null, "commission_catalogue_bps" integer not null default 1000, "commission_custom_bps" integer not null default 700, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "workshop_profile_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_workshop_profile_seller_id_unique" ON "workshop_profile" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_workshop_profile_deleted_at" ON "workshop_profile" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "workshop_profile" cascade;`);
  }

}
