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
import { asc, eq } from "drizzle-orm";
import { get_user_toko_context } from "../../utils/toko_scope";

export default async function(req: Request, url: URL, user_info: user_session_interface | null) {
    const db = global.database;
    const { toko } = global.schema;

    let selectedStore: any = null;

    if (user_info) {
        const { ctx } = await get_user_toko_context(user_info);
        if (ctx) selectedStore = ctx.active_toko;
    }

    if (!selectedStore) {
        const [active] = await db
            .select()
            .from(toko)
            .where(eq(toko.is_active, 1))
            .orderBy(asc(toko.id))
            .limit(1);
        selectedStore = active || (await db.select().from(toko).orderBy(asc(toko.id)).limit(1))[0];
    }

    const store = selectedStore
        ? {
              id: Number(selectedStore.id),
              name: selectedStore.nama || "KasirKu",
              desc: selectedStore.deskripsi || "",
              address: selectedStore.alamat || "",
              phone_num: selectedStore.telepon || "",
          }
        : {
              name: "KasirKu",
              desc: "",
              address: "",
              phone_num: "",
          };

    return new Response(JSON.stringify({ store }), {
        status: 200,
        headers: {
            "Content-Type": "application/json",
        },
    });
}