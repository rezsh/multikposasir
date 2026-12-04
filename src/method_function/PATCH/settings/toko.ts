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

import { and, eq, inArray, sql } from "drizzle-orm";
import { global } from "../../../global";
import { authorize_toko_request, get_admin_tokens } from "../../../utils/toko_scope";

export default async function(req: Request, token: string) {
    const { ctx, error } = await authorize_toko_request(token, global.permissions.ADMINISTRATOR);
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const user_input = new URLSearchParams(await req.text());

    const nama_toko = (user_input.get("nama_toko") || "").trim();
    const deskripsi_toko = user_input.get("deskripsi_toko") ?? "";
    const alamat_toko = user_input.get("alamat_toko") ?? "";
    const telepon_toko = user_input.get("telepon_toko") ?? "";

    const phoneRegex = /^[0-9+\-\s()]+$/;

    if (!nama_toko || (telepon_toko && !phoneRegex.test(telepon_toko.trim()))) {
        return new Response("Bad Request", { status: 400 });
    }

    const db = global.database;
    const { toko, settings } = global.schema;
    const now = Date.now();
    const targetTokoId = ctx.active_toko_id;

    await db
        .update(toko)
        .set({
            nama: nama_toko,
            deskripsi: deskripsi_toko,
            alamat: alamat_toko,
            telepon: telepon_toko,
            modified_ms: now,
        })
        .where(eq(toko.id, targetTokoId));

    if (targetTokoId === 1) {
        await db
            .update(settings)
            .set({
                value: sql`
                    CASE ${settings.key}
                        WHEN 'name' THEN ${nama_toko}
                        WHEN 'desc' THEN ${deskripsi_toko}
                        WHEN 'address' THEN ${alamat_toko}
                        WHEN 'phone_num' THEN ${telepon_toko}
                        ELSE ${settings.value}
                    END
                `,
                modified_ms: now,
            })
            .where(
                and(
                    eq(settings.section, "store"),
                    inArray(settings.key, ["name", "desc", "address", "phone_num"])
                )
            )
            .execute();
    }

    global.sse_clients.broadcast_toko(
        targetTokoId,
        JSON.stringify({
            type: 8,
            code: "UPDATE_TOKO_SETTING",
            data: {
                store: {
                    id: targetTokoId,
                    name: nama_toko,
                    description: deskripsi_toko,
                    address: alamat_toko,
                    no_phone: telepon_toko,
                },
            },
        })
    );

    for (const adminToken of await get_admin_tokens()) {
        global.sse_clients.send(adminToken, JSON.stringify({ type: 1, code: "REFRESH_TOKO" }));
    }

    return new Response("", { status: 200 });
}