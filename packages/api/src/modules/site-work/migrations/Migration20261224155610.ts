import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261224155610 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "site_service" drop constraint if exists "site_service_seller_id_kind_unique";`);
    this.addSql(`create table if not exists "site_job" ("id" text not null, "order_id" text not null, "seller_id" text not null, "customer_id" text not null, "kind" text check ("kind" in ('measuring', 'removal', 'installation', 'repair', 'repaint', 'servicing')) not null, "with_order" boolean not null, "status" text check ("status" in ('asked', 'offered', 'agreed', 'done', 'cancelled')) not null default 'asked', "covers" text not null, "price" integer null, "files" jsonb null, "site_address" text null, "lat" real null, "lng" real null, "wanted_on" text null, "visit_on" text null, "offer_note" text null, "answered_by" text check ("answered_by" in ('buyer', 'admin')) null, "agreed_at" timestamptz null, "done_at" timestamptz null, "done_note" text null, "done_photos" jsonb null, "cancelled_by" text check ("cancelled_by" in ('buyer', 'workshop', 'admin')) null, "cancel_reason" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "site_job_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_site_job_order_id" ON "site_job" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_site_job_seller_id" ON "site_job" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_site_job_customer_id" ON "site_job" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_site_job_deleted_at" ON "site_job" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "site_service" ("id" text not null, "seller_id" text not null, "kind" text check ("kind" in ('measuring', 'removal', 'installation', 'repair', 'repaint', 'servicing')) not null, "is_active" boolean not null default true, "rate_s" integer null, "rate_m" integer null, "rate_l" integer null, "rate_xl" integer null, "note" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "site_service_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_site_service_deleted_at" ON "site_service" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_site_service_seller_id_kind_unique" ON "site_service" ("seller_id", "kind") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "site_job" cascade;`);

    this.addSql(`drop table if exists "site_service" cascade;`);
  }

}
