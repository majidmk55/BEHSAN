import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "_navigation_menu_items_v" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "_navigation_menu_items_v" CASCADE;
  DROP INDEX "navigation_menu_items__status_idx";
  DROP INDEX "taxonomies_slug_idx";
  ALTER TABLE "navigation_menu_items" ALTER COLUMN "menu_id" SET NOT NULL;
  ALTER TABLE "navigation_menu_items" ALTER COLUMN "label" SET NOT NULL;
  ALTER TABLE "navigation_menu_items" ALTER COLUMN "sort_order" SET NOT NULL;
  CREATE UNIQUE INDEX "taxonomies_slug_idx" ON "taxonomies" USING btree ("slug");
  ALTER TABLE "navigation_menu_items" DROP COLUMN "_status";
  DROP TYPE "public"."enum_navigation_menu_items_status";
  DROP TYPE "public"."enum__navigation_menu_items_v_version_status";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_navigation_menu_items_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__navigation_menu_items_v_version_status" AS ENUM('draft', 'published');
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
  
  DROP INDEX "taxonomies_slug_idx";
  ALTER TABLE "navigation_menu_items" ALTER COLUMN "menu_id" DROP NOT NULL;
  ALTER TABLE "navigation_menu_items" ALTER COLUMN "label" DROP NOT NULL;
  ALTER TABLE "navigation_menu_items" ALTER COLUMN "sort_order" DROP NOT NULL;
  ALTER TABLE "navigation_menu_items" ADD COLUMN "_status" "enum_navigation_menu_items_status" DEFAULT 'draft';
  ALTER TABLE "_navigation_menu_items_v" ADD CONSTRAINT "_navigation_menu_items_v_parent_id_navigation_menu_items_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."navigation_menu_items"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_navigation_menu_items_v" ADD CONSTRAINT "_navigation_menu_items_v_version_menu_id_navigation_menus_id_fk" FOREIGN KEY ("version_menu_id") REFERENCES "public"."navigation_menus"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_navigation_menu_items_v" ADD CONSTRAINT "_navigation_menu_items_v_version_parent_id_navigati_afc644f6_fk" FOREIGN KEY ("version_parent_id") REFERENCES "public"."navigation_menu_items"("id") ON DELETE set null ON UPDATE no action;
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
  CREATE INDEX "navigation_menu_items__status_idx" ON "navigation_menu_items" USING btree ("_status");
  CREATE INDEX "taxonomies_slug_idx" ON "taxonomies" USING btree ("slug");`)
}
