CREATE TABLE "toko" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "toko_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nama" text NOT NULL,
	"deskripsi" text,
	"alamat" text,
	"telepon" text,
	"receipt_enabled" integer DEFAULT 0 NOT NULL,
	"receipt_content" text,
	"is_active" integer DEFAULT 1 NOT NULL,
	"created_ms" bigint NOT NULL,
	"modified_ms" bigint NOT NULL
);
--> statement-breakpoint
INSERT INTO "toko" ("id", "nama", "deskripsi", "alamat", "telepon", "receipt_enabled", "receipt_content", "is_active", "created_ms", "modified_ms")
OVERRIDING SYSTEM VALUE
SELECT
	1,
	COALESCE(NULLIF((SELECT "value" FROM "settings" WHERE "section" = 'store' AND "key" = 'name' LIMIT 1), ''), 'Toko Utama'),
	COALESCE((SELECT "value" FROM "settings" WHERE "section" = 'store' AND "key" = 'desc' LIMIT 1), ''),
	COALESCE((SELECT "value" FROM "settings" WHERE "section" = 'store' AND "key" = 'address' LIMIT 1), ''),
	COALESCE((SELECT "value" FROM "settings" WHERE "section" = 'store' AND "key" = 'phone_num' LIMIT 1), ''),
	CASE WHEN LOWER(COALESCE((SELECT "value" FROM "settings" WHERE "section" = 'receipt' AND "key" = 'enabled' LIMIT 1), 'false')) = 'true' THEN 1 ELSE 0 END,
	COALESCE((SELECT "value" FROM "settings" WHERE "section" = 'receipt' AND "key" = 'content' LIMIT 1), ''),
	1,
	0,
	0
WHERE NOT EXISTS (SELECT 1 FROM "toko" WHERE "id" = 1);
--> statement-breakpoint
SELECT setval(pg_get_serial_sequence('toko', 'id'), COALESCE((SELECT MAX("id") FROM "toko"), 1));
--> statement-breakpoint
CREATE TABLE "user_toko" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_toko_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer NOT NULL,
	"toko_id" integer NOT NULL,
	"created_ms" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "barang" DROP CONSTRAINT "barang_barcode_barang_unique";--> statement-breakpoint
ALTER TABLE "kategori_barang" DROP CONSTRAINT "kategori_barang_nama_kategori_unique";--> statement-breakpoint
ALTER TABLE "barang" ADD COLUMN "toko_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "barang_masuk" ADD COLUMN "toko_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "kategori_barang" ADD COLUMN "toko_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "pembukuan" ADD COLUMN "toko_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "penjualan" ADD COLUMN "toko_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "penjualan_item" ADD COLUMN "toko_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "retur_barang" ADD COLUMN "toko_id" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_sessions" ADD COLUMN "active_toko_id" integer;--> statement-breakpoint
ALTER TABLE "user_toko" ADD CONSTRAINT "user_toko_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "user_toko" ADD CONSTRAINT "user_toko_toko_id_toko_id_fk" FOREIGN KEY ("toko_id") REFERENCES "public"."toko"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "user_toko_user_toko_unique" ON "user_toko" USING btree ("user_id","toko_id");--> statement-breakpoint
CREATE INDEX "user_toko_user_id_idx" ON "user_toko" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_toko_toko_id_idx" ON "user_toko" USING btree ("toko_id");--> statement-breakpoint
ALTER TABLE "barang" ADD CONSTRAINT "barang_toko_id_toko_id_fk" FOREIGN KEY ("toko_id") REFERENCES "public"."toko"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "barang_masuk" ADD CONSTRAINT "barang_masuk_toko_id_toko_id_fk" FOREIGN KEY ("toko_id") REFERENCES "public"."toko"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "kategori_barang" ADD CONSTRAINT "kategori_barang_toko_id_toko_id_fk" FOREIGN KEY ("toko_id") REFERENCES "public"."toko"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "pembukuan" ADD CONSTRAINT "pembukuan_toko_id_toko_id_fk" FOREIGN KEY ("toko_id") REFERENCES "public"."toko"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "penjualan" ADD CONSTRAINT "penjualan_toko_id_toko_id_fk" FOREIGN KEY ("toko_id") REFERENCES "public"."toko"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "penjualan_item" ADD CONSTRAINT "penjualan_item_toko_id_toko_id_fk" FOREIGN KEY ("toko_id") REFERENCES "public"."toko"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "retur_barang" ADD CONSTRAINT "retur_barang_toko_id_toko_id_fk" FOREIGN KEY ("toko_id") REFERENCES "public"."toko"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_active_toko_id_toko_id_fk" FOREIGN KEY ("active_toko_id") REFERENCES "public"."toko"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "barang_toko_barcode_unique" ON "barang" USING btree ("toko_id","barcode_barang");--> statement-breakpoint
CREATE INDEX "barang_toko_id_idx" ON "barang" USING btree ("toko_id");--> statement-breakpoint
CREATE INDEX "barang_masuk_toko_id_idx" ON "barang_masuk" USING btree ("toko_id");--> statement-breakpoint
CREATE UNIQUE INDEX "kategori_barang_toko_nama_unique" ON "kategori_barang" USING btree ("toko_id","nama_kategori");--> statement-breakpoint
CREATE INDEX "kategori_barang_toko_id_idx" ON "kategori_barang" USING btree ("toko_id");--> statement-breakpoint
CREATE INDEX "pembukuan_toko_id_idx" ON "pembukuan" USING btree ("toko_id");--> statement-breakpoint
CREATE INDEX "penjualan_toko_id_idx" ON "penjualan" USING btree ("toko_id");--> statement-breakpoint
CREATE INDEX "penjualan_item_toko_id_idx" ON "penjualan_item" USING btree ("toko_id");--> statement-breakpoint
CREATE INDEX "retur_barang_toko_id_idx" ON "retur_barang" USING btree ("toko_id");