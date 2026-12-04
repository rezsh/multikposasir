import type { TokoInfo } from '../stores/auth.svelte';

export type TokoFilterValue = 'active' | 'all' | string;

export function buildTokoScopeParam(filter: TokoFilterValue, prefix: '?' | '&' = '&'): string {
  if (filter === 'all') return `${prefix}scope=all`;
  if (filter !== 'active' && /^\d+$/.test(filter)) return `${prefix}toko_id=${filter}`;
  return '';
}

export interface TokoFilterMeta {
  isFiltered: boolean;
  isAll: boolean;
  selectedStore: TokoInfo | null;
  badgeLabel: string;
  bannerTitle: string;
  bannerDescription: string;
}

export function getTokoFilterMeta(
  filter: TokoFilterValue,
  activeToko: TokoInfo | null,
  tokoList: TokoInfo[]
): TokoFilterMeta {
  if (filter === 'all') {
    const count = tokoList.length || 1;
    const names = tokoList.map((t) => t.nama).join(', ');
    return {
      isFiltered: true,
      isAll: true,
      selectedStore: null,
      badgeLabel: `Semua Toko (${count})`,
      bannerTitle: `Semua Toko (${count} Toko Digabungkan)`,
      bannerDescription:
        count > 1
          ? `Menampilkan data gabungan dari: ${names}. Kasir aktif tetap berada pada ${activeToko?.nama || 'Toko Aktif'}.`
          : `Mode gabungan aktif untuk ${activeToko?.nama || 'toko Anda'}. Tambah toko cabang untuk melihat perbandingan antar toko.`,
    };
  }

  if (filter !== 'active' && /^\d+$/.test(filter)) {
    const found = tokoList.find((t) => String(t.id) === String(filter)) || null;
    const isSameAsActive = found && activeToko && Number(found.id) === Number(activeToko.id);
    if (found && !isSameAsActive) {
      return {
        isFiltered: true,
        isAll: false,
        selectedStore: found,
        badgeLabel: `Filter: ${found.nama}`,
        bannerTitle: `Hanya ${found.nama}`,
        bannerDescription: `Menampilkan data khusus cabang "${found.nama}". Toko aktif kasir tidak berubah (${activeToko?.nama || 'Toko Aktif'}).`,
      };
    }
  }

  return {
    isFiltered: false,
    isAll: false,
    selectedStore: activeToko,
    badgeLabel: activeToko?.nama || 'Toko Aktif',
    bannerTitle: activeToko?.nama || 'Toko Aktif',
    bannerDescription: '',
  };
}
