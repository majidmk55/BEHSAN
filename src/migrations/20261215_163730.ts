import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages" ADD COLUMN "route_path" varchar;
  ALTER TABLE "pages" ADD COLUMN "source_path" varchar;
  ALTER TABLE "pages" ADD COLUMN "source_sha256" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_route_path" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_source_path" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_source_sha256" varchar;
  CREATE UNIQUE INDEX "pages_route_path_idx" ON "pages" USING btree ("route_path");
  CREATE INDEX "_pages_v_version_version_route_path_idx" ON "_pages_v" USING btree ("version_route_path");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "pages_route_path_idx";
  DROP INDEX "_pages_v_version_version_route_path_idx";
  ALTER TABLE "pages" DROP COLUMN "route_path";
  ALTER TABLE "pages" DROP COLUMN "source_path";
  ALTER TABLE "pages" DROP COLUMN "source_sha256";
  ALTER TABLE "_pages_v" DROP COLUMN "version_route_path";
  ALTER TABLE "_pages_v" DROP COLUMN "version_source_path";
  ALTER TABLE "_pages_v" DROP COLUMN "version_source_sha256";`)
}
