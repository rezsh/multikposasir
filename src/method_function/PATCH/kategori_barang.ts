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
import { check_sql_is_duplicate_error } from "../../utils/utils";
import { authorize_toko_request } from "../../utils/toko_scope";

export default async function(req: Request, token: string) {
    const { ctx, error } = await authorize_toko_request(
        token,
        global.permissions.ADMINISTRATOR | global.permissions.MANAGE_BARANG
    );
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const db = global.database;
    const { kategori_barang } = global.schema;

    const user_input = new URLSearchParams(await req.text());

    const id = Number(user_input.get("id"));
    const nama_kategori = <string>user_input.get("nama_kategori");

    if (
        Number.isNaN(id) || !id ||
        !nama_kategori
    ) return new Response("Bad Request", {status: 400});

    const [existing] = await db
        .select({ id: kategori_barang.id })
        .from(kategori_barang)
        .where(and(eq(kategori_barang.id, id), eq(kategori_barang.toko_id, ctx.active_toko_id)))
        .limit(1);
    if (!existing) return new Response("Not Found", { status: 404 });

    try {
        await db
            .update(kategori_barang)
            .set({
                nama_kategori,
                modified_ms: Date.now()
            })
            .where(and(eq(kategori_barang.id, id), eq(kategori_barang.toko_id, ctx.active_toko_id)))
        .execute();
    } catch(e) {
        if (check_sql_is_duplicate_error(e)) return new Response("1", {status: 403});
        console.log("An error occured in PATCH Method at /kategori_barang:", e)
        return new Response("Internal Server Error", {status: 500});
    }

    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 3,
        code: "UPDATE_KATEGORI",
        data: {
            id,
            nama_kategori
        }
    }));

    return new Response("", {status: 200});
}