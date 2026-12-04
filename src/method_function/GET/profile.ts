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

import { user_session_interface } from "../../user_session/user_session";
import { global } from "../../global";
import { eq } from "drizzle-orm";
import { get_user_toko_context } from "../../utils/toko_scope";

export default async function(req: Request, url: URL, user_info: user_session_interface) {
    const db = global.database;
    const { users, roles } = global.schema;

    const [res] = await db
        .select({
            id: users.id,
            username: users.username,
            full_name: users.full_name,
            profile_img: users.profile_img,
            modified_ms: users.modified_ms,
            created_ms: users.created_ms,
            role_id: users.role_id,
            role_name: roles.name,
            permission_level: roles.permission_level
        })
        .from(users)
        .innerJoin(roles, eq(users.role_id, roles.id))
        .where(eq(users.id, user_info.user_id))
    .limit(1);

    if (!res) return new Response("Not Found", { status: 404 });

    const { ctx, error } = await get_user_toko_context(user_info);
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const formatStore = (s: any) => ({
        id: Number(s.id),
        nama: s.nama,
        deskripsi: s.deskripsi || "",
        alamat: s.alamat || "",
        telepon: s.telepon || "",
        is_active: Number(s.is_active),
    });

    return new Response(
        JSON.stringify({
            ...res,
            active_toko_id: ctx.active_toko_id,
            active_toko: formatStore(ctx.active_toko),
            toko_list: ctx.allowed_stores.map(formatStore),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
    );
}
