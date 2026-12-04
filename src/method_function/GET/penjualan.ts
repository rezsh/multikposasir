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
import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { get_user_toko_context, resolve_query_toko_ids } from "../../utils/toko_scope";

export default async function(req: Request, url: URL, user_info: user_session_interface) {
    const { ctx, error } = await get_user_toko_context(user_info);
    if (error || !ctx) return error || new Response("0", { status: 403 });

    if (!(
        ctx.permission_level & (
            global.permissions.ADMINISTRATOR |
            global.permissions.MANAGE_PEMBUKUAN
        )
    )) return new Response("0", {status: 403});

    const db = global.database;
    const { penjualan, users, toko } = global.schema;
    const user_input = url.searchParams;
    const tanggal_start = Number(user_input.get("tanggal_start"));
    const tanggal_end = Number(user_input.get("tanggal_end"));
    const id = Number(user_input.get("id"));

    let res;
    const baseQuery = db
        .select({
            id: penjualan.id,
            toko_id: penjualan.toko_id,
            nama_toko: toko.nama,
            kasir_id: penjualan.kasir_id,
            no_struk: penjualan.no_struk,
            total_barang: penjualan.total_barang,
            total_harga_modal: penjualan.total_harga_modal,
            total_harga_jual: penjualan.total_harga_jual,
            tanggal_key: penjualan.tanggal_key,
            created_ms: penjualan.created_ms,
            modified_ms: penjualan.modified_ms,
            nama_kasir: users.full_name,
            kasir_profile_img: users.profile_img
        })
        .from(penjualan)
        .leftJoin(users, eq(users.id, penjualan.kasir_id))
        .leftJoin(toko, eq(toko.id, penjualan.toko_id));

    if (
        Number.isNaN(id) || !id
    ) {
        if (
            Number.isNaN(tanggal_start) || !tanggal_start ||
            Number.isNaN(tanggal_end) || !tanggal_end
        ) return new Response("Bad Request", { status: 400 });

        const scopeRes = resolve_query_toko_ids(ctx, url);
        if (scopeRes.error || !scopeRes.toko_ids) return scopeRes.error || new Response("0", { status: 403 });

        res = await baseQuery.where(
            and(
                gte(penjualan.tanggal_key, tanggal_start),
                lte(penjualan.tanggal_key, tanggal_end),
                inArray(penjualan.toko_id, scopeRes.toko_ids)
            )
        );
    } else {
        res = await baseQuery
            .where(and(eq(penjualan.id, id), inArray(penjualan.toko_id, ctx.allowed_toko_ids)))
            .limit(1)
        .then((r: any) => r[0]);
    }

    return new Response(JSON.stringify(res), {status: 200});
}
