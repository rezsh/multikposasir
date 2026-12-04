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
import { unlink } from "node:fs/promises";
import path from "node:path";
import { global } from "../../../global";
import { authorize_toko_request, get_admin_tokens } from "../../../utils/toko_scope";

type ResetMode = "transaksi" | "inventaris" | "semua";
type ResetScope = "active" | "all";

const VALID_MODES = new Set<ResetMode>(["transaksi", "inventaris", "semua"]);
const VALID_SCOPES = new Set<ResetScope>(["active", "all"]);

async function ensureDefaultCategory(trx: any, schema: any, tokoId: number, now: number) {
    const [existing] = await trx
        .select({ id: schema.kategori_barang.id })
        .from(schema.kategori_barang)
        .where(
            and(
                eq(schema.kategori_barang.toko_id, tokoId),
                eq(schema.kategori_barang.nama_kategori, "Tidak Ada")
            )
        )
        .limit(1);

    if (!existing) {
        await trx.insert(schema.kategori_barang).values({
            toko_id: tokoId,
            nama_kategori: "Tidak Ada",
            created_ms: now,
            modified_ms: now,
        });
    }
}

async function cleanupProfileImages(paths: Array<string | null | undefined>) {
    const profileDir = path.resolve("./profile_img");
    for (const relPath of paths) {
        if (!relPath || !relPath.startsWith("/profile_img/")) continue;
        const resolved = path.resolve("." + relPath);
        if (!resolved.startsWith(profileDir + path.sep)) continue;
        try {
            await unlink(resolved);
        } catch {
            // Ignore missing or already-removed image files
        }
    }
}

