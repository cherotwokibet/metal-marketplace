import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261223093118 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "alert_log" ("id" text not null, "to" text not null, "template" text not null, "channel" text check ("channel" in ('whatsapp', 'sms', 'none')) not null, "body" text not null, "status" text check ("status" in ('sent', 'failed', 'not_configured')) not null, "error" text null, "reference" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "alert_log_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_alert_log_reference" ON "alert_log" ("reference") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_alert_log_deleted_at" ON "alert_log" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "alert_log" cascade;`);
  }

}
