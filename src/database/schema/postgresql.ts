 /*
──────────────────────────────────────────────────────────────
                           KasirKu
        Simple & Efficient Point of Sale (PoS) System

            Author      : Kevin Adhaikal
            Copyright   : (C) 2026 Kevin Adhaikal
            License     : AplikasiKasir License

    Permission is granted to modify and distribute this
    software, but the author's name must not be removed
                     or altered.
──────────────────────────────────────────────────────────────
*/

import { pgTable, integer, varchar, bigint, text, index, uniqueIndex } from "drizzle-orm/pg-core";

export const toko = pgTable("toko", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    nama:
        text("nama")
        .notNull(),
    deskripsi:
        text("deskripsi"),
    alamat:
        text("alamat"),
    telepon:
        text("telepon"),
    receipt_enabled:
        integer("receipt_enabled")
        .notNull()
        .default(0),
    receipt_content:
        text("receipt_content"),
    is_active:
        integer("is_active")
        .notNull()
        .default(1),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
    modified_ms:
        bigint("modified_ms", { mode: "number" })
        .notNull(),
});

export const roles = pgTable("roles", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    name:
        varchar("name", { length: 255 })
        .unique()
        .notNull(),
    permission_level:
        integer("permission_level")
        .notNull(),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
    modified_ms:
        bigint("modified_ms", { mode: "number" })
        .notNull(),
});

export const users = pgTable("users", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    username:
        varchar("username", { length: 255 })
        .unique()
        .notNull(),
    full_name:
        text("full_name")
        .notNull(),
    password_hash:
        text("password_hash")
        .notNull(),
    profile_img:
        text("profile_img"),
    role_id:
        integer("role_id")
        .notNull()
        .references(() => roles.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
    modified_ms:
        bigint("modified_ms", { mode: "number" })
        .notNull(),
});

