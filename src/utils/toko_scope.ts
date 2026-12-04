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

import { asc, eq, and } from "drizzle-orm";
import { global } from "../global";
import type { user_session_interface } from "../user_session/user_session";

export interface TokoRecord {
    id: number;
    nama: string;
    deskripsi: string | null;
    alamat: string | null;
    telepon: string | null;
    receipt_enabled: number;
    receipt_content: string | null;
    is_active: number;
    created_ms: number;
    modified_ms: number;
}

export interface UserTokoContext {
    permission_level: number;
    is_admin: boolean;
    allowed_stores: TokoRecord[];
    allowed_toko_ids: number[];
    active_toko_id: number;
    active_toko: TokoRecord;
}

/**
 * Resolve role permissions, allowed active stores, and active store for a session.
 */
export async function get_user_toko_context(
    user_info: user_session_interface,
    token?: string
): Promise<{ ctx?: UserTokoContext; error?: Response }> {
    const db = global.database;
    const { roles, toko, user_toko } = global.schema;

    const [res_role] = await db
        .select({ permission_level: roles.permission_level })
        .from(roles)
        .where(eq(roles.id, user_info.role_id))
        .limit(1);

    if (!res_role) {
        return { error: new Response("Internal Server Error", { status: 500 }) };
    }

    const permission_level = Number(res_role.permission_level);
    const is_admin = (permission_level & global.permissions.ADMINISTRATOR) !== 0;

    let allowed_stores: TokoRecord[];
    if (is_admin) {
        allowed_stores = await db
            .select()
            .from(toko)
            .where(eq(toko.is_active, 1))
            .orderBy(asc(toko.id));
        if (allowed_stores.length === 0) {
            allowed_stores = await db.select().from(toko).orderBy(asc(toko.id));
        }
    } else {
        const rows = await db
            .select({
                id: toko.id,
                nama: toko.nama,
                deskripsi: toko.deskripsi,
                alamat: toko.alamat,
                telepon: toko.telepon,
                receipt_enabled: toko.receipt_enabled,
                receipt_content: toko.receipt_content,
                is_active: toko.is_active,
                created_ms: toko.created_ms,
                modified_ms: toko.modified_ms,
            })
            .from(user_toko)
            .innerJoin(toko, eq(user_toko.toko_id, toko.id))
            .where(and(eq(user_toko.user_id, user_info.user_id), eq(toko.is_active, 1)))
            .orderBy(asc(toko.id));
        allowed_stores = rows;
    }

    if (allowed_stores.length === 0) {
        return { error: new Response("0", { status: 403 }) };
    }

    const allowed_toko_ids = allowed_stores.map((s) => Number(s.id));
    let active_toko = allowed_stores.find((s) => Number(s.id) === Number(user_info.active_toko_id));

    if (!active_toko) {
        active_toko = allowed_stores[0];
        const sessionToken = token || user_info.token;
        if (sessionToken) {
            await global.user_sessions.set_active_toko(sessionToken, Number(active_toko.id));
            global.sse_clients.update_toko(sessionToken, Number(active_toko.id));
        }
        user_info.active_toko_id = Number(active_toko.id);
    }

    return {
        ctx: {
            permission_level,
            is_admin,
            allowed_stores,
            allowed_toko_ids,
            active_toko_id: Number(active_toko.id),
            active_toko,
        },
    };
}

/**
 * Authorize session and check bitmask permission + active store access in one call.
 */
export async function authorize_toko_request(
    token: string,
    required_permission?: number
): Promise<{ user_info?: user_session_interface; ctx?: UserTokoContext; error?: Response }> {
    if (!token) return { error: new Response("Unauthorized", { status: 401 }) };
    const user_info = await global.user_sessions.get(token);
    if (!user_info) return { error: new Response("Unauthorized", { status: 401 }) };

    const { ctx, error } = await get_user_toko_context(user_info, token);
    if (error || !ctx) return { error: error || new Response("0", { status: 403 }) };

    if (required_permission !== undefined && !(ctx.permission_level & required_permission)) {
        return { error: new Response("0", { status: 403 }) };
    }

    return { user_info, ctx };
}

/**
 * Resolve which store IDs a read/report query should target (single active store, specific allowed store, or all allowed stores).
 */
export function resolve_query_toko_ids(
    ctx: UserTokoContext,
    url: URL
): { toko_ids?: number[]; is_all?: boolean; error?: Response } {
    const scope = url.searchParams.get("scope");
    const tokoIdParam = url.searchParams.get("toko_id");

    if (scope === "all" || tokoIdParam === "all") {
        return { toko_ids: ctx.allowed_toko_ids, is_all: true };
    }

    if (tokoIdParam) {
        const parsed = Number(tokoIdParam);
        if (Number.isNaN(parsed) || !parsed) {
            return { error: new Response("Bad Request", { status: 400 }) };
        }
        if (!ctx.allowed_toko_ids.includes(parsed)) {
            return { error: new Response("0", { status: 403 }) };
        }
        return { toko_ids: [parsed], is_all: false };
    }

    return { toko_ids: [ctx.active_toko_id], is_all: false };
}

/**
 * Resolve initial active_toko_id when logging in.
 */
export async function get_user_default_toko_id(user_id: number, role_id: number): Promise<number | null> {
    const db = global.database;
    const { roles, toko, user_toko } = global.schema;

    const [res_role] = await db
        .select({ permission_level: roles.permission_level })
        .from(roles)
        .where(eq(roles.id, role_id))
        .limit(1);

    if (!res_role) return null;
    const is_admin = (Number(res_role.permission_level) & global.permissions.ADMINISTRATOR) !== 0;

    if (is_admin) {
        const [firstActive] = await db
            .select({ id: toko.id })
            .from(toko)
            .where(eq(toko.is_active, 1))
            .orderBy(asc(toko.id))
            .limit(1);
        if (firstActive) return Number(firstActive.id);

        const [firstAny] = await db.select({ id: toko.id }).from(toko).orderBy(asc(toko.id)).limit(1);
        return firstAny ? Number(firstAny.id) : null;
    }

    const [assigned] = await db
        .select({ id: toko.id })
        .from(user_toko)
        .innerJoin(toko, eq(user_toko.toko_id, toko.id))
        .where(and(eq(user_toko.user_id, user_id), eq(toko.is_active, 1)))
        .orderBy(asc(toko.id))
        .limit(1);

    return assigned ? Number(assigned.id) : null;
}

/**
 * Fetch all active session tokens for users belonging to Administrator roles.
 */
export async function get_admin_tokens(): Promise<string[]> {
    const db = global.database;
    const { roles } = global.schema;
    const allRoles = await db.select({ id: roles.id, permission_level: roles.permission_level }).from(roles);
    const tokens: string[] = [];

    for (const r of allRoles) {
        if (Number(r.permission_level) & global.permissions.ADMINISTRATOR) {
            const roleTokens = await global.user_sessions.get_ids_by_roleid(Number(r.id));
            tokens.push(...roleTokens);
        }
    }

    return tokens;
}
