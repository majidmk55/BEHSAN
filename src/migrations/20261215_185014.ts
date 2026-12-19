import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_navigation_menus_placement" AS ENUM('primary', 'footer', 'utility');
  CREATE TYPE "public"."enum_navigation_menus_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__navigation_menus_v_version_placement" AS ENUM('primary', 'footer', 'utility');
  CREATE TYPE "public"."enum__navigation_menus_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_navigation_menu_items_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__navigation_menu_items_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_taxonomies_taxonomy_type" AS ENUM('service', 'content', 'article', 'medical_news', 'topic');
  CREATE TYPE "public"."enum_taxonomies_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__taxonomies_v_version_taxonomy_type" AS ENUM('service', 'content', 'article', 'medical_news', 'topic');
  CREATE TYPE "public"."enum__taxonomies_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "pages_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"taxonomies_id" integer
  );
  
  CREATE TABLE "_pages_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"taxonomies_id" integer
  );
  
  CREATE TABLE "navigation_menus" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"slug" varchar,
  	"placement" "enum_navigation_menus_placement",
  	"status" "enum_navigation_menus_status" DEFAULT 'draft',
  	"review_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_navigation_menus_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_navigation_menus_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_placement" "enum__navigation_menus_v_version_placement",
  	"version_status" "enum__navigation_menus_v_version_status" DEFAULT 'draft',
  	"version_review_notes" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__navigation_menus_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "navigation_menu_items" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"menu_id" integer,
  	"parent_id" integer,
  	"label" varchar,
  	"route_path" varchar,
  	"sort_order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_navigation_menu_items_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_navigation_menu_items_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_menu_id" integer,
  	"version_parent_id" integer,
  	"version_label" varchar,
  	"version_route_path" varchar,
  	"version_sort_order" numeric DEFAULT 0,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__navigation_menu_items_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "taxonomies" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"slug" varchar,
  	"taxonomy_type" "enum_taxonomies_taxonomy_type",
  	"parent_id" integer,
  	"description" varchar,
  	"status" "enum_taxonomies_status" DEFAULT 'draft',
  	"review_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_taxonomies_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_taxonomies_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_slug" varchar,
  	"version_taxonomy_type" "enum__taxonomies_v_version_taxonomy_type",
  	"version_parent_id" integer,
  	"version_description" varchar,
  	"version_status" "enum__taxonomies_v_version_status" DEFAULT 'draft',
  	"version_review_notes" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__taxonomies_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  ALTER TABLE "scientific_articles_rels" ADD COLUMN "taxonomies_id" integer;
  ALTER TABLE "_scientific_articles_v_rels" ADD COLUMN "taxonomies_id" integer;
  ALTER TABLE "medical_news_rels" ADD COLUMN "taxonomies_id" integer;
  ALTER TABLE "_medical_news_v_rels" ADD COLUMN "taxonomies_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "navigation_menus_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "navigation_menu_items_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "taxonomies_id" integer;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_taxonomies_fk" FOREIGN KEY ("taxonomies_id") REFERENCES "public"."taxonomies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_taxonomies_fk" FOREIGN KEY ("taxonomies_id") REFERENCES "public"."taxonomies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_navigation_menus_v" ADD CONSTRAINT "_navigation_menus_v_parent_id_navigation_menus_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."navigation_menus"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "navigation_menu_items" ADD CONSTRAINT "navigation_menu_items_menu_id_navigation_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."navigation_menus"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "navigation_menu_items" ADD CONSTRAINT "navigation_menu_items_parent_id_navigation_menu_items_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."navigation_menu_items"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_navigation_menu_items_v" ADD CONSTRAINT "_navigation_menu_items_v_parent_id_navigation_menu_items_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."navigation_menu_items"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_navigation_menu_items_v" ADD CONSTRAINT "_navigation_menu_items_v_version_menu_id_navigation_menus_id_fk" FOREIGN KEY ("version_menu_id") REFERENCES "public"."navigation_menus"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_navigation_menu_items_v" ADD CONSTRAINT "_navigation_menu_items_v_version_parent_id_navigati_afc644f6_fk" FOREIGN KEY ("version_parent_id") REFERENCES "public"."navigation_menu_items"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "taxonomies" ADD CONSTRAINT "taxonomies_parent_id_taxonomies_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."taxonomies"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_taxonomies_v" ADD CONSTRAINT "_taxonomies_v_parent_id_taxonomies_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."taxonomies"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_taxonomies_v" ADD CONSTRAINT "_taxonomies_v_version_parent_id_taxonomies_id_fk" FOREIGN KEY ("version_parent_id") REFERENCES "public"."taxonomies"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "pages_rels_order_idx" ON "pages_rels" USING btree ("order");
  CREATE INDEX "pages_rels_parent_idx" ON "pages_rels" USING btree ("parent_id");
  CREATE INDEX "pages_rels_path_idx" ON "pages_rels" USING btree ("path");
  CREATE INDEX "pages_rels_taxonomies_id_idx" ON "pages_rels" USING btree ("taxonomies_id");
  CREATE INDEX "_pages_v_rels_order_idx" ON "_pages_v_rels" USING btree ("order");
  CREATE INDEX "_pages_v_rels_parent_idx" ON "_pages_v_rels" USING btree ("parent_id");
  CREATE INDEX "_pages_v_rels_path_idx" ON "_pages_v_rels" USING btree ("path");
  CREATE INDEX "_pages_v_rels_taxonomies_id_idx" ON "_pages_v_rels" USING btree ("taxonomies_id");
  CREATE UNIQUE INDEX "navigation_menus_slug_idx" ON "navigation_menus" USING btree ("slug");
  CREATE INDEX "navigation_menus_status_idx" ON "navigation_menus" USING btree ("status");
  CREATE INDEX "navigation_menus_updated_at_idx" ON "navigation_menus" USING btree ("updated_at");
  CREATE INDEX "navigation_menus_created_at_idx" ON "navigation_menus" USING btree ("created_at");
  CREATE INDEX "navigation_menus__status_idx" ON "navigation_menus" USING btree ("_status");
  CREATE INDEX "_navigation_menus_v_parent_idx" ON "_navigation_menus_v" USING btree ("parent_id");
  CREATE INDEX "_navigation_menus_v_version_version_slug_idx" ON "_navigation_menus_v" USING btree ("version_slug");
  CREATE INDEX "_navigation_menus_v_version_version_status_idx" ON "_navigation_menus_v" USING btree ("version_status");
  CREATE INDEX "_navigation_menus_v_version_version_updated_at_idx" ON "_navigation_menus_v" USING btree ("version_updated_at");
  CREATE INDEX "_navigation_menus_v_version_version_created_at_idx" ON "_navigation_menus_v" USING btree ("version_created_at");
  CREATE INDEX "_navigation_menus_v_version_version__status_idx" ON "_navigation_menus_v" USING btree ("version__status");
  CREATE INDEX "_navigation_menus_v_created_at_idx" ON "_navigation_menus_v" USING btree ("created_at");
  CREATE INDEX "_navigation_menus_v_updated_at_idx" ON "_navigation_menus_v" USING btree ("updated_at");
  CREATE INDEX "_navigation_menus_v_latest_idx" ON "_navigation_menus_v" USING btree ("latest");
  CREATE INDEX "navigation_menu_items_menu_idx" ON "navigation_menu_items" USING btree ("menu_id");
  CREATE INDEX "navigation_menu_items_parent_idx" ON "navigation_menu_items" USING btree ("parent_id");
  CREATE INDEX "navigation_menu_items_route_path_idx" ON "navigation_menu_items" USING btree ("route_path");
  CREATE INDEX "navigation_menu_items_sort_order_idx" ON "navigation_menu_items" USING btree ("sort_order");
  CREATE INDEX "navigation_menu_items_updated_at_idx" ON "navigation_menu_items" USING btree ("updated_at");
  CREATE INDEX "navigation_menu_items_created_at_idx" ON "navigation_menu_items" USING btree ("created_at");
  CREATE INDEX "navigation_menu_items__status_idx" ON "navigation_menu_items" USING btree ("_status");
  CREATE INDEX "_navigation_menu_items_v_parent_idx" ON "_navigation_menu_items_v" USING btree ("parent_id");
  CREATE INDEX "_navigation_menu_items_v_version_version_menu_idx" ON "_navigation_menu_items_v" USING btree ("version_menu_id");
  CREATE INDEX "_navigation_menu_items_v_version_version_parent_idx" ON "_navigation_menu_items_v" USING btree ("version_parent_id");
  CREATE INDEX "_navigation_menu_items_v_version_version_route_path_idx" ON "_navigation_menu_items_v" USING btree ("version_route_path");
  CREATE INDEX "_navigation_menu_items_v_version_version_sort_order_idx" ON "_navigation_menu_items_v" USING btree ("version_sort_order");
  CREATE INDEX "_navigation_menu_items_v_version_version_updated_at_idx" ON "_navigation_menu_items_v" USING btree ("version_updated_at");
  CREATE INDEX "_navigation_menu_items_v_version_version_created_at_idx" ON "_navigation_menu_items_v" USING btree ("version_created_at");
  CREATE INDEX "_navigation_menu_items_v_version_version__status_idx" ON "_navigation_menu_items_v" USING btree ("version__status");
  CREATE INDEX "_navigation_menu_items_v_created_at_idx" ON "_navigation_menu_items_v" USING btree ("created_at");
  CREATE INDEX "_navigation_menu_items_v_updated_at_idx" ON "_navigation_menu_items_v" USING btree ("updated_at");
  CREATE INDEX "_navigation_menu_items_v_latest_idx" ON "_navigation_menu_items_v" USING btree ("latest");
  CREATE INDEX "taxonomies_slug_idx" ON "taxonomies" USING btree ("slug");
  CREATE INDEX "taxonomies_taxonomy_type_idx" ON "taxonomies" USING btree ("taxonomy_type");
  CREATE INDEX "taxonomies_parent_idx" ON "taxonomies" USING btree ("parent_id");
  CREATE INDEX "taxonomies_status_idx" ON "taxonomies" USING btree ("status");
  CREATE INDEX "taxonomies_updated_at_idx" ON "taxonomies" USING btree ("updated_at");
  CREATE INDEX "taxonomies_created_at_idx" ON "taxonomies" USING btree ("created_at");
  CREATE INDEX "taxonomies__status_idx" ON "taxonomies" USING btree ("_status");
  CREATE INDEX "_taxonomies_v_parent_idx" ON "_taxonomies_v" USING btree ("parent_id");
  CREATE INDEX "_taxonomies_v_version_version_slug_idx" ON "_taxonomies_v" USING btree ("version_slug");
  CREATE INDEX "_taxonomies_v_version_version_taxonomy_type_idx" ON "_taxonomies_v" USING btree ("version_taxonomy_type");
  CREATE INDEX "_taxonomies_v_version_version_parent_idx" ON "_taxonomies_v" USING btree ("version_parent_id");
  CREATE INDEX "_taxonomies_v_version_version_status_idx" ON "_taxonomies_v" USING btree ("version_status");
  CREATE INDEX "_taxonomies_v_version_version_updated_at_idx" ON "_taxonomies_v" USING btree ("version_updated_at");
  CREATE INDEX "_taxonomies_v_version_version_created_at_idx" ON "_taxonomies_v" USING btree ("version_created_at");
  CREATE INDEX "_taxonomies_v_version_version__status_idx" ON "_taxonomies_v" USING btree ("version__status");
  CREATE INDEX "_taxonomies_v_created_at_idx" ON "_taxonomies_v" USING btree ("created_at");
  CREATE INDEX "_taxonomies_v_updated_at_idx" ON "_taxonomies_v" USING btree ("updated_at");
  CREATE INDEX "_taxonomies_v_latest_idx" ON "_taxonomies_v" USING btree ("latest");
  ALTER TABLE "scientific_articles_rels" ADD CONSTRAINT "scientific_articles_rels_taxonomies_fk" FOREIGN KEY ("taxonomies_id") REFERENCES "public"."taxonomies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_scientific_articles_v_rels" ADD CONSTRAINT "_scientific_articles_v_rels_taxonomies_fk" FOREIGN KEY ("taxonomies_id") REFERENCES "public"."taxonomies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "medical_news_rels" ADD CONSTRAINT "medical_news_rels_taxonomies_fk" FOREIGN KEY ("taxonomies_id") REFERENCES "public"."taxonomies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_medical_news_v_rels" ADD CONSTRAINT "_medical_news_v_rels_taxonomies_fk" FOREIGN KEY ("taxonomies_id") REFERENCES "public"."taxonomies"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_navigation_menus_fk" FOREIGN KEY ("navigation_menus_id") REFERENCES "public"."navigation_menus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_navigation_menu_items_fk" FOREIGN KEY ("navigation_menu_items_id") REFERENCES "public"."navigation_menu_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_taxonomies_fk" FOREIGN KEY ("taxonomies_id") REFERENCES "public"."taxonomies"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "scientific_articles_rels_taxonomies_id_idx" ON "scientific_articles_rels" USING btree ("taxonomies_id");
  CREATE INDEX "_scientific_articles_v_rels_taxonomies_id_idx" ON "_scientific_articles_v_rels" USING btree ("taxonomies_id");
  CREATE INDEX "medical_news_rels_taxonomies_id_idx" ON "medical_news_rels" USING btree ("taxonomies_id");
  CREATE INDEX "_medical_news_v_rels_taxonomies_id_idx" ON "_medical_news_v_rels" USING btree ("taxonomies_id");
  CREATE INDEX "payload_locked_documents_rels_navigation_menus_id_idx" ON "payload_locked_documents_rels" USING btree ("navigation_menus_id");
  CREATE INDEX "payload_locked_documents_rels_navigation_menu_items_id_idx" ON "payload_locked_documents_rels" USING btree ("navigation_menu_items_id");
  CREATE INDEX "payload_locked_documents_rels_taxonomies_id_idx" ON "payload_locked_documents_rels" USING btree ("taxonomies_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "navigation_menus" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_navigation_menus_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "navigation_menu_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_navigation_menu_items_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "taxonomies" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_taxonomies_v" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "pages_rels" CASCADE;
  DROP TABLE "_pages_v_rels" CASCADE;
  DROP TABLE "navigation_menus" CASCADE;
  DROP TABLE "_navigation_menus_v" CASCADE;
  DROP TABLE "navigation_menu_items" CASCADE;
  DROP TABLE "_navigation_menu_items_v" CASCADE;
  DROP TABLE "taxonomies" CASCADE;
  DROP TABLE "_taxonomies_v" CASCADE;
  ALTER TABLE "scientific_articles_rels" DROP CONSTRAINT "scientific_articles_rels_taxonomies_fk";
  
  ALTER TABLE "_scientific_articles_v_rels" DROP CONSTRAINT "_scientific_articles_v_rels_taxonomies_fk";
  
  ALTER TABLE "medical_news_rels" DROP CONSTRAINT "medical_news_rels_taxonomies_fk";
  
  ALTER TABLE "_medical_news_v_rels" DROP CONSTRAINT "_medical_news_v_rels_taxonomies_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_navigation_menus_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_navigation_menu_items_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_taxonomies_fk";
  
  DROP INDEX "scientific_articles_rels_taxonomies_id_idx";
  DROP INDEX "_scientific_articles_v_rels_taxonomies_id_idx";
  DROP INDEX "medical_news_rels_taxonomies_id_idx";
  DROP INDEX "_medical_news_v_rels_taxonomies_id_idx";
  DROP INDEX "payload_locked_documents_rels_navigation_menus_id_idx";
  DROP INDEX "payload_locked_documents_rels_navigation_menu_items_id_idx";
  DROP INDEX "payload_locked_documents_rels_taxonomies_id_idx";
  ALTER TABLE "scientific_articles_rels" DROP COLUMN "taxonomies_id";
  ALTER TABLE "_scientific_articles_v_rels" DROP COLUMN "taxonomies_id";
  ALTER TABLE "medical_news_rels" DROP COLUMN "taxonomies_id";
  ALTER TABLE "_medical_news_v_rels" DROP COLUMN "taxonomies_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "navigation_menus_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "navigation_menu_items_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "taxonomies_id";
  DROP TYPE "public"."enum_navigation_menus_placement";
  DROP TYPE "public"."enum_navigation_menus_status";
  DROP TYPE "public"."enum__navigation_menus_v_version_placement";
  DROP TYPE "public"."enum__navigation_menus_v_version_status";
  DROP TYPE "public"."enum_navigation_menu_items_status";
  DROP TYPE "public"."enum__navigation_menu_items_v_version_status";
  DROP TYPE "public"."enum_taxonomies_taxonomy_type";
  DROP TYPE "public"."enum_taxonomies_status";
  DROP TYPE "public"."enum__taxonomies_v_version_taxonomy_type";
  DROP TYPE "public"."enum__taxonomies_v_version_status";`)
}
