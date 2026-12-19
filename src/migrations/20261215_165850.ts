import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_role" AS ENUM('administrator', 'editor', 'reviewer', 'author');
  CREATE TYPE "public"."enum_media_rights_status" AS ENUM('pending', 'licensed', 'owned', 'rejected');
  CREATE TYPE "public"."enum_pages_review_status" AS ENUM('draft', 'in_review', 'approved', 'needs_revision');
  CREATE TYPE "public"."enum__pages_v_version_review_status" AS ENUM('draft', 'in_review', 'approved', 'needs_revision');
  CREATE TYPE "public"."enum_research_evidence_source_type" AS ENUM('peer_reviewed_study', 'clinical_guideline', 'public_health', 'regulatory', 'other');
  CREATE TYPE "public"."enum_research_evidence_evidence_status" AS ENUM('unverified', 'in_review', 'verified', 'rejected');
  CREATE TYPE "public"."enum_content_reviews_action" AS ENUM('approved', 'needs_revision', 'rejected');
  CREATE TABLE "research_evidence" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"source_type" "enum_research_evidence_source_type" NOT NULL,
  	"source_url" varchar NOT NULL,
  	"citation" varchar,
  	"doi" varchar,
  	"publication_date" timestamp(3) with time zone,
  	"summary" varchar,
  	"limitations" varchar,
  	"evidence_status" "enum_research_evidence_evidence_status" DEFAULT 'unverified' NOT NULL,
  	"verification_notes" varchar,
  	"verified_by_id" integer,
  	"verified_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "content_reviews" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"page_id" integer NOT NULL,
  	"action" "enum_content_reviews_action" NOT NULL,
  	"actor_id" integer NOT NULL,
  	"summary" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "content_reviews_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"research_evidence_id" integer
  );
  
  ALTER TABLE "users" ADD COLUMN "role" "enum_users_role" DEFAULT 'author' NOT NULL;
  ALTER TABLE "media" ADD COLUMN "rights_status" "enum_media_rights_status" DEFAULT 'pending' NOT NULL;
  ALTER TABLE "media" ADD COLUMN "rights_evidence" varchar;
  ALTER TABLE "media" ADD COLUMN "reviewed_by_id" integer;
  ALTER TABLE "pages" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "pages" ADD COLUMN "review_status" "enum_pages_review_status" DEFAULT 'draft';
  ALTER TABLE "pages" ADD COLUMN "review_notes" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_created_by_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN "version_review_status" "enum__pages_v_version_review_status" DEFAULT 'draft';
  ALTER TABLE "_pages_v" ADD COLUMN "version_review_notes" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "research_evidence_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "content_reviews_id" integer;
  ALTER TABLE "research_evidence" ADD CONSTRAINT "research_evidence_verified_by_id_users_id_fk" FOREIGN KEY ("verified_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "content_reviews" ADD CONSTRAINT "content_reviews_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "content_reviews" ADD CONSTRAINT "content_reviews_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "content_reviews_rels" ADD CONSTRAINT "content_reviews_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."content_reviews"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "content_reviews_rels" ADD CONSTRAINT "content_reviews_rels_research_evidence_fk" FOREIGN KEY ("research_evidence_id") REFERENCES "public"."research_evidence"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "research_evidence_verified_by_idx" ON "research_evidence" USING btree ("verified_by_id");
  CREATE INDEX "research_evidence_updated_at_idx" ON "research_evidence" USING btree ("updated_at");
  CREATE INDEX "research_evidence_created_at_idx" ON "research_evidence" USING btree ("created_at");
  CREATE INDEX "content_reviews_page_idx" ON "content_reviews" USING btree ("page_id");
  CREATE INDEX "content_reviews_actor_idx" ON "content_reviews" USING btree ("actor_id");
  CREATE INDEX "content_reviews_updated_at_idx" ON "content_reviews" USING btree ("updated_at");
  CREATE INDEX "content_reviews_created_at_idx" ON "content_reviews" USING btree ("created_at");
  CREATE INDEX "content_reviews_rels_order_idx" ON "content_reviews_rels" USING btree ("order");
  CREATE INDEX "content_reviews_rels_parent_idx" ON "content_reviews_rels" USING btree ("parent_id");
  CREATE INDEX "content_reviews_rels_path_idx" ON "content_reviews_rels" USING btree ("path");
  CREATE INDEX "content_reviews_rels_research_evidence_id_idx" ON "content_reviews_rels" USING btree ("research_evidence_id");
  ALTER TABLE "media" ADD CONSTRAINT "media_reviewed_by_id_users_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_created_by_id_users_id_fk" FOREIGN KEY ("version_created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_research_evidence_fk" FOREIGN KEY ("research_evidence_id") REFERENCES "public"."research_evidence"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_content_reviews_fk" FOREIGN KEY ("content_reviews_id") REFERENCES "public"."content_reviews"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "media_reviewed_by_idx" ON "media" USING btree ("reviewed_by_id");
  CREATE INDEX "pages_created_by_idx" ON "pages" USING btree ("created_by_id");
  CREATE INDEX "_pages_v_version_version_created_by_idx" ON "_pages_v" USING btree ("version_created_by_id");
  CREATE INDEX "payload_locked_documents_rels_research_evidence_id_idx" ON "payload_locked_documents_rels" USING btree ("research_evidence_id");
  CREATE INDEX "payload_locked_documents_rels_content_reviews_id_idx" ON "payload_locked_documents_rels" USING btree ("content_reviews_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "research_evidence" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "content_reviews" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "content_reviews_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "research_evidence" CASCADE;
  DROP TABLE "content_reviews" CASCADE;
  DROP TABLE "content_reviews_rels" CASCADE;
  ALTER TABLE "media" DROP CONSTRAINT "media_reviewed_by_id_users_id_fk";
  
  ALTER TABLE "pages" DROP CONSTRAINT "pages_created_by_id_users_id_fk";
  
  ALTER TABLE "_pages_v" DROP CONSTRAINT "_pages_v_version_created_by_id_users_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_research_evidence_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_content_reviews_fk";
  
  DROP INDEX "media_reviewed_by_idx";
  DROP INDEX "pages_created_by_idx";
  DROP INDEX "_pages_v_version_version_created_by_idx";
  DROP INDEX "payload_locked_documents_rels_research_evidence_id_idx";
  DROP INDEX "payload_locked_documents_rels_content_reviews_id_idx";
  ALTER TABLE "users" DROP COLUMN "role";
  ALTER TABLE "media" DROP COLUMN "rights_status";
  ALTER TABLE "media" DROP COLUMN "rights_evidence";
  ALTER TABLE "media" DROP COLUMN "reviewed_by_id";
  ALTER TABLE "pages" DROP COLUMN "created_by_id";
  ALTER TABLE "pages" DROP COLUMN "review_status";
  ALTER TABLE "pages" DROP COLUMN "review_notes";
  ALTER TABLE "_pages_v" DROP COLUMN "version_created_by_id";
  ALTER TABLE "_pages_v" DROP COLUMN "version_review_status";
  ALTER TABLE "_pages_v" DROP COLUMN "version_review_notes";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "research_evidence_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "content_reviews_id";
  DROP TYPE "public"."enum_users_role";
  DROP TYPE "public"."enum_media_rights_status";
  DROP TYPE "public"."enum_pages_review_status";
  DROP TYPE "public"."enum__pages_v_version_review_status";
  DROP TYPE "public"."enum_research_evidence_source_type";
  DROP TYPE "public"."enum_research_evidence_evidence_status";
  DROP TYPE "public"."enum_content_reviews_action";`)
}
