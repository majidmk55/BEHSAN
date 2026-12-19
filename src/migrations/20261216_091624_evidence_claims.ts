import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_research_evidence_study_design" AS ENUM('systematic_review', 'trial', 'observational', 'guideline', 'news', 'other');
  CREATE TYPE "public"."enum_research_evidence_correction_status" AS ENUM('unknown', 'none', 'corrected');
  CREATE TYPE "public"."enum_research_evidence_retraction_status" AS ENUM('unknown', 'active', 'retracted');
  CREATE TYPE "public"."enum_scientific_articles_claims_stance" AS ENUM('supports', 'contradicts', 'context');
  CREATE TYPE "public"."enum__scientific_articles_v_version_claims_stance" AS ENUM('supports', 'contradicts', 'context');
  CREATE TYPE "public"."enum_medical_news_claims_stance" AS ENUM('supports', 'contradicts', 'context');
  CREATE TYPE "public"."enum__medical_news_v_version_claims_stance" AS ENUM('supports', 'contradicts', 'context');
  CREATE TABLE "research_evidence_numeric_evidence" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"outcome" varchar NOT NULL,
  	"value" numeric NOT NULL,
  	"unit" varchar NOT NULL,
  	"uncertainty" varchar
  );
  
  CREATE TABLE "scientific_articles_claims" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"claim_id" varchar,
  	"statement" varchar,
  	"evidence_id" varchar,
  	"source_id" integer,
  	"stance" "enum_scientific_articles_claims_stance",
  	"uncertainty" varchar,
  	"conflict_resolution" varchar
  );
  
  CREATE TABLE "_scientific_articles_v_version_claims" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"claim_id" varchar,
  	"statement" varchar,
  	"evidence_id" varchar,
  	"source_id" integer,
  	"stance" "enum__scientific_articles_v_version_claims_stance",
  	"uncertainty" varchar,
  	"conflict_resolution" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "medical_news_claims" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"claim_id" varchar,
  	"statement" varchar,
  	"evidence_id" varchar,
  	"source_id" integer,
  	"stance" "enum_medical_news_claims_stance",
  	"uncertainty" varchar,
  	"conflict_resolution" varchar
  );
  
  CREATE TABLE "_medical_news_v_version_claims" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"claim_id" varchar,
  	"statement" varchar,
  	"evidence_id" varchar,
  	"source_id" integer,
  	"stance" "enum__medical_news_v_version_claims_stance",
  	"uncertainty" varchar,
  	"conflict_resolution" varchar,
  	"_uuid" varchar
  );
  
  ALTER TABLE "research_evidence" ADD COLUMN "source_key" varchar;
  ALTER TABLE "research_evidence" ADD COLUMN "publisher" varchar;
  ALTER TABLE "research_evidence" ADD COLUMN "authors" varchar;
  ALTER TABLE "research_evidence" ADD COLUMN "pmid" varchar;
  ALTER TABLE "research_evidence" ADD COLUMN "study_design" "enum_research_evidence_study_design";
  ALTER TABLE "research_evidence" ADD COLUMN "population" varchar;
  ALTER TABLE "research_evidence" ADD COLUMN "sample_size" numeric;
  ALTER TABLE "research_evidence" ADD COLUMN "outcomes" varchar;
  ALTER TABLE "research_evidence" ADD COLUMN "correction_status" "enum_research_evidence_correction_status" DEFAULT 'unknown';
  ALTER TABLE "research_evidence" ADD COLUMN "retraction_status" "enum_research_evidence_retraction_status" DEFAULT 'unknown';
  ALTER TABLE "research_evidence_numeric_evidence" ADD CONSTRAINT "research_evidence_numeric_evidence_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."research_evidence"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "scientific_articles_claims" ADD CONSTRAINT "scientific_articles_claims_source_id_research_evidence_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."research_evidence"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "scientific_articles_claims" ADD CONSTRAINT "scientific_articles_claims_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."scientific_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_scientific_articles_v_version_claims" ADD CONSTRAINT "_scientific_articles_v_version_claims_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_scientific_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_scientific_articles_v_version_claims" ADD CONSTRAINT "_scientific_articles_v_version_claims_source_id_res_927ea981_fk" FOREIGN KEY ("source_id") REFERENCES "public"."research_evidence"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "medical_news_claims" ADD CONSTRAINT "medical_news_claims_source_id_research_evidence_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."research_evidence"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "medical_news_claims" ADD CONSTRAINT "medical_news_claims_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."medical_news"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_news_v_version_claims" ADD CONSTRAINT "_medical_news_v_version_claims_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_medical_news_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_news_v_version_claims" ADD CONSTRAINT "_medical_news_v_version_claims_source_id_research_e_6987f97b_fk" FOREIGN KEY ("source_id") REFERENCES "public"."research_evidence"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "research_evidence_numeric_evidence_order_idx" ON "research_evidence_numeric_evidence" USING btree ("_order");
  CREATE INDEX "research_evidence_numeric_evidence_parent_id_idx" ON "research_evidence_numeric_evidence" USING btree ("_parent_id");
  CREATE INDEX "scientific_articles_claims_order_idx" ON "scientific_articles_claims" USING btree ("_order");
  CREATE INDEX "scientific_articles_claims_parent_id_idx" ON "scientific_articles_claims" USING btree ("_parent_id");
  CREATE INDEX "scientific_articles_claims_source_idx" ON "scientific_articles_claims" USING btree ("source_id");
  CREATE INDEX "_scientific_articles_v_version_claims_order_idx" ON "_scientific_articles_v_version_claims" USING btree ("_order");
  CREATE INDEX "_scientific_articles_v_version_claims_parent_id_idx" ON "_scientific_articles_v_version_claims" USING btree ("_parent_id");
  CREATE INDEX "_scientific_articles_v_version_claims_source_idx" ON "_scientific_articles_v_version_claims" USING btree ("source_id");
  CREATE INDEX "medical_news_claims_order_idx" ON "medical_news_claims" USING btree ("_order");
  CREATE INDEX "medical_news_claims_parent_id_idx" ON "medical_news_claims" USING btree ("_parent_id");
  CREATE INDEX "medical_news_claims_source_idx" ON "medical_news_claims" USING btree ("source_id");
  CREATE INDEX "_medical_news_v_version_claims_order_idx" ON "_medical_news_v_version_claims" USING btree ("_order");
  CREATE INDEX "_medical_news_v_version_claims_parent_id_idx" ON "_medical_news_v_version_claims" USING btree ("_parent_id");
  CREATE INDEX "_medical_news_v_version_claims_source_idx" ON "_medical_news_v_version_claims" USING btree ("source_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "research_evidence_numeric_evidence" CASCADE;
  DROP TABLE "scientific_articles_claims" CASCADE;
  DROP TABLE "_scientific_articles_v_version_claims" CASCADE;
  DROP TABLE "medical_news_claims" CASCADE;
  DROP TABLE "_medical_news_v_version_claims" CASCADE;
  ALTER TABLE "research_evidence" DROP COLUMN "source_key";
  ALTER TABLE "research_evidence" DROP COLUMN "publisher";
  ALTER TABLE "research_evidence" DROP COLUMN "authors";
  ALTER TABLE "research_evidence" DROP COLUMN "pmid";
  ALTER TABLE "research_evidence" DROP COLUMN "study_design";
  ALTER TABLE "research_evidence" DROP COLUMN "population";
  ALTER TABLE "research_evidence" DROP COLUMN "sample_size";
  ALTER TABLE "research_evidence" DROP COLUMN "outcomes";
  ALTER TABLE "research_evidence" DROP COLUMN "correction_status";
  ALTER TABLE "research_evidence" DROP COLUMN "retraction_status";
  DROP TYPE "public"."enum_research_evidence_study_design";
  DROP TYPE "public"."enum_research_evidence_correction_status";
  DROP TYPE "public"."enum_research_evidence_retraction_status";
  DROP TYPE "public"."enum_scientific_articles_claims_stance";
  DROP TYPE "public"."enum__scientific_articles_v_version_claims_stance";
  DROP TYPE "public"."enum_medical_news_claims_stance";
  DROP TYPE "public"."enum__medical_news_v_version_claims_stance";`)
}
