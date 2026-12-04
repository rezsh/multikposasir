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

import { user_session_interface } from "../../user_session/user_session";
import { global } from "../../global";
import { sql, and, gte, lte, inArray } from "drizzle-orm";
import { get_user_toko_context, resolve_query_toko_ids } from "../../utils/toko_scope";

export default async function(req: Request, url: URL, user_info: user_session_interface) {
    const { ctx, error } = await get_user_toko_context(user_info);
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const user_input = url.searchParams;
    const tanggal_start = Number(user_input.get("tanggal_start"));
    const tanggal_end = Number(user_input.get("tanggal_end"));

    if (
        Number.isNaN(tanggal_start) || !tanggal_start ||
        Number.isNaN(tanggal_end) || !tanggal_end
    ) return new Response("Bad Request", {status: 400});

    const scopeRes = resolve_query_toko_ids(ctx, url);
    if (scopeRes.error || !scopeRes.toko_ids) return scopeRes.error || new Response("0", { status: 403 });

    const db = global.database;
    const { penjualan_item } = global.schema;

    const res = await db
        .select({
            nama_barang: penjualan_item.nama_barang,
            jumlah: sql<number>`sum(${penjualan_item.jumlah})`.as('jumlah')
        })
        .from(penjualan_item)
        .where(and(
            gte(penjualan_item.tanggal_key, tanggal_start),
            lte(penjualan_item.tanggal_key, tanggal_end),
            inArray(penjualan_item.toko_id, scopeRes.toko_ids)
        ))
    .groupBy(penjualan_item.nama_barang);

    return new Response(JSON.stringify(res), {status: 200});
}
