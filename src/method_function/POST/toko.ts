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
    const { error } = await authorize_toko_request(token, global.permissions.ADMINISTRATOR);
    if (error) return error;

    const user_input = new URLSearchParams(await req.text());
    const nama = (user_input.get("nama") || "").trim();
    const deskripsi = (user_input.get("deskripsi") || "").trim();
    const alamat = (user_input.get("alamat") || "").trim();
    const telepon = (user_input.get("telepon") || "").trim();
    const is_active_raw = user_input.get("is_active");
    const is_active = is_active_raw === "0" || is_active_raw === "false" ? 0 : 1;

    const phoneRegex = /^[0-9+\-\s()]+$/;
    if (!nama || (telepon && !phoneRegex.test(telepon))) {
        return new Response("Bad Request", { status: 400 });
    }

    const db = global.database;
    const { toko, kategori_barang } = global.schema;
    const now = Date.now();
    let created: any = null;

    try {
        created = await db.transaction(async (trx: any) => {
            const [res] = await trx
                .insert(toko)
                .values({
                    nama,
                    deskripsi,
                    alamat,
                    telepon,
                    receipt_enabled: 0,
                    receipt_content: "",
                    is_active,
                    created_ms: now,
                    modified_ms: now,
                })
                .returning();

            await trx.insert(kategori_barang).values({
                toko_id: Number(res.id),
                nama_kategori: "Tidak Ada",
                created_ms: now,
                modified_ms: now,
            });

            return res;
        });
    } catch (e) {
        console.log("An error occured in POST Method at /toko:", e);
        return new Response("Internal Server Error", { status: 500 });
    }

    for (const adminToken of await get_admin_tokens()) {
        global.sse_clients.send(
            adminToken,
            JSON.stringify({
                type: 1,
                code: "REFRESH_TOKO",
            })
        );
    }

    return new Response(JSON.stringify(created), {
        status: 200,
        headers: { "Content-Type": "application/json" },
    });
}
