import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261223093113 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "quote_invite" drop constraint if exists "quote_invite_request_id_seller_id_unique";`);
    this.addSql(`alter table if exists "metal_quote" drop constraint if exists "metal_quote_request_id_seller_id_unique";`);
    this.addSql(`create table if not exists "metal_quote" ("id" text not null, "request_id" text not null, "seller_id" text not null, "lines" jsonb not null, "total" integer not null, "deposit_percent" integer not null default 50, "size_class" text check ("size_class" in ('S', 'M', 'L', 'XL')) not null default 'L', "lead_time_days" integer not null, "warranty_days" integer not null default 30, "includes_delivery" boolean not null default false, "valid_until" timestamptz not null, "notes" text null, "status" text check ("status" in ('sent', 'accepted', 'declined', 'withdrawn')) not null default 'sent', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "metal_quote_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_metal_quote_seller_id" ON "metal_quote" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_metal_quote_deleted_at" ON "metal_quote" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_metal_quote_request_id_seller_id_unique" ON "metal_quote" ("request_id", "seller_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "quote_invite" ("id" text not null, "request_id" text not null, "seller_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "quote_invite_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_invite_seller_id" ON "quote_invite" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_invite_deleted_at" ON "quote_invite" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_quote_invite_request_id_seller_id_unique" ON "quote_invite" ("request_id", "seller_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "quote_message" ("id" text not null, "request_id" text not null, "seller_id" text not null, "sender" text check ("sender" in ('buyer', 'workshop')) not null, "body" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "quote_message_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_message_request_id" ON "quote_message" ("request_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_message_deleted_at" ON "quote_message" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "quote_milestone" ("id" text not null, "quote_id" text not null, "order_id" text not null, "position" integer not null, "name" text not null, "amount" integer not null default 0, "due_on" timestamptz null, "done_at" timestamptz null, "photos" jsonb null, "note" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "quote_milestone_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_milestone_quote_id" ON "quote_milestone" ("quote_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_milestone_order_id" ON "quote_milestone" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_milestone_deleted_at" ON "quote_milestone" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "quote_request" ("id" text not null, "display_id" serial, "customer_id" text not null, "buyer_name" text not null, "buyer_phone" text not null, "category" text not null, "item_type" text not null, "description" text not null, "width_mm" integer null, "height_mm" integer null, "quantity" integer not null default 1, "material" text not null, "gauge" text null, "finish" text null, "photos" jsonb null, "site_address" text not null, "lat" real null, "lng" real null, "needed_by" timestamptz null, "status" text check ("status" in ('open', 'accepted', 'cancelled')) not null default 'open', "accepted_quote_id" text null, "order_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "quote_request_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_request_customer_id" ON "quote_request" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_request_deleted_at" ON "quote_request" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "metal_quote" cascade;`);

    this.addSql(`drop table if exists "quote_invite" cascade;`);

    this.addSql(`drop table if exists "quote_message" cascade;`);

    this.addSql(`drop table if exists "quote_milestone" cascade;`);

    this.addSql(`drop table if exists "quote_request" cascade;`);
  }

}
