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
import { authorize_toko_request, get_admin_tokens } from "../../utils/toko_scope";

export default async function(req: Request, token: string) {
    const { user_info, ctx, error } = await authorize_toko_request(
        token,
        global.permissions.ADMINISTRATOR | global.permissions.KASIR
    );
    if (error || !ctx || !user_info) return error || new Response("0", { status: 403 });

    const db = global.database;
    const schema = global.schema;
    
    const user_data = await req.json();
    const items = user_data.items as Array<{
        id: number,
        jumlah_barang: number,
        harga_modal: number,
        harga_jual: number,
        nama_barang: string
    }>;

    if (!Array.isArray(items) || items.length === 0) return new Response("Bad Request", {status: 400});
    const date = global.date;
    const now = global.date.getTime();
    const date_now = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    
    let total_barang = 0;
    let total_harga_modal = 0;
    let total_harga_jual = 0;

    for (const data of items) {
        if (!data.jumlah_barang || data.jumlah_barang <= 0) return new Response("Bad Request", { status: 400 });
        total_barang += data.jumlah_barang;
        
        const [barang] = await db
            .select({nama_barang: schema.barang.nama_barang, stok_barang: schema.barang.stok_barang, harga_modal: schema.barang.harga_modal, harga_jual: schema.barang.harga_jual})
            .from(schema.barang)
            .where(and(eq(schema.barang.id, data.id), eq(schema.barang.toko_id, ctx.active_toko_id)))
        .limit(1);
        
        if (!barang) return new Response("Not Found", { status: 404 });
        if ((barang.stok_barang - data.jumlah_barang) < 0) return new Response("1", { status: 403 });
        
        data.harga_modal = barang.harga_modal;
        data.harga_jual = barang.harga_jual;
        data.nama_barang = barang.nama_barang;
        
        total_harga_modal += data.harga_modal * data.jumlah_barang;
        total_harga_jual += data.harga_jual * data.jumlah_barang;
    }
    
    try {
        await db.transaction(async (trx: any) => {
            const [res_user] = await trx.select({full_name: schema.users.full_name}).from(schema.users).where(eq(schema.users.id, user_info.user_id)).limit(1);
            if (!res_user) return new Response("Not Found", {status: 404});

            const [penjualanResult] = await trx.insert(schema.penjualan).values({
                toko_id: ctx.active_toko_id,
                no_struk: `TRX-${now}`,
                kasir_id: user_info.user_id,
                total_barang,
                total_harga_modal,
                total_harga_jual,
                tanggal_key: date_now,
                created_ms: now,
                modified_ms: now
            }).returning();
            const last_row = Number(penjualanResult.id);

            await trx.insert(schema.pembukuan).values({
                toko_id: ctx.active_toko_id,
                tipe: 0,
                jumlah_uang: total_harga_jual,
                referensi_id: last_row,
                tanggal_key: date_now,
                created_ms: now,
                modified_ms: now
            });
            
            for (const e of items) {
                await trx.insert(schema.penjualan_item).values({
                    toko_id: ctx.active_toko_id,
                    penjualan_id: last_row,
                    barang_id: e.id,
                    nama_barang: e.nama_barang,
                    jumlah: e.jumlah_barang,
                    harga_modal: e.harga_modal,
                    total_harga_modal: e.harga_modal * e.jumlah_barang,
                    harga_jual: e.harga_jual,
                    total_harga_jual: e.harga_jual * e.jumlah_barang,
                    tanggal_key: date_now,
                    created_ms: now,
                    modified_ms: now
                });
                
                // Update stok barang pake logic CASE WHEN
                await trx
                .update(schema.barang)
                .set({
                    stok_barang: sql`CASE 
                        WHEN stok_barang - ${e.jumlah_barang} < 0 THEN 0 
                        ELSE stok_barang - ${e.jumlah_barang} 
                    END`
                })
                .where(and(eq(schema.barang.id, e.id), eq(schema.barang.toko_id, ctx.active_toko_id)));
            }
        });
    } catch (e) {
        console.log("An error occured in POST Method at /masuk_ke_pembukuan:", e);
        return new Response("Internal Server Error", { status: 500 });
    }
                
    global.sse_clients.broadcast_toko(ctx.active_toko_id, JSON.stringify({
        type: 4,
        code: "TAMBAH_PENJUALAN",
        toko_id: ctx.active_toko_id,
        data: {
            items,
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