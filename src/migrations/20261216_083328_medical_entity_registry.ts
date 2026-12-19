import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_medical_entities_relationships_relation_type" AS ENUM('related_to', 'part_of', 'associated_with', 'described_in', 'located_in');
  CREATE TYPE "public"."enum_medical_entities_entity_type" AS ENUM('disease', 'symptom', 'nursing_service', 'care_procedure', 'medical_organization', 'professional', 'drug', 'device', 'publication', 'clinical_study', 'education_topic', 'healthcare_company', 'brand', 'geographic_area');
  CREATE TYPE "public"."enum_medical_entities_entity_status" AS ENUM('draft', 'in_review', 'reviewed');
  CREATE TYPE "public"."enum_medical_entities_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__medical_entities_v_version_relationships_relation_type" AS ENUM('related_to', 'part_of', 'associated_with', 'described_in', 'located_in');
  CREATE TYPE "public"."enum__medical_entities_v_version_entity_type" AS ENUM('disease', 'symptom', 'nursing_service', 'care_procedure', 'medical_organization', 'professional', 'drug', 'device', 'publication', 'clinical_study', 'education_topic', 'healthcare_company', 'brand', 'geographic_area');
  CREATE TYPE "public"."enum__medical_entities_v_version_entity_status" AS ENUM('draft', 'in_review', 'reviewed');
  CREATE TYPE "public"."enum__medical_entities_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "medical_entities_aliases" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar
  );
  
  CREATE TABLE "medical_entities_relationships" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"relation_type" "enum_medical_entities_relationships_relation_type",
  	"target_id" integer,
  	"evidence_id" integer
  );
  
  CREATE TABLE "medical_entities" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"stable_id" varchar,
  	"entity_type" "enum_medical_entities_entity_type",
  	"description" varchar,
  	"provenance" varchar,
  	"entity_status" "enum_medical_entities_entity_status" DEFAULT 'draft',
  	"review_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_medical_entities_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "medical_entities_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"research_evidence_id" integer,
  	"taxonomies_id" integer
  );
  
  CREATE TABLE "_medical_entities_v_version_aliases" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_medical_entities_v_version_relationships" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"relation_type" "enum__medical_entities_v_version_relationships_relation_type",
  	"target_id" integer,
  	"evidence_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_medical_entities_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_stable_id" varchar,
  	"version_entity_type" "enum__medical_entities_v_version_entity_type",
  	"version_description" varchar,
  	"version_provenance" varchar,
  	"version_entity_status" "enum__medical_entities_v_version_entity_status" DEFAULT 'draft',
  	"version_review_notes" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__medical_entities_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_medical_entities_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"research_evidence_id" integer,
  	"taxonomies_id" integer
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "medical_entities_id" integer;
  ALTER TABLE "medical_entities_aliases" ADD CONSTRAINT "medical_entities_aliases_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."medical_entities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "medical_entities_relationships" ADD CONSTRAINT "medical_entities_relationships_target_id_medical_entities_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."medical_entities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "medical_entities_relationships" ADD CONSTRAINT "medical_entities_relationships_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."medical_entities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "medical_entities_relationships" ADD CONSTRAINT "medical_entities_relationships_evidence_id_research_01c0bed8_fk" FOREIGN KEY ("evidence_id") REFERENCES "public"."research_evidence"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "medical_entities_rels" ADD CONSTRAINT "medical_entities_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."medical_entities"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "medical_entities_rels" ADD CONSTRAINT "medical_entities_rels_research_evidence_fk" FOREIGN KEY ("research_evidence_id") REFERENCES "public"."research_evidence"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "medical_entities_rels" ADD CONSTRAINT "medical_entities_rels_taxonomies_fk" FOREIGN KEY ("taxonomies_id") REFERENCES "public"."taxonomies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_entities_v_version_aliases" ADD CONSTRAINT "_medical_entities_v_version_aliases_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_medical_entities_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_entities_v_version_relationships" ADD CONSTRAINT "_medical_entities_v_version_relationships_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_medical_entities_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_entities_v_version_relationships" ADD CONSTRAINT "_medical_entities_v_version_relationships_target_id_c32e5f01_fk" FOREIGN KEY ("target_id") REFERENCES "public"."medical_entities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_medical_entities_v_version_relationships" ADD CONSTRAINT "_medical_entities_v_version_relationships_evidence__86f97d81_fk" FOREIGN KEY ("evidence_id") REFERENCES "public"."research_evidence"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_medical_entities_v" ADD CONSTRAINT "_medical_entities_v_parent_id_medical_entities_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."medical_entities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_medical_entities_v_rels" ADD CONSTRAINT "_medical_entities_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_medical_entities_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_entities_v_rels" ADD CONSTRAINT "_medical_entities_v_rels_research_evidence_fk" FOREIGN KEY ("research_evidence_id") REFERENCES "public"."research_evidence"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_entities_v_rels" ADD CONSTRAINT "_medical_entities_v_rels_taxonomies_fk" FOREIGN KEY ("taxonomies_id") REFERENCES "public"."taxonomies"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "medical_entities_aliases_order_idx" ON "medical_entities_aliases" USING btree ("_order");
  CREATE INDEX "medical_entities_aliases_parent_id_idx" ON "medical_entities_aliases" USING btree ("_parent_id");
  CREATE INDEX "medical_entities_relationships_order_idx" ON "medical_entities_relationships" USING btree ("_order");
  CREATE INDEX "medical_entities_relationships_parent_id_idx" ON "medical_entities_relationships" USING btree ("_parent_id");
  CREATE INDEX "medical_entities_relationships_target_idx" ON "medical_entities_relationships" USING btree ("target_id");
  CREATE INDEX "medical_entities_relationships_evidence_idx" ON "medical_entities_relationships" USING btree ("evidence_id");
  CREATE UNIQUE INDEX "medical_entities_stable_id_idx" ON "medical_entities" USING btree ("stable_id");
  CREATE INDEX "medical_entities_entity_type_idx" ON "medical_entities" USING btree ("entity_type");
  CREATE INDEX "medical_entities_updated_at_idx" ON "medical_entities" USING btree ("updated_at");
  CREATE INDEX "medical_entities_created_at_idx" ON "medical_entities" USING btree ("created_at");
  CREATE INDEX "medical_entities__status_idx" ON "medical_entities" USING btree ("_status");
  CREATE INDEX "medical_entities_rels_order_idx" ON "medical_entities_rels" USING btree ("order");
  CREATE INDEX "medical_entities_rels_parent_idx" ON "medical_entities_rels" USING btree ("parent_id");
  CREATE INDEX "medical_entities_rels_path_idx" ON "medical_entities_rels" USING btree ("path");
  CREATE INDEX "medical_entities_rels_research_evidence_id_idx" ON "medical_entities_rels" USING btree ("research_evidence_id");
  CREATE INDEX "medical_entities_rels_taxonomies_id_idx" ON "medical_entities_rels" USING btree ("taxonomies_id");
  CREATE INDEX "_medical_entities_v_version_aliases_order_idx" ON "_medical_entities_v_version_aliases" USING btree ("_order");
  CREATE INDEX "_medical_entities_v_version_aliases_parent_id_idx" ON "_medical_entities_v_version_aliases" USING btree ("_parent_id");
  CREATE INDEX "_medical_entities_v_version_relationships_order_idx" ON "_medical_entities_v_version_relationships" USING btree ("_order");
  CREATE INDEX "_medical_entities_v_version_relationships_parent_id_idx" ON "_medical_entities_v_version_relationships" USING btree ("_parent_id");
  CREATE INDEX "_medical_entities_v_version_relationships_target_idx" ON "_medical_entities_v_version_relationships" USING btree ("target_id");
  CREATE INDEX "_medical_entities_v_version_relationships_evidence_idx" ON "_medical_entities_v_version_relationships" USING btree ("evidence_id");
  CREATE INDEX "_medical_entities_v_parent_idx" ON "_medical_entities_v" USING btree ("parent_id");
  CREATE INDEX "_medical_entities_v_version_version_stable_id_idx" ON "_medical_entities_v" USING btree ("version_stable_id");
  CREATE INDEX "_medical_entities_v_version_version_entity_type_idx" ON "_medical_entities_v" USING btree ("version_entity_type");
  CREATE INDEX "_medical_entities_v_version_version_updated_at_idx" ON "_medical_entities_v" USING btree ("version_updated_at");
  CREATE INDEX "_medical_entities_v_version_version_created_at_idx" ON "_medical_entities_v" USING btree ("version_created_at");
  CREATE INDEX "_medical_entities_v_version_version__status_idx" ON "_medical_entities_v" USING btree ("version__status");
  CREATE INDEX "_medical_entities_v_created_at_idx" ON "_medical_entities_v" USING btree ("created_at");
  CREATE INDEX "_medical_entities_v_updated_at_idx" ON "_medical_entities_v" USING btree ("updated_at");
  CREATE INDEX "_medical_entities_v_latest_idx" ON "_medical_entities_v" USING btree ("latest");
  CREATE INDEX "_medical_entities_v_rels_order_idx" ON "_medical_entities_v_rels" USING btree ("order");
  CREATE INDEX "_medical_entities_v_rels_parent_idx" ON "_medical_entities_v_rels" USING btree ("parent_id");
  CREATE INDEX "_medical_entities_v_rels_path_idx" ON "_medical_entities_v_rels" USING btree ("path");
  CREATE INDEX "_medical_entities_v_rels_research_evidence_id_idx" ON "_medical_entities_v_rels" USING btree ("research_evidence_id");
  CREATE INDEX "_medical_entities_v_rels_taxonomies_id_idx" ON "_medical_entities_v_rels" USING btree ("taxonomies_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_medical_entities_fk" FOREIGN KEY ("medical_entities_id") REFERENCES "public"."medical_entities"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_medical_entities_id_idx" ON "payload_locked_documents_rels" USING btree ("medical_entities_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "medical_entities_aliases" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "medical_entities_relationships" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "medical_entities" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "medical_entities_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_medical_entities_v_version_aliases" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_medical_entities_v_version_relationships" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_medical_entities_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_medical_entities_v_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "medical_entities_aliases" CASCADE;
  DROP TABLE "medical_entities_relationships" CASCADE;
  DROP TABLE "medical_entities" CASCADE;
  DROP TABLE "medical_entities_rels" CASCADE;
  DROP TABLE "_medical_entities_v_version_aliases" CASCADE;
  DROP TABLE "_medical_entities_v_version_relationships" CASCADE;
  DROP TABLE "_medical_entities_v" CASCADE;
  DROP TABLE "_medical_entities_v_rels" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_medical_entities_fk";
  
  DROP INDEX "payload_locked_documents_rels_medical_entities_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "medical_entities_id";
  DROP TYPE "public"."enum_medical_entities_relationships_relation_type";
  DROP TYPE "public"."enum_medical_entities_entity_type";
  DROP TYPE "public"."enum_medical_entities_entity_status";
  DROP TYPE "public"."enum_medical_entities_status";
  DROP TYPE "public"."enum__medical_entities_v_version_relationships_relation_type";
  DROP TYPE "public"."enum__medical_entities_v_version_entity_type";
  DROP TYPE "public"."enum__medical_entities_v_version_entity_status";
  DROP TYPE "public"."enum__medical_entities_v_version_status";`)
}
