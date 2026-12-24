import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261224154519 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "job_sheet" ("id" text not null, "order_id" text not null, "version" integer not null, "work" text not null, "materials" text not null, "finish" text not null, "extras" text null, "ready_by" text not null, "files" jsonb null, "price_change" integer not null default 0, "price_reason" text null, "total" integer not null, "deposit_required" integer not null default 0, "status" text check ("status" in ('sent', 'changes', 'agreed', 'replaced')) not null default 'sent', "sent_by" text not null, "answer_note" text null, "answered_by" text check ("answered_by" in ('buyer', 'admin')) null, "answered_by_id" text null, "answered_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "job_sheet_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_job_sheet_order_id" ON "job_sheet" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_job_sheet_deleted_at" ON "job_sheet" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "order_message" ("id" text not null, "order_id" text not null, "sender" text check ("sender" in ('buyer', 'workshop', 'admin')) not null, "sender_id" text not null, "body" text not null, "files" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_message_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_message_order_id" ON "order_message" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_message_deleted_at" ON "order_message" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "video_upload" ("id" text not null, "owner_id" text not null, "bytes" integer not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "video_upload_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_video_upload_owner_id" ON "video_upload" ("owner_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_video_upload_deleted_at" ON "video_upload" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "desk_order" add column if not exists "agreement_required" boolean not null default false;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "job_sheet" cascade;`);

    this.addSql(`drop table if exists "order_message" cascade;`);

    this.addSql(`drop table if exists "video_upload" cascade;`);

    this.addSql(`alter table if exists "desk_order" drop column if exists "agreement_required";`);
  }

}
