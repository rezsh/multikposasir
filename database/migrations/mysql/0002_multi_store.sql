CREATE TABLE `toko` (
	`id` int AUTO_INCREMENT NOT NULL,
	`nama` text NOT NULL,
	`deskripsi` text,
	`alamat` text,
	`telepon` text,
	`receipt_enabled` int NOT NULL DEFAULT 0,
	`receipt_content` text,
	`is_active` int NOT NULL DEFAULT 1,
	`created_ms` bigint NOT NULL,
	`modified_ms` bigint NOT NULL,
	CONSTRAINT `toko_id` PRIMARY KEY(`id`)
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
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `toko` WHERE `id` = 1);
--> statement-breakpoint
CREATE TABLE `user_toko` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` int NOT NULL,
	`toko_id` int NOT NULL,
	`created_ms` bigint NOT NULL,
	CONSTRAINT `user_toko_id` PRIMARY KEY(`id`),
	CONSTRAINT `user_toko_user_toko_unique` UNIQUE(`user_id`,`toko_id`)
);
--> statement-breakpoint
ALTER TABLE `barang` DROP INDEX `barang_barcode_barang_unique`;--> statement-breakpoint
ALTER TABLE `kategori_barang` DROP INDEX `kategori_barang_nama_kategori_unique`;--> statement-breakpoint
ALTER TABLE `barang` MODIFY COLUMN `barcode_barang` varchar(255);--> statement-breakpoint
ALTER TABLE `kategori_barang` MODIFY COLUMN `nama_kategori` varchar(255) NOT NULL;--> statement-breakpoint
ALTER TABLE `barang` ADD `toko_id` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `barang_masuk` ADD `toko_id` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `kategori_barang` ADD `toko_id` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `pembukuan` ADD `toko_id` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `penjualan` ADD `toko_id` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `penjualan_item` ADD `toko_id` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `retur_barang` ADD `toko_id` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `user_sessions` ADD `active_toko_id` int;--> statement-breakpoint
ALTER TABLE `barang` ADD CONSTRAINT `barang_toko_barcode_unique` UNIQUE(`toko_id`,`barcode_barang`);--> statement-breakpoint
ALTER TABLE `kategori_barang` ADD CONSTRAINT `kategori_barang_toko_nama_unique` UNIQUE(`toko_id`,`nama_kategori`);--> statement-breakpoint
ALTER TABLE `user_toko` ADD CONSTRAINT `user_toko_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `user_toko` ADD CONSTRAINT `user_toko_toko_id_toko_id_fk` FOREIGN KEY (`toko_id`) REFERENCES `toko`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `user_toko_user_id_idx` ON `user_toko` (`user_id`);--> statement-breakpoint
CREATE INDEX `user_toko_toko_id_idx` ON `user_toko` (`toko_id`);--> statement-breakpoint
ALTER TABLE `barang` ADD CONSTRAINT `barang_toko_id_toko_id_fk` FOREIGN KEY (`toko_id`) REFERENCES `toko`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `barang_masuk` ADD CONSTRAINT `barang_masuk_toko_id_toko_id_fk` FOREIGN KEY (`toko_id`) REFERENCES `toko`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `kategori_barang` ADD CONSTRAINT `kategori_barang_toko_id_toko_id_fk` FOREIGN KEY (`toko_id`) REFERENCES `toko`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `pembukuan` ADD CONSTRAINT `pembukuan_toko_id_toko_id_fk` FOREIGN KEY (`toko_id`) REFERENCES `toko`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `penjualan` ADD CONSTRAINT `penjualan_toko_id_toko_id_fk` FOREIGN KEY (`toko_id`) REFERENCES `toko`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `penjualan_item` ADD CONSTRAINT `penjualan_item_toko_id_toko_id_fk` FOREIGN KEY (`toko_id`) REFERENCES `toko`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `retur_barang` ADD CONSTRAINT `retur_barang_toko_id_toko_id_fk` FOREIGN KEY (`toko_id`) REFERENCES `toko`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `user_sessions` ADD CONSTRAINT `user_sessions_active_toko_id_toko_id_fk` FOREIGN KEY (`active_toko_id`) REFERENCES `toko`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `barang_toko_id_idx` ON `barang` (`toko_id`);--> statement-breakpoint
CREATE INDEX `barang_masuk_toko_id_idx` ON `barang_masuk` (`toko_id`);--> statement-breakpoint
CREATE INDEX `kategori_barang_toko_id_idx` ON `kategori_barang` (`toko_id`);--> statement-breakpoint
CREATE INDEX `pembukuan_toko_id_idx` ON `pembukuan` (`toko_id`);--> statement-breakpoint
CREATE INDEX `penjualan_toko_id_idx` ON `penjualan` (`toko_id`);--> statement-breakpoint
CREATE INDEX `penjualan_item_toko_id_idx` ON `penjualan_item` (`toko_id`);--> statement-breakpoint
CREATE INDEX `retur_barang_toko_id_idx` ON `retur_barang` (`toko_id`);