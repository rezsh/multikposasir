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
import { eq, and, gte, lte, inArray } from "drizzle-orm";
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
    const { pembukuan, toko } = global.schema;
    const user_input = url.searchParams;
    const tanggal_start = Number(user_input.get("tanggal_start"));
    const tanggal_end = Number(user_input.get("tanggal_end"));
    const id = Number(user_input.get("id"));

    const baseSelect = {
        id: pembukuan.id,
        toko_id: pembukuan.toko_id,
        nama_toko: toko.nama,
        tipe: pembukuan.tipe,
        deskripsi: pembukuan.deskripsi,
        jumlah_uang: pembukuan.jumlah_uang,
        referensi_id: pembukuan.referensi_id,
        tanggal_key: pembukuan.tanggal_key,
        created_ms: pembukuan.created_ms,
        modified_ms: pembukuan.modified_ms,
    };

    let res;
    if (
        !Number.isNaN(id) && id
    ) {
        res = await db
            .select(baseSelect)
            .from(pembukuan)
            .leftJoin(toko, eq(toko.id, pembukuan.toko_id))
            .where(
                and(
                    eq(pembukuan.tipe, 1),
                    eq(pembukuan.id, id),
                    inArray(pembukuan.toko_id, ctx.allowed_toko_ids)
                )
            )
            .limit(1)
        .then((r: any) => r[0]);
    } else {
        if (
            Number.isNaN(tanggal_start) || !tanggal_start ||
            Number.isNaN(tanggal_end) || !tanggal_end
        ) return new Response("Bad Request", { status: 400 });

        const scopeRes = resolve_query_toko_ids(ctx, url);
        if (scopeRes.error || !scopeRes.toko_ids) return scopeRes.error || new Response("0", { status: 403 });

        res = await db
            .select(baseSelect)
            .from(pembukuan)
            .leftJoin(toko, eq(toko.id, pembukuan.toko_id))
        .where(
            and(
                eq(pembukuan.tipe, 1),
                gte(pembukuan.tanggal_key, tanggal_start),
                lte(pembukuan.tanggal_key, tanggal_end),
                inArray(pembukuan.toko_id, scopeRes.toko_ids)
            )
        );
    }

    return new Response(JSON.stringify(res), {status: 200});
}
