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
import { authorize_toko_request, get_admin_tokens } from "../../utils/toko_scope";

export default async function(req: Request, token: string) {
    const { ctx, error } = await authorize_toko_request(
        token,
        global.permissions.ADMINISTRATOR | global.permissions.MANAGE_PEMBUKUAN
    );
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const db = global.database;
    const schema = global.schema;
    const user_input = new URLSearchParams(await req.text());

    const deskripsi = <string>user_input.get("deskripsi");
    const nominal = Number(user_input.get("nominal"));

    if (
        !deskripsi ||
        Number.isNaN(nominal) || !nominal
    ) return new Response("Bad Reuqest", {status: 400});
    
    const date = global.date;
    const now = date.getTime();
    const date_now = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    let last_row;

    try {
        const [result] = await db.insert(schema.pembukuan).values({
            toko_id: ctx.active_toko_id,
            tipe: 1,
            deskripsi,
            jumlah_uang: nominal,
            tanggal_key: date_now,
            created_ms: now,
            modified_ms: now
        }).returning();
        last_row = Number(result.id);
    } catch (e) {
        console.log("Unexpected error in POST Method at /pengeluaran:", e);
        return new Response("Internal Server Error", { status: 500 });
    }

    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 5,
        code: "TAMBAH_PENGELUARAN",
        toko_id: ctx.active_toko_id,
        data: {
            id: last_row,
            tanggal_key: date_now
        }
    }));

    for (const adminToken of await get_admin_tokens()) {
        global.sse_clients.send(adminToken, JSON.stringify({
            type: 1,
            code: "TOKO_DATA_CHANGED",
            toko_id: ctx.active_toko_id,
        }));
    }

    return new Response("", {status: 200});
}