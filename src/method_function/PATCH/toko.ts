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

import { and, asc, eq, ne } from "drizzle-orm";
import { global } from "../../global";
import { authorize_toko_request, get_admin_tokens } from "../../utils/toko_scope";

export default async function(req: Request, token: string) {
    const { error } = await authorize_toko_request(token, global.permissions.ADMINISTRATOR);
    if (error) return error;

    const user_input = new URLSearchParams(await req.text());
    const id = Number(user_input.get("id"));
    const nama = (user_input.get("nama") || "").trim();
    const deskripsi = (user_input.get("deskripsi") || "").trim();
    const alamat = (user_input.get("alamat") || "").trim();
    const telepon = (user_input.get("telepon") || "").trim();
    const is_active_raw = user_input.get("is_active");

    const phoneRegex = /^[0-9+\-\s()]+$/;
    if (!id || Number.isNaN(id) || !nama || (telepon && !phoneRegex.test(telepon))) {
        return new Response("Bad Request", { status: 400 });
    }

    const db = global.database;
    const { toko, user_sessions } = global.schema;

    const [existing] = await db.select().from(toko).where(eq(toko.id, id)).limit(1);
    if (!existing) return new Response("Not Found", { status: 404 });

    const is_active =
        is_active_raw === null
            ? Number(existing.is_active)
            : is_active_raw === "0" || is_active_raw === "false"
            ? 0
            : 1;

    if (is_active === 0) {
        const otherActive = await db
            .select({ id: toko.id })
            .from(toko)
            .where(and(eq(toko.is_active, 1), ne(toko.id, id)))
            .orderBy(asc(toko.id))
            .limit(1);

        if (otherActive.length === 0) {
            return new Response("1", { status: 403 }); // Cannot deactivate the last active store
        }
    }

    const now = Date.now();
    try {
        await db
            .update(toko)
            .set({
                nama,
                deskripsi,
                alamat,
                telepon,
                is_active,
                modified_ms: now,
            })
            .where(eq(toko.id, id));

        if (is_active === 0) {
            const [fallback] = await db
                .select({ id: toko.id })
                .from(toko)
                .where(and(eq(toko.is_active, 1), ne(toko.id, id)))
                .orderBy(asc(toko.id))
                .limit(1);

            if (fallback) {
                const affectedSessions = await db
                    .select({ token: user_sessions.token })
                    .from(user_sessions)
                    .where(eq(user_sessions.active_toko_id, id));

                await db
                    .update(user_sessions)
                    .set({ active_toko_id: Number(fallback.id) })
                    .where(eq(user_sessions.active_toko_id, id));

                for (const s of affectedSessions) {
                    global.sse_clients.send(s.token, JSON.stringify({ type: 1, code: "CHANGE_PROFILE" }));
                }
            }
        }
    } catch (e) {
        console.log("An error occured in PATCH Method at /toko:", e);
        return new Response("Internal Server Error", { status: 500 });
    }

    global.sse_clients.broadcast_toko(
        id,
        JSON.stringify({
            type: 8,
            code: "UPDATE_TOKO_SETTING",
            data: {
                store: {
                    id,
                    name: nama,
                    description: deskripsi,
                    address: alamat,
                    no_phone: telepon,
                },
            },
        })
    );

    for (const adminToken of await get_admin_tokens()) {
        global.sse_clients.send(
            adminToken,
            JSON.stringify({
                type: 1,
                code: "REFRESH_TOKO",
            })
        );
    }

    return new Response("", { status: 200 });
}
