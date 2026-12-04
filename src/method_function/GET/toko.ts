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

import { asc, eq, sql } from "drizzle-orm";
import { global } from "../../global";
import type { user_session_interface } from "../../user_session/user_session";
import { get_user_toko_context } from "../../utils/toko_scope";

export default async function(req: Request, url: URL, user_info: user_session_interface) {
    const { ctx, error } = await get_user_toko_context(user_info);
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const manage = url.searchParams.get("manage");
    if (manage) {
        if (!ctx.is_admin) return new Response("0", { status: 403 });

        const db = global.database;
        const { toko, barang, penjualan, user_toko } = global.schema;

        const stores = await db.select().from(toko).orderBy(asc(toko.id));
        const barangCounts = await db
            .select({ toko_id: barang.toko_id, count: sql<number>`count(*)`.as("count") })
            .from(barang)
            .groupBy(barang.toko_id);
        const penjualanCounts = await db
            .select({ toko_id: penjualan.toko_id, count: sql<number>`count(*)`.as("count") })
            .from(penjualan)
            .groupBy(penjualan.toko_id);
        const userCounts = await db
            .select({ toko_id: user_toko.toko_id, count: sql<number>`count(*)`.as("count") })
            .from(user_toko)
            .groupBy(user_toko.toko_id);

        const barangMap = new Map(barangCounts.map((r: any) => [Number(r.toko_id), Number(r.count)]));
        const penjualanMap = new Map(penjualanCounts.map((r: any) => [Number(r.toko_id), Number(r.count)]));
        const userMap = new Map(userCounts.map((r: any) => [Number(r.toko_id), Number(r.count)]));

        const enriched = stores.map((s: any) => ({
            ...s,
            barang_count: barangMap.get(Number(s.id)) || 0,
            penjualan_count: penjualanMap.get(Number(s.id)) || 0,
            user_count: userMap.get(Number(s.id)) || 0,
        }));

        return new Response(
            JSON.stringify({
                active_toko_id: ctx.active_toko_id,
                stores: enriched,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
        );
    }

    return new Response(
        JSON.stringify({
            active_toko_id: ctx.active_toko_id,
            active_toko: ctx.active_toko,
            stores: ctx.allowed_stores,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
    );
}
