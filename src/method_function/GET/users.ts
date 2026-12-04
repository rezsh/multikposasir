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

export default async function(req: Request, url: URL, user_info: user_session_interface) {
    const db = global.database;
    const { roles, users, user_toko, toko } = global.schema;
    const [res_role] = await db.select({ permission_level: roles.permission_level }).from(roles).where(eq(roles.id, user_info.role_id)).limit(1);
    if (!res_role) return new Response("Internal Server Error", {status: 500});
    
    if (!(
        res_role.permission_level & (
            global.permissions.ADMINISTRATOR
        )
    )) return new Response("0", {status: 403});

    const userRows = await db
        .select({
            id: users.id,
            username: users.username,
            full_name: users.full_name,
            role_id: users.role_id,
            profile_img: users.profile_img,
            created_ms: users.created_ms,
            modified_ms: users.modified_ms
        })
    .from(users);

    const assignments = await db
        .select({
            user_id: user_toko.user_id,
            toko_id: user_toko.toko_id,
            toko_nama: toko.nama,
        })
        .from(user_toko)
        .innerJoin(toko, eq(user_toko.toko_id, toko.id));

    const map = new Map<number, { ids: number[]; names: string[] }>();
    for (const a of assignments) {
        const uid = Number(a.user_id);
        let entry = map.get(uid);
        if (!entry) {
            entry = { ids: [], names: [] };
            map.set(uid, entry);
        }
        entry.ids.push(Number(a.toko_id));
        entry.names.push(a.toko_nama);
    }

    const res = userRows.map((u: any) => {
        const entry = map.get(Number(u.id));
        return {
            ...u,
            toko_ids: entry ? entry.ids : [],
            toko_names: entry ? entry.names : [],
        };
    });

    return new Response(JSON.stringify(res), {status: 200});
}
