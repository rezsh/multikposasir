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

import { user_session_interface } from "../../../user_session/user_session";
import { global } from "../../../global";
import { get_user_toko_context } from "../../../utils/toko_scope";

export default async function(req: Request, url: URL, user_info: user_session_interface) {
    const { ctx, error } = await get_user_toko_context(user_info);
    if (error || !ctx) return error || new Response("0", { status: 403 });

    if (!(
        ctx.permission_level & (
            global.permissions.ADMINISTRATOR |
            global.permissions.KASIR |
            global.permissions.MANAGE_PEMBUKUAN
        )
    )) return new Response("0", { status: 403 });

    const s = ctx.active_toko;
    return new Response(
        JSON.stringify({
            enabled: Number(s.receipt_enabled) === 1 ? "true" : "false",
            content: s.receipt_content || "",
        }),
        {
            status: 200,
            headers: { "Content-Type": "application/json" },
        }
    );
}
