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
import { and, eq } from "drizzle-orm";
import { get_user_toko_context } from "../../utils/toko_scope";

export default async function(req: Request, url: URL, user_info: user_session_interface) {
    const { ctx, error } = await get_user_toko_context(user_info);
    if (error || !ctx) return error || new Response("0", { status: 403 });

    if (!(
        ctx.permission_level & (
            global.permissions.ADMINISTRATOR |
            global.permissions.MANAGE_BARANG
        )
    )) return new Response("0", {status: 403});

    const db = global.database;
    const { barang } = global.schema;
    const user_input = url.searchParams;

    const id = Number(user_input.get("id"));
    if (
        Number.isNaN(id) || !id
    ) return new Response("Bad Request", {status: 400});

    const res = await db
        .select({
            nama_barang: barang.nama_barang,
            stok_barang: barang.stok_barang,
            harga_jual: barang.harga_jual
        })
        .from(barang)
    .where(and(eq(barang.kategori_barang_id, id), eq(barang.toko_id, ctx.active_toko_id)));

    return new Response(JSON.stringify(res), {status: 200});
}
