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
        global.permissions.ADMINISTRATOR | global.permissions.MANAGE_PEMBUKUAN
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
    ) return new Response("", {status: 400});

    try {
        const res = await db
            .select({id: schema.pembukuan.id})
            .from(schema.pembukuan)
            .where(and(
                eq(schema.pembukuan.id, id),
                eq(schema.pembukuan.tanggal_key, tanggal_key),
                eq(schema.pembukuan.tipe, 1),
                eq(schema.pembukuan.toko_id, ctx.active_toko_id)
            ))
        .limit(1);

        if (res.length > 0) {
            await db
                .delete(schema.pembukuan)
                .where(and(
                    eq(schema.pembukuan.id, id),
                    eq(schema.pembukuan.tanggal_key, tanggal_key),
                    eq(schema.pembukuan.tipe, 1),
                    eq(schema.pembukuan.toko_id, ctx.active_toko_id)
                ))
            .execute();

            global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
                type: 5,
                code: "DELETE_PENGELUARAN",
                data: {
                    id,
                    tanggal_key
                }
            }));
        }
    } catch(e) {
        console.log("An error occured in DELETE Method at /pengeluaran:", e);
        return new Response("Internal Server Error", {status: 500});
    }
            
    return new Response("", {status: 200});
}