export const user_toko = pgTable("user_toko", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    user_id:
        integer("user_id")
        .notNull()
        .references(() => users.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    toko_id:
        integer("toko_id")
        .notNull()
        .references(() => toko.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
}, (table) => [
    uniqueIndex("user_toko_user_toko_unique").on(table.user_id, table.toko_id),
    index("user_toko_user_id_idx").on(table.user_id),
    index("user_toko_toko_id_idx").on(table.toko_id),
]);

export const kategori_barang = pgTable("kategori_barang", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    toko_id:
        integer("toko_id")
        .notNull()
        .default(1)
        .references(() => toko.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    nama_kategori:
        text("nama_kategori")
        .notNull(),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
    modified_ms:
        bigint("modified_ms", { mode: "number" })
        .notNull(),
}, (table) => [
    uniqueIndex("kategori_barang_toko_nama_unique").on(table.toko_id, table.nama_kategori),
    index("kategori_barang_toko_id_idx").on(table.toko_id),
]);

export const barang = pgTable("barang", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    toko_id:
        integer("toko_id")
        .notNull()
        .default(1)
        .references(() => toko.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    nama_barang:
        text("nama_barang")
        .notNull(),
    stok_barang:
        integer("stok_barang")
        .notNull(),
    kategori_barang_id:
        integer("kategori_barang_id")
        .notNull()
        .references(() => kategori_barang.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    harga_modal:
        integer("harga_modal")
        .notNull(),
    harga_jual:
        integer("harga_jual")
        .notNull(),
    barcode_barang:
        text("barcode_barang"),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
    modified_ms:
        bigint("modified_ms", { mode: "number" })
        .notNull(),
}, (table) => [
    uniqueIndex("barang_toko_barcode_unique").on(table.toko_id, table.barcode_barang),
    index("barang_toko_id_idx").on(table.toko_id),
]);

export const barang_masuk = pgTable("barang_masuk", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    toko_id:
        integer("toko_id")
        .notNull()
        .default(1)
        .references(() => toko.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    barang_id:
        integer("barang_id")
        .notNull()
        .references(() => barang.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    deskripsi:
        text("deskripsi")
        .notNull(),
    jumlah_barang:
        integer("jumlah_barang")
        .notNull(),
    tanggal_key:
        integer("tanggal_key")
        .notNull(),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
    modified_ms:
        bigint("modified_ms", { mode: "number" })
        .notNull(),
}, (table) => [
    index("barang_masuk_toko_id_idx").on(table.toko_id),
]);

export const penjualan = pgTable("penjualan", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    toko_id:
        integer("toko_id")
        .notNull()
        .default(1)
        .references(() => toko.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    kasir_id:
        integer("kasir_id")
        .notNull()
        .default(1)
        .references(() => users.id, {
            onDelete: "restrict",
            onUpdate: "cascade"
        }),
    no_struk:
        text("no_struk")
        .notNull(),
    total_barang:
        integer("total_barang")
        .notNull(),
    total_harga_modal:
        integer("total_harga_modal")
        .notNull(),
    total_harga_jual:
        integer("total_harga_jual")
        .notNull(),
    tanggal_key:
        integer("tanggal_key")
        .notNull(),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
    modified_ms:
        bigint("modified_ms", { mode: "number" })
        .notNull(),
}, (table) => [
    index("penjualan_toko_id_idx").on(table.toko_id),
]);

export const penjualan_item = pgTable("penjualan_item", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    toko_id:
        integer("toko_id")
        .notNull()
        .default(1)
        .references(() => toko.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    penjualan_id:
        integer("penjualan_id")
        .notNull()
        .references(() => penjualan.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    barang_id:
        integer("barang_id")
        .notNull(),
    nama_barang:
        text("nama_barang")
        .notNull(),
    jumlah:
        bigint("jumlah", { mode: "number" })
        .notNull(),
    harga_modal:
        bigint("harga_modal", { mode: "number" })
        .notNull(),
    total_harga_modal:
        bigint("total_harga_modal", { mode: "number" })
        .notNull(),
    harga_jual:
        bigint("harga_jual", { mode: "number" })
        .notNull(),
    total_harga_jual:
        bigint("total_harga_jual", { mode: "number" })
        .notNull(),
    tanggal_key:
        integer("tanggal_key")
        .notNull(),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
    modified_ms:
        bigint("modified_ms", { mode: "number" })
        .notNull(),
}, (table) => [
    index("penjualan_item_toko_id_idx").on(table.toko_id),
]);

export const pembukuan = pgTable("pembukuan", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    toko_id:
        integer("toko_id")
        .notNull()
        .default(1)
        .references(() => toko.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    tipe:
        integer("tipe")
        .notNull(),
    deskripsi:
        text("deskripsi"),
    jumlah_uang:
        integer("jumlah_uang")
        .notNull(),
    referensi_id:
        integer("referensi_id"),
    tanggal_key:
        integer("tanggal_key")
        .notNull(),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
    modified_ms:
        bigint("modified_ms", { mode: "number" })
        .notNull(),
}, (table) => [
    index("pembukuan_toko_id_idx").on(table.toko_id),
]);

export const retur_barang = pgTable("retur_barang", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    toko_id:
        integer("toko_id")
        .notNull()
        .default(1)
        .references(() => toko.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    tanggal_key:
        integer("tanggal_key")
        .notNull(),
    barang_id:
        integer("barang_id")
        .notNull()
        .references(() => barang.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    deskripsi:
        text("deskripsi"),
    jumlah_barang:
        integer("jumlah_barang")
        .notNull(),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
    modified_ms:
        bigint("modified_ms", { mode: "number" })
        .notNull(),
}, (table) => [
    index("retur_barang_toko_id_idx").on(table.toko_id),
]);

export const settings = pgTable("settings", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    section:
        text("section")
        .notNull(),
    key:
        text("key")
        .notNull(),
    value:
        text("value"),
    type:
        text("type")
        .notNull(),
    created_ms:
        bigint("created_ms", { mode: "number" }),
    modified_ms:
        bigint("modified_ms", { mode: "number" }),
});

export const user_sessions = pgTable("user_sessions", {
    id:
        integer("id")
        .primaryKey()
        .generatedAlwaysAsIdentity(),
    user_id:
        integer("user_id")
        .notNull()
        .references(() => users.id, {
            onDelete: "cascade",
            onUpdate: "cascade",
        }),
    role_id:
        integer("role_id")
        .notNull()
        .references(() => roles.id, {
            onDelete: "cascade",
            onUpdate: "cascade"
        }),
    active_toko_id:
        integer("active_toko_id")
        .references(() => toko.id, {
            onDelete: "set null",
            onUpdate: "cascade"
        }),
    token:
        text("token")
        .notNull()
        .unique(),
    is_active:
        integer("is_active")
        .notNull()
        .default(0),
    created_ms:
        bigint("created_ms", { mode: "number" })
        .notNull(),
    expired_ms:
        bigint("expired_ms", { mode: "number" })
        .notNull(),
}, (table) => [
    index("user_sessions_user_id_idx").on(table.user_id),
]);