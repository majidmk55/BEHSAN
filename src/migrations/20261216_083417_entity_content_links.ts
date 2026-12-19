import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_rels" ADD COLUMN "medical_entities_id" integer;
  ALTER TABLE "_pages_v_rels" ADD COLUMN "medical_entities_id" integer;
  ALTER TABLE "scientific_articles_rels" ADD COLUMN "medical_entities_id" integer;
  ALTER TABLE "_scientific_articles_v_rels" ADD COLUMN "medical_entities_id" integer;
  ALTER TABLE "medical_news_rels" ADD COLUMN "medical_entities_id" integer;
  ALTER TABLE "_medical_news_v_rels" ADD COLUMN "medical_entities_id" integer;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_medical_entities_fk" FOREIGN KEY ("medical_entities_id") REFERENCES "public"."medical_entities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_medical_entities_fk" FOREIGN KEY ("medical_entities_id") REFERENCES "public"."medical_entities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "scientific_articles_rels" ADD CONSTRAINT "scientific_articles_rels_medical_entities_fk" FOREIGN KEY ("medical_entities_id") REFERENCES "public"."medical_entities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_scientific_articles_v_rels" ADD CONSTRAINT "_scientific_articles_v_rels_medical_entities_fk" FOREIGN KEY ("medical_entities_id") REFERENCES "public"."medical_entities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "medical_news_rels" ADD CONSTRAINT "medical_news_rels_medical_entities_fk" FOREIGN KEY ("medical_entities_id") REFERENCES "public"."medical_entities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_news_v_rels" ADD CONSTRAINT "_medical_news_v_rels_medical_entities_fk" FOREIGN KEY ("medical_entities_id") REFERENCES "public"."medical_entities"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_rels_medical_entities_id_idx" ON "pages_rels" USING btree ("medical_entities_id");
  CREATE INDEX "_pages_v_rels_medical_entities_id_idx" ON "_pages_v_rels" USING btree ("medical_entities_id");
  CREATE INDEX "scientific_articles_rels_medical_entities_id_idx" ON "scientific_articles_rels" USING btree ("medical_entities_id");
  CREATE INDEX "_scientific_articles_v_rels_medical_entities_id_idx" ON "_scientific_articles_v_rels" USING btree ("medical_entities_id");
  CREATE INDEX "medical_news_rels_medical_entities_id_idx" ON "medical_news_rels" USING btree ("medical_entities_id");
  CREATE INDEX "_medical_news_v_rels_medical_entities_id_idx" ON "_medical_news_v_rels" USING btree ("medical_entities_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_rels" DROP CONSTRAINT "pages_rels_medical_entities_fk";
  
  ALTER TABLE "_pages_v_rels" DROP CONSTRAINT "_pages_v_rels_medical_entities_fk";
  
  ALTER TABLE "scientific_articles_rels" DROP CONSTRAINT "scientific_articles_rels_medical_entities_fk";
  
  ALTER TABLE "_scientific_articles_v_rels" DROP CONSTRAINT "_scientific_articles_v_rels_medical_entities_fk";
  
  ALTER TABLE "medical_news_rels" DROP CONSTRAINT "medical_news_rels_medical_entities_fk";
  
  ALTER TABLE "_medical_news_v_rels" DROP CONSTRAINT "_medical_news_v_rels_medical_entities_fk";
  
  DROP INDEX "pages_rels_medical_entities_id_idx";
  DROP INDEX "_pages_v_rels_medical_entities_id_idx";
  DROP INDEX "scientific_articles_rels_medical_entities_id_idx";
  DROP INDEX "_scientific_articles_v_rels_medical_entities_id_idx";
  DROP INDEX "medical_news_rels_medical_entities_id_idx";
  DROP INDEX "_medical_news_v_rels_medical_entities_id_idx";
  ALTER TABLE "pages_rels" DROP COLUMN "medical_entities_id";
  ALTER TABLE "_pages_v_rels" DROP COLUMN "medical_entities_id";
  ALTER TABLE "scientific_articles_rels" DROP COLUMN "medical_entities_id";
  ALTER TABLE "_scientific_articles_v_rels" DROP COLUMN "medical_entities_id";
  ALTER TABLE "medical_news_rels" DROP COLUMN "medical_entities_id";
  ALTER TABLE "_medical_news_v_rels" DROP COLUMN "medical_entities_id";`)
}
