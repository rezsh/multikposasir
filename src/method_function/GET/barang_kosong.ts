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
import { and, eq, inArray, lte } from "drizzle-orm";
import { get_user_toko_context, resolve_query_toko_ids } from "../../utils/toko_scope";

export default async function(req: Request, url: URL, user_info: user_session_interface) {
    const { ctx, error } = await get_user_toko_context(user_info);
    if (error || !ctx) return error || new Response("0", { status: 403 });

    if (!(
        ctx.permission_level & (
            global.permissions.ADMINISTRATOR |
            global.permissions.DASHBOARD
        )
    )) return new Response("0", {status: 403});

    const scopeRes = resolve_query_toko_ids(ctx, url);
    if (scopeRes.error || !scopeRes.toko_ids) return scopeRes.error || new Response("0", { status: 403 });

    const db = global.database;
    const { barang, toko } = global.schema;

    const res = await db
        .select({
            id: barang.id,
            toko_id: barang.toko_id,
            nama_toko: toko.nama,
            nama_barang: barang.nama_barang,
            stok_barang: barang.stok_barang
        })
        .from(barang)
        .innerJoin(toko, eq(barang.toko_id, toko.id))
        .where(and(lte(barang.stok_barang, 0), inArray(barang.toko_id, scopeRes.toko_ids)));

    return new Response(JSON.stringify(res), {status: 200});
}
