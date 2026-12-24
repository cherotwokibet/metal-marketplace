import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261224155614 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "quote_request" add column if not exists "site_work" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "quote_request" drop column if exists "site_work";`);
  }

}
