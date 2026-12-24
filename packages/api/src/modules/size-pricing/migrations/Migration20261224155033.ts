import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261224155033 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "offer_pricing" add column if not exists "media" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "offer_pricing" drop column if exists "media";`);
  }

}
