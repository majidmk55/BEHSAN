import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "pages_text_slots" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"text" varchar
  );
  
  CREATE TABLE "_pages_v_version_text_slots" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  ALTER TABLE "pages_text_slots" ADD CONSTRAINT "pages_text_slots_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_text_slots" ADD CONSTRAINT "_pages_v_version_text_slots_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_text_slots_order_idx" ON "pages_text_slots" USING btree ("_order");
  CREATE INDEX "pages_text_slots_parent_id_idx" ON "pages_text_slots" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_version_text_slots_order_idx" ON "_pages_v_version_text_slots" USING btree ("_order");
  CREATE INDEX "_pages_v_version_text_slots_parent_id_idx" ON "_pages_v_version_text_slots" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "pages_text_slots" CASCADE;
  DROP TABLE "_pages_v_version_text_slots" CASCADE;`)
}