export default async function(req: Request, token: string) {
    const { user_info, ctx, error } = await authorize_toko_request(
        token,
        global.permissions.ADMINISTRATOR
    );
    if (error || !ctx || !user_info) return error || new Response("0", { status: 403 });

    let body: Record<string, any>;
    try {
        body = await req.json();
    } catch {
        return new Response("Bad Request", { status: 400 });
    }

    const mode = typeof body.mode === "string" ? body.mode.trim() : "";
    const rawScope = typeof body.scope === "string" ? body.scope.trim() : "active";
    const password = typeof body.password === "string" ? body.password : "";

    if (!VALID_MODES.has(mode as ResetMode) || !VALID_SCOPES.has(rawScope as ResetScope) || !password) {
        return new Response("Bad Request", { status: 400 });
    }

    const resetMode = mode as ResetMode;
    const effectiveScope: ResetScope = resetMode === "semua" ? "all" : (rawScope as ResetScope);

    const db = global.database;
    const schema = global.schema;

    const [currentUser] = await db
        .select({
            id: schema.users.id,
            password_hash: schema.users.password_hash,
        })
        .from(schema.users)
        .where(eq(schema.users.id, user_info.user_id))
        .limit(1);

    if (!currentUser) return new Response("Unauthorized", { status: 401 });

    let passwordValid = false;
    try {
        passwordValid = Bun.password.verifySync(
            password,
            global.ph_text + currentUser.password_hash
        );
    } catch {
        passwordValid = false;
    }

    if (!passwordValid) {
        return new Response("INVALID_PASSWORD", { status: 403 });
    }

    const now = Date.now();
    let primaryTokoId = ctx.active_toko_id;
    let kickedTokens: string[] = [];
    let removedProfileImages: Array<string | null> = [];

    const deleteScoped = async (trx: any, table: any) => {
        if (effectiveScope === "active") {
            await trx.delete(table).where(eq(table.toko_id, ctx.active_toko_id));
        } else {
            await trx.delete(table);
        }
    };

    try {
        await db.transaction(async (trx: any) => {
            // Operational & bookkeeping records (children before parents)
            await deleteScoped(trx, schema.penjualan_item);
            await deleteScoped(trx, schema.penjualan);
            await deleteScoped(trx, schema.pembukuan);
            await deleteScoped(trx, schema.barang_masuk);
            await deleteScoped(trx, schema.retur_barang);

            if (resetMode === "inventaris") {
                await deleteScoped(trx, schema.barang);

                if (effectiveScope === "active") {
                    await trx
                        .delete(schema.kategori_barang)
                        .where(
                            and(
                                eq(schema.kategori_barang.toko_id, ctx.active_toko_id),
                                ne(schema.kategori_barang.nama_kategori, "Tidak Ada")
                            )
                        );
                    await ensureDefaultCategory(trx, schema, ctx.active_toko_id, now);
                } else {
                    await trx
                        .delete(schema.kategori_barang)
                        .where(ne(schema.kategori_barang.nama_kategori, "Tidak Ada"));

                    const allStores = await trx
                        .select({ id: schema.toko.id })
                        .from(schema.toko)
                        .orderBy(asc(schema.toko.id));
                    for (const store of allStores) {
                        await ensureDefaultCategory(trx, schema, Number(store.id), now);
                    }
                }
            } else if (resetMode === "semua") {
                await trx.delete(schema.barang);

                const [firstStore] = await trx
                    .select({ id: schema.toko.id })
                    .from(schema.toko)
                    .orderBy(asc(schema.toko.id))
                    .limit(1);

                primaryTokoId = firstStore ? Number(firstStore.id) : ctx.active_toko_id;

                const otherUsers = await trx
                    .select({ profile_img: schema.users.profile_img })
                    .from(schema.users)
                    .where(ne(schema.users.id, user_info.user_id));
                removedProfileImages = otherUsers.map((u: any) => u.profile_img);

                const otherSessions = await trx
                    .select({ token: schema.user_sessions.token })
                    .from(schema.user_sessions)
                    .where(ne(schema.user_sessions.token, token));
                kickedTokens = otherSessions.map((s: any) => s.token);

                // Point current admin session to primary store before deleting other stores
                await trx
                    .update(schema.user_sessions)
                    .set({ active_toko_id: primaryTokoId })
                    .where(eq(schema.user_sessions.token, token));

                await trx
                    .delete(schema.user_sessions)
                    .where(ne(schema.user_sessions.token, token));

                await trx
                    .delete(schema.kategori_barang)
                    .where(ne(schema.kategori_barang.toko_id, primaryTokoId));
                await trx
                    .delete(schema.kategori_barang)
                    .where(
                        and(
                            eq(schema.kategori_barang.toko_id, primaryTokoId),
                            ne(schema.kategori_barang.nama_kategori, "Tidak Ada")
                        )
                    );
                await ensureDefaultCategory(trx, schema, primaryTokoId, now);

                await trx
                    .delete(schema.user_toko)
                    .where(ne(schema.user_toko.toko_id, primaryTokoId));
                await trx
                    .delete(schema.user_toko)
                    .where(ne(schema.user_toko.user_id, user_info.user_id));

                await trx.delete(schema.toko).where(ne(schema.toko.id, primaryTokoId));
                await trx
                    .update(schema.toko)
                    .set({ is_active: 1, modified_ms: now })
                    .where(eq(schema.toko.id, primaryTokoId));

                await trx.delete(schema.users).where(ne(schema.users.id, user_info.user_id));
                await trx.delete(schema.roles).where(ne(schema.roles.id, user_info.role_id));
            }
        });
    } catch (e) {
        console.log("An error occured in POST Method at /settings/reset_data:", e);
        return new Response("Internal Server Error", { status: 500 });
    }

    if (removedProfileImages.length > 0) {
        await cleanupProfileImages(removedProfileImages);
    }

    for (const kickedToken of kickedTokens) {
        global.sse_clients.send(
            kickedToken,
            JSON.stringify({ type: 1, code: "UNAUTHORIZED" })
        );
        global.sse_clients.remove(kickedToken);
    }

    if (resetMode === "semua") {
        global.sse_clients.update_toko(token, primaryTokoId);
    }

    const sseEvents = [
        { type: 4, code: "DELETE_PENJUALAN" },
        { type: 5, code: "DELETE_PENGELUARAN" },
        { type: 6, code: "DELETE_BARANG_MASUK" },
        { type: 7, code: "DELETE_RETUR" },
    ];

    if (resetMode === "inventaris" || resetMode === "semua") {
        sseEvents.push(
            { type: 2, code: "DELETE_BARANG" },
            { type: 3, code: "DELETE_KATEGORI" }
        );
    }

    for (const evt of sseEvents) {
        const payload = JSON.stringify({
            ...evt,
            toko_id: effectiveScope === "active" ? ctx.active_toko_id : primaryTokoId,
        });
        if (effectiveScope === "active") {
            global.sse_clients.broadcast_toko(ctx.active_toko_id, payload);
        } else {
            global.sse_clients.broadcast(payload);
        }
    }

    const adminTokens = await get_admin_tokens();
    for (const adminToken of adminTokens) {
        global.sse_clients.send(
            adminToken,
            JSON.stringify({
                type: 1,
                code: "TOKO_DATA_CHANGED",
                toko_id: effectiveScope === "active" ? ctx.active_toko_id : primaryTokoId,
            })
        );
        if (resetMode === "semua") {
            global.sse_clients.send(adminToken, JSON.stringify({ type: 1, code: "REFRESH_TOKO" }));
            global.sse_clients.send(adminToken, JSON.stringify({ type: 1, code: "REFRESH_USERS" }));
            global.sse_clients.send(adminToken, JSON.stringify({ type: 1, code: "REFRESH_RP" }));
        }
    }

    return new Response(
        JSON.stringify({
            ok: true,
            mode: resetMode,
            scope: effectiveScope,
            active_toko_id: primaryTokoId,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
    );
}
