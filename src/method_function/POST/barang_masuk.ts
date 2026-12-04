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
        global.permissions.ADMINISTRATOR | global.permissions.MANAGE_BARANG
    );
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const db = global.database;
    const schema = global.schema;
    const user_input = new URLSearchParams(await req.text());
    
    const barang_id = Number(user_input.get("barang_id"));
    const deskripsi = <string>user_input.get("deskripsi");
    const jumlah_barang = Number(user_input.get("jumlah_barang"));

    if (
        Number.isNaN(barang_id) || !barang_id ||
        Number.isNaN(jumlah_barang) || !jumlah_barang ||
        !deskripsi
    ) return new Response("Bad Request", {status: 400});
    
    const [res] = await db
        .select({id: schema.barang.id, nama_barang: schema.barang.nama_barang, stok_barang: schema.barang.stok_barang})
        .from(schema.barang)
        .where(and(eq(schema.barang.id, barang_id), eq(schema.barang.toko_id, ctx.active_toko_id)))
    .limit(1);
    
    if (!res) return new Response("1", {status: 404});
    
    const date = global.date
    const now = date.getTime();
    const tanggal_key = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    let last_row;
    
    try {
        last_row = await db.transaction(async (trx: any) => {
            const [insertResult] = await trx.insert(schema.barang_masuk).values({
                toko_id: ctx.active_toko_id,
                tanggal_key,
                barang_id,
                deskripsi,
                jumlah_barang,
                created_ms: now,
                modified_ms: now
            }).returning();

            const insertId = Number(insertResult.id);
            
            await trx
                .update(schema.barang)
                .set({
                    stok_barang: sql`stok_barang + ${jumlah_barang}`
                })
            .where(and(eq(schema.barang.id, barang_id), eq(schema.barang.toko_id, ctx.active_toko_id)));
            
            return insertId;
        });
    } catch (e) {
        console.log("An error occured in POST Method at /barang_masuk:", e);
        return new Response("Internal Server Error", { status: 500 });
    }
    
    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 6,
        code: "TAMBAH_BARANG_MASUK",
        data: {
            id: last_row,
            nama_barang: res.nama_barang,
            deskripsi,
            jumlah_barang: jumlah_barang,
            tanggal_key,
            barang_id: res.id,
            stok_barang: res.stok_barang + jumlah_barang
        }
    }));
    
    return new Response("", {status: 200});
}