import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "scientific_articles" ADD COLUMN "clinical_reviewed_by_id" integer;
  ALTER TABLE "_scientific_articles_v" ADD COLUMN "version_clinical_reviewed_by_id" integer;
  ALTER TABLE "medical_news" ADD COLUMN "clinical_reviewed_by_id" integer;
  ALTER TABLE "_medical_news_v" ADD COLUMN "version_clinical_reviewed_by_id" integer;
  ALTER TABLE "scientific_articles" ADD CONSTRAINT "scientific_articles_clinical_reviewed_by_id_users_id_fk" FOREIGN KEY ("clinical_reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_scientific_articles_v" ADD CONSTRAINT "_scientific_articles_v_version_clinical_reviewed_by_33a11a88_fk" FOREIGN KEY ("version_clinical_reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "medical_news" ADD CONSTRAINT "medical_news_clinical_reviewed_by_id_users_id_fk" FOREIGN KEY ("clinical_reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_medical_news_v" ADD CONSTRAINT "_medical_news_v_version_clinical_reviewed_by_id_users_id_fk" FOREIGN KEY ("version_clinical_reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "scientific_articles_clinical_reviewed_by_idx" ON "scientific_articles" USING btree ("clinical_reviewed_by_id");
  CREATE INDEX "_scientific_articles_v_version_version_clinical_reviewed_idx" ON "_scientific_articles_v" USING btree ("version_clinical_reviewed_by_id");
  CREATE INDEX "medical_news_clinical_reviewed_by_idx" ON "medical_news" USING btree ("clinical_reviewed_by_id");
  CREATE INDEX "_medical_news_v_version_version_clinical_reviewed_by_idx" ON "_medical_news_v" USING btree ("version_clinical_reviewed_by_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "scientific_articles" DROP CONSTRAINT "scientific_articles_clinical_reviewed_by_id_users_id_fk";
  
  ALTER TABLE "_scientific_articles_v" DROP CONSTRAINT "_scientific_articles_v_version_clinical_reviewed_by_33a11a88_fk";
  
  ALTER TABLE "medical_news" DROP CONSTRAINT "medical_news_clinical_reviewed_by_id_users_id_fk";
  
  ALTER TABLE "_medical_news_v" DROP CONSTRAINT "_medical_news_v_version_clinical_reviewed_by_id_users_id_fk";
  
  DROP INDEX "scientific_articles_clinical_reviewed_by_idx";
  DROP INDEX "_scientific_articles_v_version_version_clinical_reviewed_idx";
  DROP INDEX "medical_news_clinical_reviewed_by_idx";
  DROP INDEX "_medical_news_v_version_version_clinical_reviewed_by_idx";
  ALTER TABLE "scientific_articles" DROP COLUMN "clinical_reviewed_by_id";
  ALTER TABLE "_scientific_articles_v" DROP COLUMN "version_clinical_reviewed_by_id";
  ALTER TABLE "medical_news" DROP COLUMN "clinical_reviewed_by_id";
  ALTER TABLE "_medical_news_v" DROP COLUMN "version_clinical_reviewed_by_id";`)
}
