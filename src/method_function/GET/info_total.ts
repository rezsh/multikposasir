import { sql, eq, and, inArray } from "drizzle-orm";
import { global } from "../../global";
import { user_session_interface } from "../../user_session/user_session";
import { get_user_toko_context, resolve_query_toko_ids } from "../../utils/toko_scope";

export default async function (req: Request, url: URL, user_info: user_session_interface) {
    const { ctx, error } = await get_user_toko_context(user_info);
    if (error || !ctx) return error || new Response("0", { status: 403 });

    if (!(
        ctx.permission_level & (
            global.permissions.ADMINISTRATOR |
            global.permissions.DASHBOARD
        )
    )) return new Response("0", { status: 403 });

    const user_input = url.searchParams;
    const tanggal_key = Number(user_input.get("tanggal_key"));
    if (
        Number.isNaN(tanggal_key) || !tanggal_key
    ) return new Response("Bad Request", { status: 400 });

    const scopeRes = resolve_query_toko_ids(ctx, url);
    if (scopeRes.error || !scopeRes.toko_ids) return scopeRes.error || new Response("0", { status: 403 });

    const db = global.database;
    const { penjualan, pembukuan } = global.schema;

    const [sales] = await db
        .select({
            total_barang: sql<number>`COALESCE(SUM(${penjualan.total_barang}), 0)`.as("total_barang"),
            total_harga_modal: sql<number>`COALESCE(SUM(${penjualan.total_harga_modal}), 0)`.as("total_harga_modal"),
            total_harga_jual: sql<number>`COALESCE(SUM(${penjualan.total_harga_jual}), 0)`.as("total_harga_jual"),
        })
        .from(penjualan)
        .where(and(eq(penjualan.tanggal_key, tanggal_key), inArray(penjualan.toko_id, scopeRes.toko_ids)));

    const [expense] = await db
        .select({
            jumlah_uang: sql<number>`COALESCE(SUM(${pembukuan.jumlah_uang}), 0)`.as("jumlah_uang"),
        })
        .from(pembukuan)
        .where(and(eq(pembukuan.tanggal_key, tanggal_key), eq(pembukuan.tipe, 1), inArray(pembukuan.toko_id, scopeRes.toko_ids)));

    let per_toko: Array<{
        toko_id: number;
        nama_toko: string;
        transaksi_count: number;
        total_barang: number;
        total_harga_modal: number;
        total_harga_jual: number;
        jumlah_uang: number;
    }> = [];

    if (scopeRes.is_all) {
        const salesByStore = await db
            .select({
                toko_id: penjualan.toko_id,
                transaksi_count: sql<number>`COUNT(*)`.as("transaksi_count"),
                total_barang: sql<number>`COALESCE(SUM(${penjualan.total_barang}), 0)`.as("total_barang"),
                total_harga_modal: sql<number>`COALESCE(SUM(${penjualan.total_harga_modal}), 0)`.as("total_harga_modal"),
                total_harga_jual: sql<number>`COALESCE(SUM(${penjualan.total_harga_jual}), 0)`.as("total_harga_jual"),
            })
            .from(penjualan)
            .where(and(eq(penjualan.tanggal_key, tanggal_key), inArray(penjualan.toko_id, scopeRes.toko_ids)))
            .groupBy(penjualan.toko_id);

        const expenseByStore = await db
            .select({
                toko_id: pembukuan.toko_id,
                jumlah_uang: sql<number>`COALESCE(SUM(${pembukuan.jumlah_uang}), 0)`.as("jumlah_uang"),
            })
            .from(pembukuan)
            .where(and(eq(pembukuan.tanggal_key, tanggal_key), eq(pembukuan.tipe, 1), inArray(pembukuan.toko_id, scopeRes.toko_ids)))
            .groupBy(pembukuan.toko_id);

        const salesMap = new Map(salesByStore.map((r: any) => [Number(r.toko_id), r]));
        const expenseMap = new Map(expenseByStore.map((r: any) => [Number(r.toko_id), Number(r.jumlah_uang || 0)]));

        per_toko = ctx.allowed_stores.map((s) => {
            const sRow: any = salesMap.get(Number(s.id));
            return {
                toko_id: Number(s.id),
                nama_toko: s.nama,
                transaksi_count: Number(sRow?.transaksi_count || 0),
                total_barang: Number(sRow?.total_barang || 0),
                total_harga_modal: Number(sRow?.total_harga_modal || 0),
                total_harga_jual: Number(sRow?.total_harga_jual || 0),
                jumlah_uang: expenseMap.get(Number(s.id)) || 0,
            };
        });
    }

    return new Response(
        JSON.stringify({
            total_barang: Number(sales?.total_barang || 0),
            total_harga_modal: Number(sales?.total_harga_modal || 0),
            total_harga_jual: Number(sales?.total_harga_jual || 0),
            jumlah_uang: Number(expense?.jumlah_uang || 0),
            per_toko,
        }),
        { status: 200 }
    );
}
