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

import { and, eq, sql } from "drizzle-orm";
import { global } from "../../global";
import { authorize_toko_request } from "../../utils/toko_scope";

export default async function(req: Request, token: string) {
    const { ctx, error } = await authorize_toko_request(
        token,
        global.permissions.ADMINISTRATOR | global.permissions.MANAGE_PEMBUKUAN | global.permissions.MANAGE_BARANG
    );
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const db = global.database;
    const { retur_barang, barang } = global.schema;
    const user_input = new URLSearchParams(await req.text());

    const id = Number(user_input.get("id"));
    const tanggal_key = Number(user_input.get("tanggal_key"));
    const deskripsi = user_input.get("deskripsi");
    const jumlah_barang = Number(user_input.get("jumlah_barang"));

    if (
        Number.isNaN(id) || !id ||
        Number.isNaN(tanggal_key) || !tanggal_key ||
        !deskripsi ||
        Number.isNaN(jumlah_barang) || !jumlah_barang
    ) return new Response("Bad Request", {status: 400});

    const now = Date.now();

    const res = await db.select({ jumlah_barang: retur_barang.jumlah_barang, barang_id: retur_barang.barang_id })
        .from(retur_barang)
        .where(and(eq(retur_barang.id, id), eq(retur_barang.tanggal_key, tanggal_key), eq(retur_barang.toko_id, ctx.active_toko_id)))
        .limit(1)
    .then((r: any) => r[0]);


    if (!res) return new Response("Not Found", {status: 404});

    let stok_barang;
    try {
        stok_barang = await db.transaction(async (trx: any) => {
            await trx
                .update(retur_barang)
                .set({
                    deskripsi,
                    jumlah_barang,
                    modified_ms: now
                })
                .where(and(eq(retur_barang.id, id), eq(retur_barang.tanggal_key, tanggal_key), eq(retur_barang.toko_id, ctx.active_toko_id)))
            .execute();

            await trx
                .update(barang)
                .set({
                    stok_barang: sql`${barang.stok_barang} + ${res.jumlah_barang - jumlah_barang}`
                })
                .where(and(eq(barang.id, res.barang_id), eq(barang.toko_id, ctx.active_toko_id)))
            .execute();

            return (await trx.select({ stok_barang: barang.stok_barang }).from(barang).where(eq(barang.id, res.barang_id)).limit(1).then((r: any) => r[0]))?.stok_barang;
        });
    } catch(e) {
        console.log("An error occured in PATCH Method at /retur_barang:", e);
        return new Response("Internal Server Error", {status: 500});
    }

    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 7,
        code: "UPDATE_RETUR_BARANG",
        data: {
            id,
            tanggal_key,
            deskripsi,
            jumlah_barang,
            modified_ms: now
        }
    }));
    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 2,
        code: "UPDATE_BARANG",
        data: {
            id: res.barang_id,
            stok_barang
        }
    }))

    return new Response("", {status: 200});
}