import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261223094238 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "desk_order" drop constraint if exists "desk_order_order_id_unique";`);
    this.addSql(`create table if not exists "delivery_zone" ("id" text not null, "name" text not null, "areas" text null, "kind" text check ("kind" in ('delivery', 'courier')) not null default 'delivery', "rate_s" integer null, "rate_m" integer null, "rate_l" integer null, "rate_xl" integer null, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "delivery_zone_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_delivery_zone_deleted_at" ON "delivery_zone" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "desk_event" ("id" text not null, "order_id" text not null, "from_status" text null, "to_status" text not null, "actor" text check ("actor" in ('buyer', 'workshop', 'admin')) not null, "actor_id" text not null, "note" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "desk_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_desk_event_order_id" ON "desk_event" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_desk_event_deleted_at" ON "desk_event" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "desk_order" ("id" text not null, "order_id" text not null, "placement_key" text not null, "display_no" integer not null, "seller_id" text not null, "customer_id" text not null, "buyer_name" text not null, "buyer_phone" text not null, "kind" text check ("kind" in ('catalogue', 'custom')) not null default 'catalogue', "quote_id" text null, "status" text check ("status" in ('placed', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'completed', 'cancelled', 'delivery_failed')) not null default 'placed', "items_total" integer not null, "delivery_fee" integer not null default 0, "delivery_fee_pending" boolean not null default false, "total" integer not null, "deposit_required" integer not null default 0, "method" text check ("method" in ('pickup', 'delivery', 'courier')) not null, "size_class" text check ("size_class" in ('S', 'M', 'L', 'XL')) not null, "zone_id" text null, "site_address" text null, "lat" real null, "lng" real null, "buyer_note" text null, "code" text not null, "code_attempts" integer not null default 0, "rider_name" text null, "rider_phone" text null, "proof_photo_url" text null, "confirmed_by" text null, "confirmed_at" timestamptz null, "confirmation_note" text null, "completed_at" timestamptz null, "warranty_until" timestamptz null, "warranty_days" integer not null default 30, "cancel_reason" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "desk_order_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_desk_order_order_id_unique" ON "desk_order" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_desk_order_placement_key" ON "desk_order" ("placement_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_desk_order_seller_id" ON "desk_order" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_desk_order_customer_id" ON "desk_order" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_desk_order_status" ON "desk_order" ("status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_desk_order_deleted_at" ON "desk_order" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "order_dispute" ("id" text not null, "order_id" text not null, "seller_id" text not null, "customer_id" text not null, "reason" text not null, "photos" jsonb null, "workshop_reply" text null, "workshop_replied_at" timestamptz null, "status" text check ("status" in ('open', 'resolved')) not null default 'open', "resolution" text null, "resolved_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_dispute_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_dispute_order_id" ON "order_dispute" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_dispute_seller_id" ON "order_dispute" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_dispute_deleted_at" ON "order_dispute" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "delivery_zone" cascade;`);

    this.addSql(`drop table if exists "desk_event" cascade;`);

    this.addSql(`drop table if exists "desk_order" cascade;`);

    this.addSql(`drop table if exists "order_dispute" cascade;`);
  }

}
