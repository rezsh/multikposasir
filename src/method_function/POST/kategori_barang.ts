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
    const schema = global.schema;
    const user_input = new URLSearchParams(await req.text());

    const nama_kategori = <string>user_input.get("nama_kategori");

    if (!nama_kategori) return new Response("Bad Request", {status: 400});

    const now = Date.now();
    let last_row;
    try {
        const [result] = await db.insert(schema.kategori_barang).values({
            toko_id: ctx.active_toko_id,
            nama_kategori,
            created_ms: now,
            modified_ms: now
        }).returning();
        last_row = Number(result.id);
    } catch (e) {
        if (check_sql_is_duplicate_error(e)) return new Response("1", {status: 403});
        console.log("An error occured in POST Method at /kategori_barang:", e);
        return new Response("Internal Server Error", { status: 500 });
    }

    if (!last_row) return new Response("Internal Server Error", { status: 500 });

    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 3,
        code: "TAMBAH_KATEGORI",
        data: {
            id: last_row,
            nama_kategori
        }
    }));

    return new Response(JSON.stringify({
        id: last_row,
        nama_kategori
    }), {status: 200});
}