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
    const { barang, kategori_barang } = global.schema;
    const user_input = new URLSearchParams(await req.text());

    const id = Number(user_input.get("id"));
    const nama_barang = <string>user_input.get("nama_barang");
    const stok_barang = Number(user_input.get("stok_barang"));
    const kategori_barang_id = Number(user_input.get("kategori_barang_id"));
    const harga_modal = Number(user_input.get("harga_modal"));
    const harga_jual = Number(user_input.get("harga_jual"));
    let barcode_barang = <string | null>user_input.get("barcode_barang");

    if (
        Number.isNaN(id) || !id ||
        !nama_barang ||
        Number.isNaN(stok_barang) ||
        Number.isNaN(kategori_barang_id) || !kategori_barang_id ||
        Number.isNaN(harga_modal) || !harga_modal ||
        Number.isNaN(harga_jual) || !harga_jual
    ) return new Response("Bad Request", {status: 400});

    const [existing] = await db
        .select({ id: barang.id })
        .from(barang)
        .where(and(eq(barang.id, id), eq(barang.toko_id, ctx.active_toko_id)))
        .limit(1);
    if (!existing) return new Response("Not Found", { status: 404 });

    const [kat] = await db
        .select({ id: kategori_barang.id })
        .from(kategori_barang)
        .where(and(eq(kategori_barang.id, kategori_barang_id), eq(kategori_barang.toko_id, ctx.active_toko_id)))
        .limit(1);
    if (!kat) return new Response("Bad Request", { status: 400 });

    if (!barcode_barang || !barcode_barang.length) barcode_barang = null;

    const now = Date.now();
    try {
        await db
        .update(barang)
        .set({
            nama_barang,
            stok_barang,
            kategori_barang_id,
            harga_modal,
            harga_jual,
            barcode_barang,
            modified_ms: now
        })
        .where(and(eq(barang.id, id), eq(barang.toko_id, ctx.active_toko_id)))
        .execute();
    } catch(e) {
        if (check_sql_is_duplicate_error(e)) return new Response("1", {status: 403});
        console.log("An error occured in PATCH Method at /barang:", e)
        return new Response("Internal Server Error", {status: 500});
    }
    
    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 2,
        code: "UPDATE_BARANG",
        data: {
            id,
            nama_barang,
            stok_barang,
            kategori_barang_id,
            harga_modal,
            harga_jual,
            barcode_barang,
            modified_ms: now
        }
    }));

    return new Response("", {status: 200});
}