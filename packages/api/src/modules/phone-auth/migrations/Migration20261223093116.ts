import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261223093116 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "buyer" drop constraint if exists "buyer_customer_id_unique";`);
    this.addSql(`alter table if exists "buyer" drop constraint if exists "buyer_phone_unique";`);
    this.addSql(`create table if not exists "buyer" ("id" text not null, "phone" text not null, "customer_id" text not null, "name" text null, "refusals" integer not null default 0, "is_blocked" boolean not null default false, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "buyer_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_buyer_phone_unique" ON "buyer" ("phone") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_buyer_customer_id_unique" ON "buyer" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_buyer_deleted_at" ON "buyer" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "phone_code" ("id" text not null, "phone" text not null, "code_hash" text not null, "expires_at" timestamptz not null, "attempts" integer not null default 0, "consumed_at" timestamptz null, "ip" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "phone_code_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_phone_code_phone" ON "phone_code" ("phone") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_phone_code_deleted_at" ON "phone_code" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "buyer" cascade;`);

    this.addSql(`drop table if exists "phone_code" cascade;`);
  }

}
