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
import { authorize_toko_request } from "../../utils/toko_scope";

export default async function(req: Request, token: string) {
    const { ctx, error } = await authorize_toko_request(token);
    if (error || !ctx) return error || new Response("Unauthorized", { status: 401 });

    let toko_id = 0;
    const raw = await req.text();
    try {
        const parsed = JSON.parse(raw);
        toko_id = Number(parsed?.toko_id);
    } catch {
        const params = new URLSearchParams(raw);
        toko_id = Number(params.get("toko_id"));
    }

    if (!toko_id || Number.isNaN(toko_id)) {
        return new Response("Bad Request", { status: 400 });
    }

    const targetStore = ctx.allowed_stores.find((s) => Number(s.id) === toko_id);
    if (!targetStore) {
        return new Response("0", { status: 403 });
    }

    await global.user_sessions.set_active_toko(token, toko_id);
    global.sse_clients.update_toko(token, toko_id);

    return new Response(
        JSON.stringify({
            active_toko_id: toko_id,
            active_toko: {
                id: Number(targetStore.id),
                nama: targetStore.nama,
                deskripsi: targetStore.deskripsi || "",
                alamat: targetStore.alamat || "",
                telepon: targetStore.telepon || "",
                is_active: Number(targetStore.is_active),
            },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
    );
}
