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
import { global } from "../../../global";
import { authorize_toko_request } from "../../../utils/toko_scope";

export default async function(req: Request, token: string) {
    const { ctx, error } = await authorize_toko_request(token, global.permissions.ADMINISTRATOR);
    if (error || !ctx) return error || new Response("0", { status: 403 });

    const { enabled, content } = await req.json();
    const db = global.database;
    const { toko, settings } = global.schema;
    const now = Date.now();
    const targetTokoId = ctx.active_toko_id;
    const isEnabled = enabled === true || String(enabled).toLowerCase() === "true";

    const updateFields: any = {
        receipt_enabled: isEnabled ? 1 : 0,
        modified_ms: now,
    };
    if (content !== undefined && content !== null) {
        updateFields.receipt_content = String(content);
    }

    await db.update(toko).set(updateFields).where(eq(toko.id, targetTokoId));

    if (targetTokoId === 1) {
        if (content !== undefined && content !== null) {
            await db
                .update(settings)
                .set({ value: String(content), modified_ms: now })
                .where(and(eq(settings.section, "receipt"), eq(settings.key, "content")));
        }

        await db
            .update(settings)
            .set({ value: String(isEnabled), modified_ms: now })
            .where(and(eq(settings.section, "receipt"), eq(settings.key, "enabled")));
    }

    global.sse_clients.broadcast_toko(
        targetTokoId,
        JSON.stringify({
            type: 8,
            code: "UPDATE_STRUK_SETTING",
            data: {
                enabled: isEnabled,
                ...(content !== undefined && content !== null ? { content: String(content) } : {}),
            },
        })
    );

    return new Response("", { status: 200 });
}