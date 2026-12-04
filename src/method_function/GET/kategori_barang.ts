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
    const { kategori_barang } = global.schema;
    const user_input = url.searchParams;
    const id = Number(user_input.get("id"));

    let res;
    if (Number.isNaN(id) || !id) {
        res = await db
            .select()
            .from(kategori_barang)
            .where(eq(kategori_barang.toko_id, ctx.active_toko_id));
    } else {
        res = await db
            .select()
            .from(kategori_barang)
            .where(and(eq(kategori_barang.id, id), eq(kategori_barang.toko_id, ctx.active_toko_id)))
            .limit(1)
            .then((r: any) => r[0]);
    }

    return new Response(JSON.stringify(res), {status: 200});
}
