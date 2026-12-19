import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_visibility" AS ENUM('draft', 'preview');
  CREATE TYPE "public"."enum__pages_v_version_visibility" AS ENUM('draft', 'preview');
  ALTER TABLE "pages" ADD COLUMN "visibility" "enum_pages_visibility" DEFAULT 'draft';
  ALTER TABLE "_pages_v" ADD COLUMN "version_visibility" "enum__pages_v_version_visibility" DEFAULT 'draft';
  ALTER TABLE "pages" DROP COLUMN "status";
  ALTER TABLE "_pages_v" DROP COLUMN "version_status";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages" ADD COLUMN "status" "enum_pages_status" DEFAULT 'draft';
  ALTER TABLE "_pages_v" ADD COLUMN "version_status" "enum__pages_v_version_status" DEFAULT 'draft';
  ALTER TABLE "pages" DROP COLUMN "visibility";
  ALTER TABLE "_pages_v" DROP COLUMN "version_visibility";
  DROP TYPE "public"."enum_pages_visibility";
  DROP TYPE "public"."enum__pages_v_version_visibility";`)
}
