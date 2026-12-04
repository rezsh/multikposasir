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
import { eq, isNull } from "drizzle-orm";

export default async function(db: MigrationDb, dbType: DatabaseType) {
    const schema = (await import(`../../../src/database/schema/${dbType}`)) as MigrationSchema;
    const now = Date.now();

    await db
        .update(schema.toko)
        .set({
            created_ms: now,
            modified_ms: now,
        })
        .where(eq(schema.toko.created_ms, 0));

    const allUsers = await db.select({ id: schema.users.id, role_id: schema.users.role_id }).from(schema.users);
    const existingLinks = await db.select({ user_id: schema.user_toko.user_id }).from(schema.user_toko);
    const linkedSet = new Set(existingLinks.map((r: any) => Number(r.user_id)));

    for (const u of allUsers) {
        if (!linkedSet.has(Number(u.id))) {
            await db.insert(schema.user_toko).values({
                user_id: u.id,
                toko_id: 1,
                created_ms: now,
            });
        }
    }

    await db
        .update(schema.user_sessions)
        .set({ active_toko_id: 1 })
        .where(isNull(schema.user_sessions.active_toko_id));
}
