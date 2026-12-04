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

import { eq, inArray } from "drizzle-orm";
import { global } from "../../global";
import { check_sql_is_duplicate_error, get_password_hash_only } from "../../utils/utils";
import { get_admin_tokens } from "../../utils/toko_scope";

function parseTokoIds(user_input: URLSearchParams): number[] | null {
    if (!user_input.has("toko_ids")) return null;
    const rawValues = user_input.getAll("toko_ids");
    const ids = new Set<number>();
    for (const val of rawValues) {
        for (const part of val.split(",")) {
            const n = Number(part.trim());
            if (!Number.isNaN(n) && n > 0) ids.add(n);
        }
    }
    return [...ids];
}

export default async function(req: Request, token: string) {
    const user_info = await global.user_sessions.get(token);
    if (!token || !user_info) return new Response("Unauthorized", {status: 401});

    const db = global.database;
    const { roles, users, user_toko, toko, user_sessions } = global.schema;
    const res_role = await db.select({ permission_level: roles.permission_level }).from(roles).where(eq(roles.id, user_info.role_id)).limit(1).then((r: any) => r[0]);
    if (!res_role) return new Response("Internal Server Error", {status: 500});
            
    if (!(
        res_role.permission_level & (
            global.permissions.ADMINISTRATOR
        )
    )) return new Response("0", {status: 403});

    const user_input = new URLSearchParams(await req.text());

    const id = Number(user_input.get("id"));
    const new_username = <string>user_input.get("new_username");
    const new_full_name = <string>user_input.get("new_full_name");
    const new_role_id = <number>Number(user_input.get("new_role_id"));
    let new_password = <string | null>user_input.get("new_password");
    let parsedTokoIds = parseTokoIds(user_input);

    if (
        !id || isNaN(id) ||
        !new_username ||
        !new_full_name ||
        !/^[a-z0-9_]+$/.test(new_username) // kalo username nya mengandung diluar a to z, 0 to 9 dan _
    ) return new Response("Bad Request", {status: 400});
    if (id === user_info.user_id) return new Response("1", {status: 403}); // you can't edit your own user account!
    if (id === 1) return new Response("2", {status: 403}); // you can't edit default account!

    
    if (new_password && new_password.length >= 8) new_password = get_password_hash_only(Bun.password.hashSync(new_password, {
            algorithm: "argon2id",
            timeCost: global.ph_timecost,
            memoryCost: global.ph_memorycost,
        }),
    );
    else new_password = null;
            
    const res = await db
        .select({ role_id: users.role_id })
        .from(users)
        .where(eq(users.id, id))
        .limit(1)
    .then((r: any) => r[0]);

    if (!res) return new Response("Not Found", { status: 404 });

    const [targetRole] = await db
        .select({ permission_level: roles.permission_level })
        .from(roles)
        .where(eq(roles.id, new_role_id))
        .limit(1);
    if (!targetRole) return new Response("Bad Request", { status: 400 });

    const isTargetAdmin = (Number(targetRole.permission_level) & global.permissions.ADMINISTRATOR) !== 0;

    if (parsedTokoIds !== null) {
        if (parsedTokoIds.length > 0) {
            const validStores = await db
                .select({ id: toko.id })
                .from(toko)
                .where(inArray(toko.id, parsedTokoIds));
            parsedTokoIds = validStores.map((s: any) => Number(s.id));
        }
        if (!isTargetAdmin && parsedTokoIds.length === 0) {
            return new Response("4", { status: 400 }); // Minimal 1 toko wajib dipilih untuk role non-Admin
        }
    }

    const now = Date.now();
    try {
        await db.transaction(async (trx: any) => {
            const updateData: any = {
                username: new_username,
                full_name: new_full_name,
                role_id: new_role_id,
                modified_ms: now
            };
            if (new_password) updateData.password_hash = new_password;

            await trx
                .update(users)
                .set(updateData)
                .where(eq(users.id, id))
            .execute();

            if (parsedTokoIds !== null) {
                await trx.delete(user_toko).where(eq(user_toko.user_id, id));
                for (const tid of parsedTokoIds) {
                    await trx.insert(user_toko).values({
                        user_id: id,
                        toko_id: tid,
                        created_ms: now,
                    });
                }
            }
        });
    } catch (e) {
        if (check_sql_is_duplicate_error(e)) return new Response("3", {status: 403});
        console.log("Unexpected error in PATCH Method at /user:", e);
        return new Response("Internal Server Error", { status: 500 });
    }

    for (const adminToken of await get_admin_tokens()) {
        global.sse_clients.send(adminToken, JSON.stringify({
            type: 1,
            code: "REFRESH_USERS"
        }))
    }

    if (new_password) {
        for (const userToken of await global.user_sessions.get_ids_by_userid(id)) {
            global.sse_clients.remove(userToken);
        }
        await global.user_sessions.revoke_all_by_userid(id);
    }
    else {
        if (new_role_id !== res.role_id) await global.user_sessions.change_role(id, new_role_id);

        if (parsedTokoIds !== null && !isTargetAdmin && parsedTokoIds.length > 0) {
            const activeSessions = await db
                .select({ token: user_sessions.token, active_toko_id: user_sessions.active_toko_id })
                .from(user_sessions)
                .where(eq(user_sessions.user_id, id));
            for (const s of activeSessions) {
                if (!parsedTokoIds.includes(Number(s.active_toko_id))) {
                    await global.user_sessions.set_active_toko(s.token, parsedTokoIds[0]);
                    global.sse_clients.update_toko(s.token, parsedTokoIds[0]);
                }
            }
        }

        for (const userToken of await global.user_sessions.get_ids_by_userid(id)) {
            global.sse_clients.send(userToken, JSON.stringify({
                type: 1,
                code: "CHANGE_PROFILE"
            }));
        }
    }

    return new Response("", {status: 200});
}