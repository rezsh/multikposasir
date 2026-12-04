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

import { migrate_up } from "./src/database/migrate";
import { sql } from "drizzle-orm";
import { readdirSync, statSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { loadEnvFile } from "node:process";

async function load_methods(baseDir: string, rootDir: string, cache: Record<string, any>) {
    const entries = readdirSync(baseDir);

    for (const entry of entries) {
        const fullPath = path.join(baseDir, entry);
        const stat = statSync(fullPath);

        if (stat.isDirectory()) {
            await load_methods(fullPath, rootDir, cache);
            continue;
        }

        if (!entry.endsWith(".ts")) continue;

        const relative = path.relative(rootDir, fullPath).replaceAll("\\", "/");
        const parts = relative.split("/");
        const method = parts.shift();
        const route = "/" + parts.join("/").slice(0, -3);
        const key = `${method}:${route}`;
        const mod = await import(path.resolve(fullPath));

        if (!mod.default) continue;

        cache[key] = mod.default;
    }
}

function is_truthy(val?: string): boolean {
    return val === "1" || val?.toLowerCase() === "true";
}

function has_non_empty_env(val?: string): boolean {
    return val !== undefined && val !== "";
}

function resolve_db_type(): string {
    if (has_non_empty_env(Bun.env.DB_TYPE)) return Bun.env.DB_TYPE!.trim().toLowerCase();
    if (has_non_empty_env(Bun.env.DATABASE_URL)) return "postgresql";
    return "";
}

function parse_postgres_url(rawUrl: string): Record<string, any> {
    let cleaned = rawUrl.trim();
    if (
        (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
        (cleaned.startsWith("'") && cleaned.endsWith("'"))
    ) {
        cleaned = cleaned.slice(1, -1).trim();
    }

    if (cleaned.includes("[YOUR-PASSWORD]")) {
        throw new Error(
            "DATABASE_URL still contains [YOUR-PASSWORD]. Replace [YOUR-PASSWORD] (including []) with your actual Supabase database password."
        );
    }

    if (/^https?:\/\//i.test(cleaned)) {
        throw new Error(
            "DATABASE_URL must be a PostgreSQL connection string (postgresql://...), not the HTTP Project URL."
        );
    }

    // Parse with standard URL first; if unencoded password characters (#, ?, /, @, space)
    // break URL parsing, extract components around the last '@' before host:port/db.
    try {
        const parsed = new URL(cleaned);
        if (
            (parsed.protocol === "postgres:" || parsed.protocol === "postgresql:") &&
            !parsed.hash &&
            Boolean(parsed.hostname)
        ) {
            return { connectionString: cleaned };
        }
    } catch {}

    const match = /^postgres(?:ql)?:\/\/([^:]+):(.*)@(\[[^\]]+\]|[^:@/?#]+)(?::(\d+))?(?:\/([^?#]*))?(?:\?.*)?$/i.exec(cleaned);
    if (match) {
        const [, rawUser, rawPassword, host, portStr, rawDb] = match;
        const safeDecode = (v: string) => {
            try { return decodeURIComponent(v); } catch { return v; }
        };
        return {
            user: safeDecode(rawUser),
            password: safeDecode(rawPassword),
            host,
            port: portStr ? Number(portStr) : 5432,
            database: safeDecode(rawDb || "postgres"),
        };
    }

    return { connectionString: cleaned };
}

function check_env_file() {
    const dbType = resolve_db_type();
    if (!dbType) return false;

    if (!has_non_empty_env(Bun.env.APP_LISTEN_PORT) && !has_non_empty_env(Bun.env.PORT)) {
        return false;
    }

    if (is_truthy(Bun.env.APP_USE_TLS)) {
        if (!has_non_empty_env(Bun.env.TLS_KEY_PATH) || !has_non_empty_env(Bun.env.TLS_CERT_PATH)) {
            return false;
        }
    }

    switch (dbType) {
        case "sqlite":
            return has_non_empty_env(Bun.env.DB_NAME);
        case "postgresql":
            if (has_non_empty_env(Bun.env.DATABASE_URL)) return true;
            return (
                has_non_empty_env(Bun.env.DB_NAME) &&
                has_non_empty_env(Bun.env.POSTGRES_HOST || Bun.env.POSTGRESQL_HOST) &&
                has_non_empty_env(Bun.env.POSTGRES_PORT || Bun.env.POSTGRESQL_PORT) &&
                has_non_empty_env(Bun.env.POSTGRES_USER || Bun.env.POSTGRESQL_USER) &&
                (Bun.env.POSTGRES_PASSWORD !== undefined || Bun.env.POSTGRESQL_PASSWORD !== undefined)
            );
        case "mysql":
            return (
                has_non_empty_env(Bun.env.DB_NAME) &&
                has_non_empty_env(Bun.env.MYSQL_HOST) &&
                has_non_empty_env(Bun.env.MYSQL_PORT) &&
                has_non_empty_env(Bun.env.MYSQL_USER) &&
                Bun.env.MYSQL_PASSWORD !== undefined
            );
        default:
            return false;
    }
}

async function update_old_db(db: any) {
    console.log("[LOG] Old database detected! Starting migration to new Drizzle structure...");

    const backup_table = {
        roles: [] as any[],
        users: [] as any[],
        kategori_barang: [] as any[],
        barang: [] as any[],
        barang_masuk: [] as any[],
        penjualan: [] as any[],
        penjualan_item: [] as any[],
        pembukuan: [] as any[],
        retur_barang: [] as any[],
    };

    const tableKeys = Object.keys(backup_table) as (keyof typeof backup_table)[];

    switch (Bun.env.DB_TYPE) {
        case "sqlite": {
            for (const table of tableKeys) {
                try {
                    backup_table[table] = db.all(sql.raw(`SELECT * FROM "${table}"`));
                } catch {
                    backup_table[table] = [];
                }
            }
            if (backup_table.barang.length === 0) {
                try {
                    backup_table.barang = db.all(sql.raw(`SELECT * FROM "daftar_barang"`));
                } catch {}
            }

            await db.run(sql.raw("PRAGMA foreign_keys = OFF;"));
            for (const table of [...tableKeys, "daftar_barang", "kasirku"]) {
                try { await db.run(sql.raw(`DROP TABLE IF EXISTS "${table}";`)); } catch {}
            }
            try {
                await db.run(sql.raw('DROP TABLE IF EXISTS "__kasirku_migrations";'));
                await db.run(sql.raw('DROP TABLE IF EXISTS "__drizzle_migrations";'));
            } catch {}
            await db.run(sql.raw("PRAGMA foreign_keys = ON;"));
            break;
        }
        case "mysql": {
            for (const table of tableKeys) {
                try {
                    const [rows] = await db.execute(sql.raw(`SELECT * FROM \`${table}\``));
                    backup_table[table] = Array.isArray(rows) ? rows : (rows?.rows || []);
                } catch {
                    backup_table[table] = [];
                }
            }
            if (backup_table.barang.length === 0) {
                try {
                    const [rows] = await db.execute(sql.raw("SELECT * FROM `daftar_barang`"));
                    backup_table.barang = Array.isArray(rows) ? rows : (rows?.rows || []);
                } catch {}
            }

            // Nonaktifkan pemeriksaan foreign key sementara untuk membersihkan tabel lama
            await db.execute(sql.raw("SET FOREIGN_KEY_CHECKS = 0;"));
            for (const table of [...tableKeys, "daftar_barang", "kasirku"]) {
                try { await db.execute(sql.raw(`DROP TABLE IF EXISTS \`${table}\`;`)); } catch {}
            }
            try {
                await db.execute(sql.raw('DROP TABLE IF EXISTS `__kasirku_migrations`;'));
                await db.execute(sql.raw('DROP TABLE IF EXISTS `__drizzle_migrations`;'));
            } catch {}
            await db.execute(sql.raw("SET FOREIGN_KEY_CHECKS = 1;"));
            break;
        }
        case "postgresql": {
            for (const table of tableKeys) {
                try {
                    const res = await db.execute(sql.raw(`SELECT * FROM "${table}"`));
                    backup_table[table] = res?.rows || [];
                } catch {
                    backup_table[table] = [];
                }
            }
            if (backup_table.barang.length === 0) {
                try {
                    const res = await db.execute(sql.raw(`SELECT * FROM "daftar_barang"`));
                    backup_table.barang = res?.rows || [];
                } catch {}
            }

            for (const table of [...tableKeys, "daftar_barang", "kasirku"]) {
                try { await db.execute(sql.raw(`DROP TABLE IF EXISTS "${table}" CASCADE;`)); } catch {}
            }
            try {
                await db.execute(sql.raw('DROP TABLE IF EXISTS "__kasirku_migrations" CASCADE;'));
                await db.execute(sql.raw('DROP TABLE IF EXISTS "__drizzle_migrations" CASCADE;'));
            } catch {}
            break;
        }
    }

    await migrate_up(db, Bun.env.DB_TYPE as any);
    const schema = (await import(`./src/database/schema/${Bun.env.DB_TYPE}`)) as any;

    try {
        if (backup_table.users.length > 0) await db.delete(schema.users);
        if (backup_table.roles.length > 0) await db.delete(schema.roles);
        if (backup_table.kategori_barang.length > 0) await db.delete(schema.kategori_barang);
    } catch (e) {
        console.warn("[UPDATE_OLD_DB] Gagal membersihkan data seed inisialisasi:", e);
    }

    const isPg = Bun.env.DB_TYPE === "postgresql";

    async function insertRows(tableSchema: any, rows: any[]) {
        if (!rows || rows.length === 0) return;
        const chunkSize = 100;
        for (let i = 0; i < rows.length; i += chunkSize) {
            const chunk = rows.slice(i, i + chunkSize);
            if (isPg) {
                await db.insert(tableSchema).overridingSystemValue().values(chunk);
            } else {
                await db.insert(tableSchema).values(chunk);
            }
        }
    }

    if (backup_table.roles.length > 0) await insertRows(schema.roles, backup_table.roles);
    if (backup_table.users.length > 0) await insertRows(schema.users, backup_table.users);
    if (backup_table.kategori_barang.length > 0) await insertRows(schema.kategori_barang, backup_table.kategori_barang);
    if (backup_table.barang.length > 0) await insertRows(schema.barang, backup_table.barang);
    if (backup_table.barang_masuk.length > 0) await insertRows(schema.barang_masuk, backup_table.barang_masuk);
    if (backup_table.penjualan.length > 0) await insertRows(schema.penjualan, backup_table.penjualan);
    if (backup_table.penjualan_item.length > 0) {
        const mappedItems = backup_table.penjualan_item.map((item: any) => ({
            ...item,
            total_harga_modal: item.total_harga_modal ?? (Number(item.harga_modal || 0) * Number(item.jumlah || 0)),
            total_harga_jual: item.total_harga_jual ?? (Number(item.harga_jual || 0) * Number(item.jumlah || 0)),
        }));
        await insertRows(schema.penjualan_item, mappedItems);
    }
    if (backup_table.pembukuan.length > 0) await insertRows(schema.pembukuan, backup_table.pembukuan);
    if (backup_table.retur_barang.length > 0) await insertRows(schema.retur_barang, backup_table.retur_barang);

    if (isPg) {
        for (const tableName of tableKeys) {
            try {
                await db.execute(
                    sql.raw(`SELECT setval('${tableName}_id_seq', (SELECT COALESCE(MAX(id), 1) FROM "${tableName}"));`)
                );
            } catch {}
        }
    }

    console.log("[LOG] Old database successfully ported to new Drizzle structure!");
}

async function ensure_initial_admin_and_store(global: any) {
    const { and, eq } = await import("drizzle-orm");
    const { get_password_hash_only } = await import("./src/utils/utils");
    const db = global.database;
    const schema = global.schema;

    const [adminUser] = await db
        .select({
            id: schema.users.id,
            username: schema.users.username,
            password_hash: schema.users.password_hash,
        })
        .from(schema.users)
        .where(eq(schema.users.id, 1))
        .limit(1);

    if (adminUser && !adminUser.password_hash) {
        const rawPassword = Bun.env.ADMIN_PASSWORD || "admin123";
        const adminUsername = (Bun.env.ADMIN_USERNAME || "").trim().toLowerCase();
        const adminFullName = (Bun.env.ADMIN_FULL_NAME || "").trim();
        const password_hash = get_password_hash_only(
            Bun.password.hashSync(rawPassword, {
                algorithm: "argon2id",
                timeCost: global.ph_timecost,
                memoryCost: global.ph_memorycost,
            })
        );

        const updateData: Record<string, any> = {
            password_hash,
            modified_ms: Date.now(),
        };
        if (adminUsername && /^[a-z0-9_]+$/.test(adminUsername)) {
            updateData.username = adminUsername;
        }
        if (adminFullName) {
            updateData.full_name = adminFullName;
        }

        await db
            .update(schema.users)
            .set(updateData)
            .where(eq(schema.users.id, adminUser.id));

        console.log(
            `[INIT] Administrator account initialized (username: ${updateData.username || adminUser.username}, ` +
            `password: ${Bun.env.ADMIN_PASSWORD ? "from ADMIN_PASSWORD env" : '"admin123" (please change after login)'})`
        );
    }

    const storeName = (Bun.env.STORE_NAME || "").trim();
    if (storeName) {
        const [primaryStore] = await db
            .select({ id: schema.toko.id, nama: schema.toko.nama })
            .from(schema.toko)
            .where(eq(schema.toko.id, 1))
            .limit(1);

        if (primaryStore && primaryStore.nama === "Toko Utama") {
            const now = Date.now();
            await db
                .update(schema.toko)
                .set({ nama: storeName, modified_ms: now })
                .where(eq(schema.toko.id, 1));
            await db
                .update(schema.settings)
                .set({ value: storeName, modified_ms: now })
                .where(and(eq(schema.settings.section, "store"), eq(schema.settings.key, "name")));
        }
    }
}

async function prepare() {
    console.log("[LOG] Preparing Server...");

    await mkdir("./profile_img", { recursive: true });
    const global = (await import("./src/global")).global;

    const dbType = resolve_db_type();
    if (dbType && !has_non_empty_env(Bun.env.DB_TYPE)) {
        Bun.env.DB_TYPE = dbType;
    }

    let check_old_db = 0;

    switch (dbType) {
        case "sqlite": {
            await mkdir("./database", { recursive: true });
            const dbPath = `database/${Bun.env.DB_NAME}.db`;
            const allowAutoCreate =
                is_truthy(Bun.env.AUTO_INIT_DB) ||
                is_truthy(Bun.env.RENDER) ||
                has_non_empty_env(Bun.env.ADMIN_PASSWORD);

            if (!allowAutoCreate && !(await Bun.file(dbPath).exists())) {
                throw new Error(
                    "Database configuration is invalid or the database file was not found. " +
                    "Please remove the .env file and restart the server to open the setup page."
                );
            }

            const { Database } = await import("bun:sqlite");
            const { drizzle } = await import("drizzle-orm/bun-sqlite");

            const sqlite = new Database(dbPath);
            global.database = drizzle({ client: sqlite });
            global.schema = await import("./src/database/schema/sqlite");

            check_old_db = sqlite.query(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'kasirku' LIMIT 1`).get() ? 1 : 0;
            break;
        }
        case "mysql": {
            const mysql = await import("mysql2/promise");
            const { drizzle } = await import("drizzle-orm/mysql2");

            const pool = mysql.createPool({
                host: Bun.env.MYSQL_HOST,
                port: Number(Bun.env.MYSQL_PORT),
                user: Bun.env.MYSQL_USER,
                password: Bun.env.MYSQL_PASSWORD,
                database: Bun.env.DB_NAME
            });

            global.database = drizzle({ client: pool });
            global.schema = (await import("./src/database/schema/mysql")) as any;

            const [rows] = await pool.query(`SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'kasirku' LIMIT 1`);
            check_old_db = (rows as any[]).length > 0 ? 1 : 0;
            break;
        }
        case "postgresql": {
            const { Pool } = await import("pg");
            const { drizzle } = await import("drizzle-orm/node-postgres");

            const connectionString = Bun.env.DATABASE_URL;
            const sslMode = (Bun.env.POSTGRES_SSL || "").trim().toLowerCase();
            const shouldUseSsl =
                sslMode === "true" ||
                sslMode === "require" ||
                sslMode === "no-verify" ||
                (sslMode !== "false" && (
                    is_truthy(Bun.env.RENDER) ||
                    Boolean(connectionString && /sslmode=|\.render\.com|\.neon\.tech|\.supabase\.co(m)?/i.test(connectionString))
                ));

            const poolConfig: any = connectionString
                ? parse_postgres_url(connectionString)
                : {
                    host: Bun.env.POSTGRES_HOST || Bun.env.POSTGRESQL_HOST,
                    port: Number(Bun.env.POSTGRES_PORT || Bun.env.POSTGRESQL_PORT || 5432),
                    user: Bun.env.POSTGRES_USER || Bun.env.POSTGRESQL_USER,
                    password: Bun.env.POSTGRES_PASSWORD || Bun.env.POSTGRESQL_PASSWORD,
                    database: Bun.env.DB_NAME
                };

            if (shouldUseSsl) {
                poolConfig.ssl = { rejectUnauthorized: false };
            }

            const pool = new Pool(poolConfig);
            global.database = drizzle({ client: pool });
            global.schema = (await import("./src/database/schema/postgresql")) as any;

            const result = await pool.query(`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'kasirku' LIMIT 1`);
            check_old_db = result.rows.length > 0 ? 1 : 0;

            break;
        }
        default: {
            console.log("[ERROR] Unknown database type:", dbType);
            process.exit(0);
        }
    }

    await load_methods("./src/method_function", "./src/method_function", global.method_cache);

    if (check_old_db) await update_old_db(global.database); // kita harus update old db nya jadi new db structure (yaitu ada drizzle loh ya)
    await migrate_up(global.database, dbType as any);
    await ensure_initial_admin_and_store(global);

    console.log("[LOG] All ready!");
}

if (!check_env_file()) {
    const { setup_http_main } = await import("./src/setup");
    console.log("[LOG] Config File not found! Running Setup Page...");
    const sig = await setup_http_main();
    await sig.wait();

    try {loadEnvFile();} catch {process.exit(0)}
    if (!check_env_file()) process.exit(0); // kita cek lagi dua kali
}

const { main } = await import("./src/server");
await prepare();
main();