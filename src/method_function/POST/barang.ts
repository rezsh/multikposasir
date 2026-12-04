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
    const schema = global.schema;
    const user_input = new URLSearchParams(await req.text());

    const nama_barang = <string>user_input.get("nama_barang");
    const stok_barang = Number(user_input.get("stok_barang"));
    const kategori_barang_id = Number(user_input.get("kategori_barang_id"));
    const harga_modal = Number(user_input.get("harga_modal"));
    const harga_jual = Number(user_input.get("harga_jual"));
    let barcode_barang = <string | null>user_input.get("barcode_barang");

    if (
        !nama_barang ||
        Number.isNaN(kategori_barang_id) || !kategori_barang_id ||
        Number.isNaN(stok_barang) ||
        Number.isNaN(harga_modal) || !harga_modal ||
        Number.isNaN(harga_jual) || !harga_jual
    ) return new Response("Bad Request", {status: 400});

    const [kat] = await db
        .select({ id: schema.kategori_barang.id })
        .from(schema.kategori_barang)
        .where(and(eq(schema.kategori_barang.id, kategori_barang_id), eq(schema.kategori_barang.toko_id, ctx.active_toko_id)))
        .limit(1);
    if (!kat) return new Response("Bad Request", { status: 400 });

    if (!barcode_barang || !barcode_barang.length) barcode_barang = null;

    const now = Date.now();
    let last_row;
    try {
        const [result] = await db.insert(schema.barang).values({
            toko_id: ctx.active_toko_id,
            nama_barang,
            stok_barang,
            kategori_barang_id,
            harga_modal,
            harga_jual,
            barcode_barang,
            created_ms: now,
            modified_ms: now
        }).returning();
        last_row = Number(result.id);
    } catch (e) {
        if (check_sql_is_duplicate_error(e)) return new Response("1", {status: 403});
        console.log("An error occured in POST Method at /barang:", e);
        return new Response("Internal Server Error", { status: 500 });
    }

    if (!last_row) return new Response("Internal Server Error", { status: 500 });

    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 2,
        code: "TAMBAH_BARANG",
        data: {
            id: last_row,
            nama_barang,
            stok_barang,
            kategori_barang_id,
            harga_modal,
            harga_jual,
            barcode_barang,
            created_ms: now,
            modified_ms: now
        }
    }));

    return new Response("", {status: 200});
}