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

import { and, asc, eq, ne } from "drizzle-orm";
import { global } from "../../global";
import { authorize_toko_request, get_admin_tokens } from "../../utils/toko_scope";

export default async function(req: Request, token: string) {
    const { error } = await authorize_toko_request(token, global.permissions.ADMINISTRATOR);
    if (error) return error;

    const user_input = new URLSearchParams(await req.text());
    const id = Number(user_input.get("id"));
    const force = Number(user_input.get("force") || 0);

    if (!id || Number.isNaN(id) || Number.isNaN(force)) {
        return new Response("Bad Request", { status: 400 });
    }

    const db = global.database;
    const { toko, barang, penjualan, pembukuan, user_sessions } = global.schema;

    const [existing] = await db.select().from(toko).where(eq(toko.id, id)).limit(1);
    if (!existing) return new Response("Not Found", { status: 404 });

    const otherActive = await db
        .select({ id: toko.id })
        .from(toko)
        .where(and(eq(toko.is_active, 1), ne(toko.id, id)))
        .orderBy(asc(toko.id))
        .limit(1);

    if (otherActive.length === 0) {
        return new Response("1", { status: 403 }); // Cannot delete the last remaining active store
    }

    if (!force) {
        const [hasBarang] = await db
            .select({ id: barang.id })
            .from(barang)
            .where(eq(barang.toko_id, id))
            .limit(1);
        const [hasPenjualan] = await db
            .select({ id: penjualan.id })
            .from(penjualan)
            .where(eq(penjualan.toko_id, id))
            .limit(1);
        const [hasPembukuan] = await db
            .select({ id: pembukuan.id })
            .from(pembukuan)
            .where(eq(pembukuan.toko_id, id))
            .limit(1);

        if (hasBarang || hasPenjualan || hasPembukuan) {
            return new Response("2", { status: 403 });
        }
    }

    try {
        const affectedSessions = await db
            .select({ token: user_sessions.token })
            .from(user_sessions)
            .where(eq(user_sessions.active_toko_id, id));

        const fallbackId = Number(otherActive[0].id);

        await db
            .update(user_sessions)
            .set({ active_toko_id: fallbackId })
            .where(eq(user_sessions.active_toko_id, id));

        await db.delete(toko).where(eq(toko.id, id));

        for (const s of affectedSessions) {
            global.sse_clients.update_toko(s.token, fallbackId);
            global.sse_clients.send(s.token, JSON.stringify({ type: 1, code: "CHANGE_PROFILE" }));
        }
    } catch (e) {
        console.log("An error occured in DELETE Method at /toko:", e);
        return new Response("Internal Server Error", { status: 500 });
    }

    for (const adminToken of await get_admin_tokens()) {
        global.sse_clients.send(
            adminToken,
            JSON.stringify({
                type: 1,
                code: "REFRESH_TOKO",
            })
        );
    }

    return new Response("", { status: 200 });
}
