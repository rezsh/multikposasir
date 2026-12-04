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

import type { DatabaseType, MigrationDb, MigrationSchema } from "../../../src/database/migrate";
import { sql } from "drizzle-orm";

export default async function(db: MigrationDb, dbType: DatabaseType) {
    const schema = (await import(`../../../src/database/schema/${dbType}`)) as MigrationSchema;
    const now = Date.now();

    // buat setting loh ya
    await db.insert(schema.settings).values([
        {
            section: "store",
            key: "name",
            value: "",
            type: "string",
            created_ms: now,
            modified_ms: now
        },
        {
            section: "store",
            key: "desc",
            value: "",
            type: "string",
            created_ms: now,
            modified_ms: now
        },
        {
            section: "store",
            key: "address",
            value: "",
            type: "string",
            created_ms: now,
            modified_ms: now
        },
        {
            section: "store",
            key: "phone_num",
            value: "",
            type: "string",
            created_ms: now,
            modified_ms: now
        },
        {
            section: "receipt",
            key: "content",
            value: "",
            type: "string",
            created_ms: now,
            modified_ms: now
        },
        {
            section: "receipt",
            key: "enabled",
            value: "false",
            type: "boolean",
            created_ms: now,
            modified_ms: now
        }
    ]);

    // ini untuk roles
    await db.insert(schema.roles).values([
        {
            name: "Administrator",
            permission_level: 1,
            created_ms: now,
            modified_ms: now
        }
    ]);

    // ini untuk users
    await db.insert(schema.users).values([
        {
            username: "admin",
            full_name: "Administrator",
            password_hash: "",
            profile_img: "",
            role_id: 1,
            created_ms: now,
            modified_ms: now
        }
    ]);

    // ini buat inisialisasi kategori barang (gunakan kolom 0000_init agar aman sebelum migrasi 0002_multi_store berjalan)
    const initKategoriQuery = sql`INSERT INTO kategori_barang (nama_kategori, created_ms, modified_ms) VALUES (${"Tidak Ada"}, ${now}, ${now})`;
    if (typeof db.run === "function") db.run(initKategoriQuery);
    else await db.execute(initKategoriQuery);
}
