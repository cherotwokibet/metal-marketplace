import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261223093114 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "payment_record" drop constraint if exists "payment_record_mpesa_code_unique";`);
    this.addSql(`alter table if exists "commission_entry" drop constraint if exists "commission_entry_order_id_unique";`);
    this.addSql(`create table if not exists "commission_entry" ("id" text not null, "order_id" text not null, "seller_id" text not null, "base_amount" integer not null, "rate_bps" integer not null, "amount" integer not null, "invoice_month" text not null, "status" text check ("status" in ('due', 'invoiced', 'paid')) not null default 'due', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "commission_entry_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_commission_entry_order_id_unique" ON "commission_entry" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_entry_seller_id" ON "commission_entry" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_entry_invoice_month" ON "commission_entry" ("invoice_month") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_entry_deleted_at" ON "commission_entry" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "payment_record" ("id" text not null, "order_id" text not null, "seller_id" text not null, "amount" integer not null, "method" text check ("method" in ('cash', 'mpesa_till', 'counter')) not null, "kind" text check ("kind" in ('deposit', 'balance', 'full')) not null, "mpesa_code" text null, "received_by" text not null, "recorded_by" text not null, "received_at" timestamptz not null, "voided_at" timestamptz null, "void_reason" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "payment_record_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_payment_record_order_id" ON "payment_record" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_payment_record_seller_id" ON "payment_record" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_payment_record_deleted_at" ON "payment_record" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_payment_record_mpesa_code_unique" ON "payment_record" ("mpesa_code") WHERE deleted_at IS NULL AND voided_at IS NULL AND mpesa_code IS NOT NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "commission_entry" cascade;`);

    this.addSql(`drop table if exists "payment_record" cascade;`);
  }

}
