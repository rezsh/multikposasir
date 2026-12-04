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
    
    const id = Number(user_input.get("id"));
    const recursive = user_input.get("recursive");
    
    if (
        Number.isNaN(id) || !id
    ) return new Response("Bad Request", {status: 400});

    const [kat] = await db
        .select({ id: schema.kategori_barang.id, nama_kategori: schema.kategori_barang.nama_kategori })
        .from(schema.kategori_barang)
        .where(and(eq(schema.kategori_barang.id, id), eq(schema.kategori_barang.toko_id, ctx.active_toko_id)))
        .limit(1);

    if (!kat) return new Response("Not Found", { status: 404 });
    if (id === 1 || kat.nama_kategori === "Tidak Ada") return new Response("1", {status: 403});

    if (!recursive) {
        const [res] = await db
            .select({exists: sql`1`.as('exists')})
            .from(schema.barang)
            .where(and(eq(schema.barang.kategori_barang_id, id), eq(schema.barang.toko_id, ctx.active_toko_id)))
        .limit(1);
        
        if (res) return new Response("2", { status: 403 });
    }
    
    try {
        await db
            .delete(schema.kategori_barang)
            .where(and(eq(schema.kategori_barang.id, id), eq(schema.kategori_barang.toko_id, ctx.active_toko_id)))
        .execute();
    } catch (e) {
        console.log("An error occured in DELETE Method at /kategori_barang:", e);
        return new Response("Internal Server Error", { status: 500 });
    }
    
    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 3,
        code: "DELETE_KATEGORI",
        data: {
            id
        }
    }));
    return new Response("", {status: 200});
}
