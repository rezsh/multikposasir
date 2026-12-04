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
import { eq, or, like, gt, and } from "drizzle-orm";
import { get_user_toko_context } from "../../utils/toko_scope";

export default async function(req: Request, url: URL, user_info: user_session_interface) {
    const { ctx, error } = await get_user_toko_context(user_info);
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const user_input = url.searchParams;
    const barang_name = <string>user_input.get("barang"); // nama barang and barcode barang
    const bm = <string>user_input.get("bm"); // apakah cari barang ini untuk barang masuk?

    const allowedMask = bm
        ? (global.permissions.ADMINISTRATOR | global.permissions.MANAGE_BARANG)
        : (global.permissions.ADMINISTRATOR | global.permissions.MANAGE_BARANG | global.permissions.KASIR | global.permissions.MANAGE_PEMBUKUAN);

    if (!(ctx.permission_level & allowedMask)) {
        return new Response("0", { status: 403 });
    }

    if (!barang_name) return new Response("Bad Request", {status: 400});

    const db = global.database;
    const { barang } = global.schema;

    const searchCondition = or(
        eq(barang.barcode_barang, barang_name),
        like(barang.nama_barang, `%${barang_name}%`)
    );

    let res;
    if (bm) {
        res = await db
            .select()
            .from(barang)
            .where(and(eq(barang.toko_id, ctx.active_toko_id), searchCondition));
    } else {
        res = await db
            .select()
            .from(barang)
            .where(and(eq(barang.toko_id, ctx.active_toko_id), gt(barang.stok_barang, 0), searchCondition));
    }
    
    return new Response(JSON.stringify(res), {status: 200});
}
