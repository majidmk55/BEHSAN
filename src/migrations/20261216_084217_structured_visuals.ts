import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_structured_visuals_kind" AS ENUM('table', 'bar_chart', 'timeline', 'flowchart', 'concept_map');
  CREATE TYPE "public"."enum_structured_visuals_visual_status" AS ENUM('draft', 'in_review', 'reviewed');
  CREATE TYPE "public"."enum_structured_visuals_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__structured_visuals_v_version_kind" AS ENUM('table', 'bar_chart', 'timeline', 'flowchart', 'concept_map');
  CREATE TYPE "public"."enum__structured_visuals_v_version_visual_status" AS ENUM('draft', 'in_review', 'reviewed');
  CREATE TYPE "public"."enum__structured_visuals_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "structured_visuals_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"label" varchar,
  	"text" varchar,
  	"original_value" numeric
  );
  
  CREATE TABLE "structured_visuals_edges" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"from" varchar,
  	"to" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "structured_visuals" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"kind" "enum_structured_visuals_kind",
  	"description" varchar,
  	"source_id" integer,
  	"dataset_id" varchar,
  	"population" varchar,
  	"period" varchar,
  	"units" varchar,
  	"limitations" varchar,
  	"uncertainty" varchar,
  	"transformation" varchar,
  	"visual_status" "enum_structured_visuals_visual_status" DEFAULT 'draft',
  	"review_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_structured_visuals_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_structured_visuals_v_version_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"label" varchar,
  	"text" varchar,
  	"original_value" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_structured_visuals_v_version_edges" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"from" varchar,
  	"to" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_structured_visuals_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_kind" "enum__structured_visuals_v_version_kind",
  	"version_description" varchar,
  	"version_source_id" integer,
  	"version_dataset_id" varchar,
  	"version_population" varchar,
  	"version_period" varchar,
  	"version_units" varchar,
  	"version_limitations" varchar,
  	"version_uncertainty" varchar,
  	"version_transformation" varchar,
  	"version_visual_status" "enum__structured_visuals_v_version_visual_status" DEFAULT 'draft',
  	"version_review_notes" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__structured_visuals_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  ALTER TABLE "scientific_articles_rels" ADD COLUMN "structured_visuals_id" integer;
  ALTER TABLE "_scientific_articles_v_rels" ADD COLUMN "structured_visuals_id" integer;
  ALTER TABLE "medical_news_rels" ADD COLUMN "structured_visuals_id" integer;
  ALTER TABLE "_medical_news_v_rels" ADD COLUMN "structured_visuals_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "structured_visuals_id" integer;
  ALTER TABLE "structured_visuals_rows" ADD CONSTRAINT "structured_visuals_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."structured_visuals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "structured_visuals_edges" ADD CONSTRAINT "structured_visuals_edges_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."structured_visuals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "structured_visuals" ADD CONSTRAINT "structured_visuals_source_id_research_evidence_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."research_evidence"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_structured_visuals_v_version_rows" ADD CONSTRAINT "_structured_visuals_v_version_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_structured_visuals_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_structured_visuals_v_version_edges" ADD CONSTRAINT "_structured_visuals_v_version_edges_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_structured_visuals_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_structured_visuals_v" ADD CONSTRAINT "_structured_visuals_v_parent_id_structured_visuals_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."structured_visuals"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_structured_visuals_v" ADD CONSTRAINT "_structured_visuals_v_version_source_id_research_evidence_id_fk" FOREIGN KEY ("version_source_id") REFERENCES "public"."research_evidence"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "structured_visuals_rows_order_idx" ON "structured_visuals_rows" USING btree ("_order");
  CREATE INDEX "structured_visuals_rows_parent_id_idx" ON "structured_visuals_rows" USING btree ("_parent_id");
  CREATE INDEX "structured_visuals_edges_order_idx" ON "structured_visuals_edges" USING btree ("_order");
  CREATE INDEX "structured_visuals_edges_parent_id_idx" ON "structured_visuals_edges" USING btree ("_parent_id");
  CREATE INDEX "structured_visuals_source_idx" ON "structured_visuals" USING btree ("source_id");
  CREATE INDEX "structured_visuals_updated_at_idx" ON "structured_visuals" USING btree ("updated_at");
  CREATE INDEX "structured_visuals_created_at_idx" ON "structured_visuals" USING btree ("created_at");
  CREATE INDEX "structured_visuals__status_idx" ON "structured_visuals" USING btree ("_status");
  CREATE INDEX "_structured_visuals_v_version_rows_order_idx" ON "_structured_visuals_v_version_rows" USING btree ("_order");
  CREATE INDEX "_structured_visuals_v_version_rows_parent_id_idx" ON "_structured_visuals_v_version_rows" USING btree ("_parent_id");
  CREATE INDEX "_structured_visuals_v_version_edges_order_idx" ON "_structured_visuals_v_version_edges" USING btree ("_order");
  CREATE INDEX "_structured_visuals_v_version_edges_parent_id_idx" ON "_structured_visuals_v_version_edges" USING btree ("_parent_id");
  CREATE INDEX "_structured_visuals_v_parent_idx" ON "_structured_visuals_v" USING btree ("parent_id");
  CREATE INDEX "_structured_visuals_v_version_version_source_idx" ON "_structured_visuals_v" USING btree ("version_source_id");
  CREATE INDEX "_structured_visuals_v_version_version_updated_at_idx" ON "_structured_visuals_v" USING btree ("version_updated_at");
  CREATE INDEX "_structured_visuals_v_version_version_created_at_idx" ON "_structured_visuals_v" USING btree ("version_created_at");
  CREATE INDEX "_structured_visuals_v_version_version__status_idx" ON "_structured_visuals_v" USING btree ("version__status");
  CREATE INDEX "_structured_visuals_v_created_at_idx" ON "_structured_visuals_v" USING btree ("created_at");
  CREATE INDEX "_structured_visuals_v_updated_at_idx" ON "_structured_visuals_v" USING btree ("updated_at");
  CREATE INDEX "_structured_visuals_v_latest_idx" ON "_structured_visuals_v" USING btree ("latest");
  ALTER TABLE "scientific_articles_rels" ADD CONSTRAINT "scientific_articles_rels_structured_visuals_fk" FOREIGN KEY ("structured_visuals_id") REFERENCES "public"."structured_visuals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_scientific_articles_v_rels" ADD CONSTRAINT "_scientific_articles_v_rels_structured_visuals_fk" FOREIGN KEY ("structured_visuals_id") REFERENCES "public"."structured_visuals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "medical_news_rels" ADD CONSTRAINT "medical_news_rels_structured_visuals_fk" FOREIGN KEY ("structured_visuals_id") REFERENCES "public"."structured_visuals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_news_v_rels" ADD CONSTRAINT "_medical_news_v_rels_structured_visuals_fk" FOREIGN KEY ("structured_visuals_id") REFERENCES "public"."structured_visuals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_structured_visuals_fk" FOREIGN KEY ("structured_visuals_id") REFERENCES "public"."structured_visuals"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "scientific_articles_rels_structured_visuals_id_idx" ON "scientific_articles_rels" USING btree ("structured_visuals_id");
  CREATE INDEX "_scientific_articles_v_rels_structured_visuals_id_idx" ON "_scientific_articles_v_rels" USING btree ("structured_visuals_id");
  CREATE INDEX "medical_news_rels_structured_visuals_id_idx" ON "medical_news_rels" USING btree ("structured_visuals_id");
  CREATE INDEX "_medical_news_v_rels_structured_visuals_id_idx" ON "_medical_news_v_rels" USING btree ("structured_visuals_id");
  CREATE INDEX "payload_locked_documents_rels_structured_visuals_id_idx" ON "payload_locked_documents_rels" USING btree ("structured_visuals_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "structured_visuals_rows" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "structured_visuals_edges" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "structured_visuals" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_structured_visuals_v_version_rows" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_structured_visuals_v_version_edges" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_structured_visuals_v" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "structured_visuals_rows" CASCADE;
  DROP TABLE "structured_visuals_edges" CASCADE;
  DROP TABLE "structured_visuals" CASCADE;
  DROP TABLE "_structured_visuals_v_version_rows" CASCADE;
  DROP TABLE "_structured_visuals_v_version_edges" CASCADE;
  DROP TABLE "_structured_visuals_v" CASCADE;
  ALTER TABLE "scientific_articles_rels" DROP CONSTRAINT "scientific_articles_rels_structured_visuals_fk";
  
  ALTER TABLE "_scientific_articles_v_rels" DROP CONSTRAINT "_scientific_articles_v_rels_structured_visuals_fk";
  
  ALTER TABLE "medical_news_rels" DROP CONSTRAINT "medical_news_rels_structured_visuals_fk";
  
  ALTER TABLE "_medical_news_v_rels" DROP CONSTRAINT "_medical_news_v_rels_structured_visuals_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_structured_visuals_fk";
  
  DROP INDEX "scientific_articles_rels_structured_visuals_id_idx";
  DROP INDEX "_scientific_articles_v_rels_structured_visuals_id_idx";
  DROP INDEX "medical_news_rels_structured_visuals_id_idx";
  DROP INDEX "_medical_news_v_rels_structured_visuals_id_idx";
  DROP INDEX "payload_locked_documents_rels_structured_visuals_id_idx";
  ALTER TABLE "scientific_articles_rels" DROP COLUMN "structured_visuals_id";
  ALTER TABLE "_scientific_articles_v_rels" DROP COLUMN "structured_visuals_id";
  ALTER TABLE "medical_news_rels" DROP COLUMN "structured_visuals_id";
  ALTER TABLE "_medical_news_v_rels" DROP COLUMN "structured_visuals_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "structured_visuals_id";
  DROP TYPE "public"."enum_structured_visuals_kind";
  DROP TYPE "public"."enum_structured_visuals_visual_status";
  DROP TYPE "public"."enum_structured_visuals_status";
  DROP TYPE "public"."enum__structured_visuals_v_version_kind";
  DROP TYPE "public"."enum__structured_visuals_v_version_visual_status";
  DROP TYPE "public"."enum__structured_visuals_v_version_status";`)
}
