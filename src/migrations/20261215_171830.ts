import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "media" ADD COLUMN "rights_owner" varchar;
  ALTER TABLE "media" ADD COLUMN "license_name" varchar;
  ALTER TABLE "media" ADD COLUMN "permitted_usage" varchar;
  ALTER TABLE "media" ADD COLUMN "source_url" varchar;
  ALTER TABLE "media" ADD COLUMN "acquired_at" timestamp(3) with time zone;
  ALTER TABLE "media" ADD COLUMN "rights_expires_at" timestamp(3) with time zone;
  ALTER TABLE "media" ADD COLUMN "asset_sha256" varchar;
  ALTER TABLE "media" ADD COLUMN "rights_reviewed_at" timestamp(3) with time zone;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "media" DROP COLUMN "rights_owner";
  ALTER TABLE "media" DROP COLUMN "license_name";
  ALTER TABLE "media" DROP COLUMN "permitted_usage";
  ALTER TABLE "media" DROP COLUMN "source_url";
  ALTER TABLE "media" DROP COLUMN "acquired_at";
  ALTER TABLE "media" DROP COLUMN "rights_expires_at";
  ALTER TABLE "media" DROP COLUMN "asset_sha256";
  ALTER TABLE "media" DROP COLUMN "rights_reviewed_at";`)
}
