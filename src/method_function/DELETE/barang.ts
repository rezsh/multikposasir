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

import { and, eq } from "drizzle-orm";
import { global } from "../../global";
import { authorize_toko_request } from "../../utils/toko_scope";

export default async function(req: Request, token: string) {
    const { ctx, error } = await authorize_toko_request(
        token,
        global.permissions.ADMINISTRATOR | global.permissions.MANAGE_BARANG
    );
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const db = global.database;
    const schema = global.schema;
    const user_input = new URLSearchParams(await req.text());
    
    const id = Number(user_input.get("id"));
    const force = Number(user_input.get("force"));

    if (
        Number.isNaN(id) || !id ||
        Number.isNaN(force)
    ) return new Response("Bad Request", {status: 400});
    
    const [res] = await db
        .select({kategori_barang_id: schema.barang.kategori_barang_id})
        .from(schema.barang)
        .where(and(eq(schema.barang.id, id), eq(schema.barang.toko_id, ctx.active_toko_id)))
    .limit(1);
    
    if (!res) return new Response("Not Found", { status: 404 });

    // kita perlu cek barang masuk dan barang keluar dulu nih.
    if (!force) {
        const [res_barang_masuk] = await db
            .select({barang_id: schema.barang_masuk.barang_id})
            .from(schema.barang_masuk)
            .where(and(eq(schema.barang_masuk.barang_id, id), eq(schema.barang_masuk.toko_id, ctx.active_toko_id)))
        .limit(1);

        if (res_barang_masuk) return new Response("1", {status: 403});

        const [res_retur_barang] = await db
            .select({barang_id: schema.retur_barang.barang_id})
            .from(schema.retur_barang)
            .where(and(eq(schema.retur_barang.barang_id, id), eq(schema.retur_barang.toko_id, ctx.active_toko_id)))
        .limit(1);

        if (res_retur_barang) return new Response("2", {status: 403});
    }
    
    try {
        await db
            .delete(schema.barang)
            .where(and(eq(schema.barang.id, id), eq(schema.barang.toko_id, ctx.active_toko_id)))
        .execute();

        await db
            .delete(schema.barang_masuk)
            .where(and(eq(schema.barang_masuk.barang_id, id), eq(schema.barang_masuk.toko_id, ctx.active_toko_id)))
        .execute();

        await db
            .delete(schema.retur_barang)
            .where(and(eq(schema.retur_barang.barang_id, id), eq(schema.retur_barang.toko_id, ctx.active_toko_id)))
        .execute();
    } catch (e) {
        console.log("An error occured in DELETE Method at /barang:", e);
        return new Response("Internal Server Error", { status: 500 });
    }
    
    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 2,
        code: "DELETE_BARANG",
        data: {
            id,
            kategori_barang_id: res.kategori_barang_id
        }
    }));
    
    return new Response("", {status: 200});
}
