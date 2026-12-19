import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_scientific_articles_review_status" AS ENUM('draft', 'in_review', 'approved', 'needs_revision');
  CREATE TYPE "public"."enum_scientific_articles_visibility" AS ENUM('draft', 'preview');
  CREATE TYPE "public"."enum_scientific_articles_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__scientific_articles_v_version_review_status" AS ENUM('draft', 'in_review', 'approved', 'needs_revision');
  CREATE TYPE "public"."enum__scientific_articles_v_version_visibility" AS ENUM('draft', 'preview');
  CREATE TYPE "public"."enum__scientific_articles_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "scientific_articles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"slug" varchar,
  	"summary" varchar,
  	"body" varchar,
  	"created_by_id" integer,
  	"review_status" "enum_scientific_articles_review_status" DEFAULT 'draft',
  	"review_notes" varchar,
  	"visibility" "enum_scientific_articles_visibility" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_scientific_articles_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "scientific_articles_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"research_evidence_id" integer
  );
  
  CREATE TABLE "_scientific_articles_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_summary" varchar,
  	"version_body" varchar,
  	"version_created_by_id" integer,
  	"version_review_status" "enum__scientific_articles_v_version_review_status" DEFAULT 'draft',
  	"version_review_notes" varchar,
  	"version_visibility" "enum__scientific_articles_v_version_visibility" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__scientific_articles_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_scientific_articles_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"research_evidence_id" integer
  );
  
  ALTER TABLE "content_reviews" ALTER COLUMN "page_id" DROP NOT NULL;
  ALTER TABLE "content_reviews" ADD COLUMN "scientific_article_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "scientific_articles_id" integer;
  ALTER TABLE "scientific_articles" ADD CONSTRAINT "scientific_articles_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "scientific_articles_rels" ADD CONSTRAINT "scientific_articles_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."scientific_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "scientific_articles_rels" ADD CONSTRAINT "scientific_articles_rels_research_evidence_fk" FOREIGN KEY ("research_evidence_id") REFERENCES "public"."research_evidence"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_scientific_articles_v" ADD CONSTRAINT "_scientific_articles_v_parent_id_scientific_articles_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."scientific_articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_scientific_articles_v" ADD CONSTRAINT "_scientific_articles_v_version_created_by_id_users_id_fk" FOREIGN KEY ("version_created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_scientific_articles_v_rels" ADD CONSTRAINT "_scientific_articles_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_scientific_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_scientific_articles_v_rels" ADD CONSTRAINT "_scientific_articles_v_rels_research_evidence_fk" FOREIGN KEY ("research_evidence_id") REFERENCES "public"."research_evidence"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "scientific_articles_slug_idx" ON "scientific_articles" USING btree ("slug");
  CREATE INDEX "scientific_articles_created_by_idx" ON "scientific_articles" USING btree ("created_by_id");
  CREATE INDEX "scientific_articles_updated_at_idx" ON "scientific_articles" USING btree ("updated_at");
  CREATE INDEX "scientific_articles_created_at_idx" ON "scientific_articles" USING btree ("created_at");
  CREATE INDEX "scientific_articles__status_idx" ON "scientific_articles" USING btree ("_status");
  CREATE INDEX "scientific_articles_rels_order_idx" ON "scientific_articles_rels" USING btree ("order");
  CREATE INDEX "scientific_articles_rels_parent_idx" ON "scientific_articles_rels" USING btree ("parent_id");
  CREATE INDEX "scientific_articles_rels_path_idx" ON "scientific_articles_rels" USING btree ("path");
  CREATE INDEX "scientific_articles_rels_research_evidence_id_idx" ON "scientific_articles_rels" USING btree ("research_evidence_id");
  CREATE INDEX "_scientific_articles_v_parent_idx" ON "_scientific_articles_v" USING btree ("parent_id");
  CREATE INDEX "_scientific_articles_v_version_version_slug_idx" ON "_scientific_articles_v" USING btree ("version_slug");
  CREATE INDEX "_scientific_articles_v_version_version_created_by_idx" ON "_scientific_articles_v" USING btree ("version_created_by_id");
  CREATE INDEX "_scientific_articles_v_version_version_updated_at_idx" ON "_scientific_articles_v" USING btree ("version_updated_at");
  CREATE INDEX "_scientific_articles_v_version_version_created_at_idx" ON "_scientific_articles_v" USING btree ("version_created_at");
  CREATE INDEX "_scientific_articles_v_version_version__status_idx" ON "_scientific_articles_v" USING btree ("version__status");
  CREATE INDEX "_scientific_articles_v_created_at_idx" ON "_scientific_articles_v" USING btree ("created_at");
  CREATE INDEX "_scientific_articles_v_updated_at_idx" ON "_scientific_articles_v" USING btree ("updated_at");
  CREATE INDEX "_scientific_articles_v_latest_idx" ON "_scientific_articles_v" USING btree ("latest");
  CREATE INDEX "_scientific_articles_v_rels_order_idx" ON "_scientific_articles_v_rels" USING btree ("order");
  CREATE INDEX "_scientific_articles_v_rels_parent_idx" ON "_scientific_articles_v_rels" USING btree ("parent_id");
  CREATE INDEX "_scientific_articles_v_rels_path_idx" ON "_scientific_articles_v_rels" USING btree ("path");
  CREATE INDEX "_scientific_articles_v_rels_research_evidence_id_idx" ON "_scientific_articles_v_rels" USING btree ("research_evidence_id");
  ALTER TABLE "content_reviews" ADD CONSTRAINT "content_reviews_scientific_article_id_scientific_articles_id_fk" FOREIGN KEY ("scientific_article_id") REFERENCES "public"."scientific_articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_scientific_articles_fk" FOREIGN KEY ("scientific_articles_id") REFERENCES "public"."scientific_articles"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "content_reviews_scientific_article_idx" ON "content_reviews" USING btree ("scientific_article_id");
  CREATE INDEX "payload_locked_documents_rels_scientific_articles_id_idx" ON "payload_locked_documents_rels" USING btree ("scientific_articles_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "scientific_articles" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "scientific_articles_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_scientific_articles_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_scientific_articles_v_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "scientific_articles" CASCADE;
  DROP TABLE "scientific_articles_rels" CASCADE;
  DROP TABLE "_scientific_articles_v" CASCADE;
  DROP TABLE "_scientific_articles_v_rels" CASCADE;
  ALTER TABLE "content_reviews" DROP CONSTRAINT "content_reviews_scientific_article_id_scientific_articles_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_scientific_articles_fk";
  
  DROP INDEX "content_reviews_scientific_article_idx";
  DROP INDEX "payload_locked_documents_rels_scientific_articles_id_idx";
  ALTER TABLE "content_reviews" ALTER COLUMN "page_id" SET NOT NULL;
  ALTER TABLE "content_reviews" DROP COLUMN "scientific_article_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "scientific_articles_id";
  DROP TYPE "public"."enum_scientific_articles_review_status";
  DROP TYPE "public"."enum_scientific_articles_visibility";
  DROP TYPE "public"."enum_scientific_articles_status";
  DROP TYPE "public"."enum__scientific_articles_v_version_review_status";
  DROP TYPE "public"."enum__scientific_articles_v_version_visibility";
  DROP TYPE "public"."enum__scientific_articles_v_version_status";`)
}
