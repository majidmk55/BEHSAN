import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_medical_news_news_type" AS ENUM('medical', 'pharmaceutical', 'public_health', 'regulatory');
  CREATE TYPE "public"."enum_medical_news_review_status" AS ENUM('draft', 'in_review', 'approved', 'needs_revision');
  CREATE TYPE "public"."enum_medical_news_visibility" AS ENUM('draft', 'preview');
  CREATE TYPE "public"."enum_medical_news_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__medical_news_v_version_news_type" AS ENUM('medical', 'pharmaceutical', 'public_health', 'regulatory');
  CREATE TYPE "public"."enum__medical_news_v_version_review_status" AS ENUM('draft', 'in_review', 'approved', 'needs_revision');
  CREATE TYPE "public"."enum__medical_news_v_version_visibility" AS ENUM('draft', 'preview');
  CREATE TYPE "public"."enum__medical_news_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "medical_news" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"slug" varchar,
  	"summary" varchar,
  	"body" varchar,
  	"news_type" "enum_medical_news_news_type" DEFAULT 'medical',
  	"published_at" timestamp(3) with time zone,
  	"created_by_id" integer,
  	"review_status" "enum_medical_news_review_status" DEFAULT 'draft',
  	"review_notes" varchar,
  	"visibility" "enum_medical_news_visibility" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_medical_news_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "medical_news_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"research_evidence_id" integer
  );
  
  CREATE TABLE "_medical_news_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_summary" varchar,
  	"version_body" varchar,
  	"version_news_type" "enum__medical_news_v_version_news_type" DEFAULT 'medical',
  	"version_published_at" timestamp(3) with time zone,
  	"version_created_by_id" integer,
  	"version_review_status" "enum__medical_news_v_version_review_status" DEFAULT 'draft',
  	"version_review_notes" varchar,
  	"version_visibility" "enum__medical_news_v_version_visibility" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__medical_news_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_medical_news_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"research_evidence_id" integer
  );
  
  ALTER TABLE "content_reviews" ADD COLUMN "medical_news_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "medical_news_id" integer;
  ALTER TABLE "medical_news" ADD CONSTRAINT "medical_news_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "medical_news_rels" ADD CONSTRAINT "medical_news_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."medical_news"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "medical_news_rels" ADD CONSTRAINT "medical_news_rels_research_evidence_fk" FOREIGN KEY ("research_evidence_id") REFERENCES "public"."research_evidence"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_news_v" ADD CONSTRAINT "_medical_news_v_parent_id_medical_news_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."medical_news"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_medical_news_v" ADD CONSTRAINT "_medical_news_v_version_created_by_id_users_id_fk" FOREIGN KEY ("version_created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_medical_news_v_rels" ADD CONSTRAINT "_medical_news_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_medical_news_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_news_v_rels" ADD CONSTRAINT "_medical_news_v_rels_research_evidence_fk" FOREIGN KEY ("research_evidence_id") REFERENCES "public"."research_evidence"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "medical_news_slug_idx" ON "medical_news" USING btree ("slug");
  CREATE INDEX "medical_news_created_by_idx" ON "medical_news" USING btree ("created_by_id");
  CREATE INDEX "medical_news_updated_at_idx" ON "medical_news" USING btree ("updated_at");
  CREATE INDEX "medical_news_created_at_idx" ON "medical_news" USING btree ("created_at");
  CREATE INDEX "medical_news__status_idx" ON "medical_news" USING btree ("_status");
  CREATE INDEX "medical_news_rels_order_idx" ON "medical_news_rels" USING btree ("order");
  CREATE INDEX "medical_news_rels_parent_idx" ON "medical_news_rels" USING btree ("parent_id");
  CREATE INDEX "medical_news_rels_path_idx" ON "medical_news_rels" USING btree ("path");
  CREATE INDEX "medical_news_rels_research_evidence_id_idx" ON "medical_news_rels" USING btree ("research_evidence_id");
  CREATE INDEX "_medical_news_v_parent_idx" ON "_medical_news_v" USING btree ("parent_id");
  CREATE INDEX "_medical_news_v_version_version_slug_idx" ON "_medical_news_v" USING btree ("version_slug");
  CREATE INDEX "_medical_news_v_version_version_created_by_idx" ON "_medical_news_v" USING btree ("version_created_by_id");
  CREATE INDEX "_medical_news_v_version_version_updated_at_idx" ON "_medical_news_v" USING btree ("version_updated_at");
  CREATE INDEX "_medical_news_v_version_version_created_at_idx" ON "_medical_news_v" USING btree ("version_created_at");
  CREATE INDEX "_medical_news_v_version_version__status_idx" ON "_medical_news_v" USING btree ("version__status");
  CREATE INDEX "_medical_news_v_created_at_idx" ON "_medical_news_v" USING btree ("created_at");
  CREATE INDEX "_medical_news_v_updated_at_idx" ON "_medical_news_v" USING btree ("updated_at");
  CREATE INDEX "_medical_news_v_latest_idx" ON "_medical_news_v" USING btree ("latest");
  CREATE INDEX "_medical_news_v_rels_order_idx" ON "_medical_news_v_rels" USING btree ("order");
  CREATE INDEX "_medical_news_v_rels_parent_idx" ON "_medical_news_v_rels" USING btree ("parent_id");
  CREATE INDEX "_medical_news_v_rels_path_idx" ON "_medical_news_v_rels" USING btree ("path");
  CREATE INDEX "_medical_news_v_rels_research_evidence_id_idx" ON "_medical_news_v_rels" USING btree ("research_evidence_id");
  ALTER TABLE "content_reviews" ADD CONSTRAINT "content_reviews_medical_news_id_medical_news_id_fk" FOREIGN KEY ("medical_news_id") REFERENCES "public"."medical_news"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_medical_news_fk" FOREIGN KEY ("medical_news_id") REFERENCES "public"."medical_news"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "content_reviews_medical_news_idx" ON "content_reviews" USING btree ("medical_news_id");
  CREATE INDEX "payload_locked_documents_rels_medical_news_id_idx" ON "payload_locked_documents_rels" USING btree ("medical_news_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "medical_news" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "medical_news_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_medical_news_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_medical_news_v_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "medical_news" CASCADE;
  DROP TABLE "medical_news_rels" CASCADE;
  DROP TABLE "_medical_news_v" CASCADE;
  DROP TABLE "_medical_news_v_rels" CASCADE;
  ALTER TABLE "content_reviews" DROP CONSTRAINT "content_reviews_medical_news_id_medical_news_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_medical_news_fk";
  
  DROP INDEX "content_reviews_medical_news_idx";
  DROP INDEX "payload_locked_documents_rels_medical_news_id_idx";
  ALTER TABLE "content_reviews" DROP COLUMN "medical_news_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "medical_news_id";
  DROP TYPE "public"."enum_medical_news_news_type";
  DROP TYPE "public"."enum_medical_news_review_status";
  DROP TYPE "public"."enum_medical_news_visibility";
  DROP TYPE "public"."enum_medical_news_status";
  DROP TYPE "public"."enum__medical_news_v_version_news_type";
  DROP TYPE "public"."enum__medical_news_v_version_review_status";
  DROP TYPE "public"."enum__medical_news_v_version_visibility";
  DROP TYPE "public"."enum__medical_news_v_version_status";`)
}
