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
    const { retur_barang, barang } = global.schema;
    const user_input = url.searchParams;

    const tanggal_key = Number(user_input.get("tanggal_key"));
    if (
        Number.isNaN(tanggal_key) || !tanggal_key
    ) return new Response("Bad Reuqest", {status: 400});

    const id = Number(user_input.get("id"));
    let res;

    if (
        !Number.isNaN(id) && id
    ) {
        res = await db
            .select({
                nama_barang: barang.nama_barang,
                barcode_barang: barang.barcode_barang,
                deskripsi: retur_barang.deskripsi,
                jumlah_barang: retur_barang.jumlah_barang
            })
            .from(retur_barang)
            .innerJoin(barang, eq(barang.id, retur_barang.barang_id))
            .where(and(eq(retur_barang.id, id), eq(retur_barang.toko_id, ctx.active_toko_id)))
            .limit(1)
        .then((r: any) => r[0]);
    } else {
        res = await db
            .select({
                id: retur_barang.id,
                nama_barang: barang.nama_barang,
                deskripsi: retur_barang.deskripsi,
                jumlah_barang: retur_barang.jumlah_barang
            })
            .from(retur_barang)
            .innerJoin(barang, eq(barang.id, retur_barang.barang_id))
        .where(and(eq(retur_barang.tanggal_key, tanggal_key), eq(retur_barang.toko_id, ctx.active_toko_id)));
    }

    return new Response(JSON.stringify(res), {status: 200});
}
