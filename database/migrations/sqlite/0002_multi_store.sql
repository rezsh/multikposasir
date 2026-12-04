CREATE TABLE `toko` (
	`id` integer PRIMARY KEY NOT NULL,
	`nama` text NOT NULL,
	`deskripsi` text,
	`alamat` text,
	`telepon` text,
	`receipt_enabled` integer DEFAULT 0 NOT NULL,
	`receipt_content` text,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_ms` integer NOT NULL,
	`modified_ms` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `toko` (`id`, `nama`, `deskripsi`, `alamat`, `telepon`, `receipt_enabled`, `receipt_content`, `is_active`, `created_ms`, `modified_ms`)
SELECT
	1,
	COALESCE(NULLIF((SELECT `value` FROM `settings` WHERE `section` = 'store' AND `key` = 'name' LIMIT 1), ''), 'Toko Utama'),
	COALESCE((SELECT `value` FROM `settings` WHERE `section` = 'store' AND `key` = 'desc' LIMIT 1), ''),
	COALESCE((SELECT `value` FROM `settings` WHERE `section` = 'store' AND `key` = 'address' LIMIT 1), ''),
	COALESCE((SELECT `value` FROM `settings` WHERE `section` = 'store' AND `key` = 'phone_num' LIMIT 1), ''),
	CASE WHEN LOWER(COALESCE((SELECT `value` FROM `settings` WHERE `section` = 'receipt' AND `key` = 'enabled' LIMIT 1), 'false')) = 'true' THEN 1 ELSE 0 END,
	COALESCE((SELECT `value` FROM `settings` WHERE `section` = 'receipt' AND `key` = 'content' LIMIT 1), ''),
	1,
	0,
	0
WHERE NOT EXISTS (SELECT 1 FROM `toko` WHERE `id` = 1);
--> statement-breakpoint
CREATE TABLE `user_toko` (
	`id` integer PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`toko_id` integer NOT NULL,
	`created_ms` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE cascade ON DELETE cascade,
	FOREIGN KEY (`toko_id`) REFERENCES `toko`(`id`) ON UPDATE cascade ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_toko_user_toko_unique` ON `user_toko` (`user_id`,`toko_id`);--> statement-breakpoint
CREATE INDEX `user_toko_user_id_idx` ON `user_toko` (`user_id`);--> statement-breakpoint
CREATE INDEX `user_toko_toko_id_idx` ON `user_toko` (`toko_id`);--> statement-breakpoint
DROP INDEX `barang_barcode_barang_unique`;--> statement-breakpoint
ALTER TABLE `barang` ADD `toko_id` integer DEFAULT 1 NOT NULL REFERENCES toko(id);--> statement-breakpoint
CREATE UNIQUE INDEX `barang_toko_barcode_unique` ON `barang` (`toko_id`,`barcode_barang`);--> statement-breakpoint
CREATE INDEX `barang_toko_id_idx` ON `barang` (`toko_id`);--> statement-breakpoint
DROP INDEX `kategori_barang_nama_kategori_unique`;--> statement-breakpoint
ALTER TABLE `kategori_barang` ADD `toko_id` integer DEFAULT 1 NOT NULL REFERENCES toko(id);--> statement-breakpoint
CREATE UNIQUE INDEX `kategori_barang_toko_nama_unique` ON `kategori_barang` (`toko_id`,`nama_kategori`);--> statement-breakpoint
CREATE INDEX `kategori_barang_toko_id_idx` ON `kategori_barang` (`toko_id`);--> statement-breakpoint
ALTER TABLE `barang_masuk` ADD `toko_id` integer DEFAULT 1 NOT NULL REFERENCES toko(id);--> statement-breakpoint
CREATE INDEX `barang_masuk_toko_id_idx` ON `barang_masuk` (`toko_id`);--> statement-breakpoint
ALTER TABLE `pembukuan` ADD `toko_id` integer DEFAULT 1 NOT NULL REFERENCES toko(id);--> statement-breakpoint
CREATE INDEX `pembukuan_toko_id_idx` ON `pembukuan` (`toko_id`);--> statement-breakpoint
ALTER TABLE `penjualan` ADD `toko_id` integer DEFAULT 1 NOT NULL REFERENCES toko(id);--> statement-breakpoint
CREATE INDEX `penjualan_toko_id_idx` ON `penjualan` (`toko_id`);--> statement-breakpoint
ALTER TABLE `penjualan_item` ADD `toko_id` integer DEFAULT 1 NOT NULL REFERENCES toko(id);--> statement-breakpoint
CREATE INDEX `penjualan_item_toko_id_idx` ON `penjualan_item` (`toko_id`);--> statement-breakpoint
ALTER TABLE `retur_barang` ADD `toko_id` integer DEFAULT 1 NOT NULL REFERENCES toko(id);--> statement-breakpoint
CREATE INDEX `retur_barang_toko_id_idx` ON `retur_barang` (`toko_id`);--> statement-breakpoint
ALTER TABLE `user_sessions` ADD `active_toko_id` integer REFERENCES toko(id);