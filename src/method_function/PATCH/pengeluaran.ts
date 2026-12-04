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

import { eq, and } from "drizzle-orm";
import { global } from "../../global";
import { authorize_toko_request } from "../../utils/toko_scope";

export default async function(req: Request, token: string) {
    const { ctx, error } = await authorize_toko_request(
        token,
        global.permissions.ADMINISTRATOR | global.permissions.MANAGE_PEMBUKUAN
    );
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const db = global.database;
    const { pembukuan } = global.schema;
    const user_input = new URLSearchParams(await req.text());

    const id = Number(user_input.get("id"));
    const tanggal_key = Number(user_input.get("tanggal_key"));
    const deskripsi = <string>user_input.get("deskripsi");
    const nominal = Number(user_input.get("nominal"));

    if (
        Number.isNaN(id) || !id ||
        Number.isNaN(tanggal_key) || !tanggal_key ||
        !deskripsi ||
        Number.isNaN(nominal) || !nominal
    ) return new Response("Bad Request", {status: 400});

    const [existing] = await db
        .select({ id: pembukuan.id })
        .from(pembukuan)
        .where(and(
            eq(pembukuan.id, id),
            eq(pembukuan.tanggal_key, tanggal_key),
            eq(pembukuan.tipe, 1),
            eq(pembukuan.toko_id, ctx.active_toko_id)
        ))
        .limit(1);
    if (!existing) return new Response("Not Found", { status: 404 });

    try {
        await db
            .update(pembukuan)
            .set({
                deskripsi,
                jumlah_uang: nominal,
                modified_ms: Date.now()
            })
            .where(and(
                eq(pembukuan.id, id),
                eq(pembukuan.tanggal_key, tanggal_key),
                eq(pembukuan.tipe, 1),
                eq(pembukuan.toko_id, ctx.active_toko_id)
            ))
        .execute();
    } catch(e) {
        console.log("Unexpected error in PATCH Method at /pengeluaran:", e);
        return new Response("Internal Server Error", {status: 500});
    }

    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 5,
        code: "UPDATE_PENGELUARAN",
        data: {
            id,
            tanggal_key
        }
    }));

    return new Response("", {status: 200});
}