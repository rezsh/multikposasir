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
    const schema = global.schema;
    const user_input = new URLSearchParams(await req.text());

    const id = Number(user_input.get("id"));
    const tanggal_key = Number(user_input.get("tanggal_key"));

    if (
        Number.isNaN(id) || !id ||
        Number.isNaN(tanggal_key) || !tanggal_key
    ) return new Response("Bad Request", {status: 400});

    const [res] = await db
        .select({jumlah_barang: schema.barang_masuk.jumlah_barang, barang_id: schema.barang_masuk.barang_id})
        .from(schema.barang_masuk)
        .where(and(eq(schema.barang_masuk.id, id), eq(schema.barang_masuk.tanggal_key, tanggal_key), eq(schema.barang_masuk.toko_id, ctx.active_toko_id)))
    .limit(1);

    if (!res) return new Response("Not Found", {status: 404});

    let stok_barang;
    try {
        stok_barang = await db.transaction(async (trx: any) => {
            await trx.update(schema.barang)
                .set({
                    stok_barang: sql`stok_barang - ${res.jumlah_barang}`
                })
                .where(and(eq(schema.barang.id, res.barang_id), eq(schema.barang.toko_id, ctx.active_toko_id)))
            .execute();
            
            await trx
                .delete(schema.barang_masuk)
                .where(
                    and(
                        eq(schema.barang_masuk.id, id),
                        eq(schema.barang_masuk.tanggal_key, tanggal_key),
                        eq(schema.barang_masuk.toko_id, ctx.active_toko_id)
                    )
                )
            .execute();
            
            const [row] = await trx.select({stok_barang: schema.barang.stok_barang}).from(schema.barang).where(eq(schema.barang.id, res.barang_id)).limit(1);
            return row?.stok_barang;
        });
    } catch(e) {
        return new Response("Internal Server Error", {status: 500});
    }

    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 6,
        code: "DELETE_BARANG_MASUK",
        data: {
            id,
            tanggal_key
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
