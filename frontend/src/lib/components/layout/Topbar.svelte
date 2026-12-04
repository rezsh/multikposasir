<script lang="ts">
  import { router } from '../../stores/router.svelte';
  import { auth, Permissions } from '../../stores/auth.svelte';
  import { cart } from '../../stores/cart.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { dialog } from '../../stores/dialog.svelte';
  import { sse } from '../../stores/sse.svelte';
  import { toast } from '../../stores/toast.svelte';
  import SseStatus from './SseStatus.svelte';
  import ThemeToggle from './ThemeToggle.svelte';
  import CalendarWidget from './CalendarWidget.svelte';
  import {
    Menu,
    LogOut,
    ShoppingBag,
    PanelLeft,
    LayoutDashboard,
    Package,
    Tag,
    ArrowDownToLine,
    Undo2,
    ReceiptText,
    TrendingDown,
    BarChart3,
    Users,
    ShieldAlert,
    Settings,
    UserCircle,
    Store,
    ChevronDown,
    Check,
    MapPin,
  } from 'lucide-svelte';

  interface Props {
    ontogglemobile?: () => void;
  }

  let { ontogglemobile }: Props = $props();

  let storeDropdownOpen = $state(false);
  let switchingStore = $state(false);
  let dropdownRef = $state<HTMLDivElement | null>(null);

  const routeTitles: Record<string, { title: string; section: string; icon: any }> = {
    '/': { title: 'Dashboard', section: 'Utama', icon: LayoutDashboard },
    '/kasir': { title: 'Kasir', section: 'Utama', icon: ShoppingBag },
    '/barang/daftar_barang': { title: 'Daftar Barang', section: 'Barang', icon: Package },
    '/barang/kategori_barang': { title: 'Kategori Barang', section: 'Barang', icon: Tag },
    '/barang/barang_masuk': { title: 'Barang Masuk', section: 'Barang', icon: ArrowDownToLine },
    '/barang/retur_barang': { title: 'Retur Barang', section: 'Barang', icon: Undo2 },
    '/pembukuan/penjualan': { title: 'Penjualan', section: 'Pembukuan', icon: ReceiptText },
    '/pembukuan/pengeluaran': { title: 'Pengeluaran', section: 'Pembukuan', icon: TrendingDown },
    '/pembukuan/laporan': { title: 'Laporan', section: 'Pembukuan', icon: BarChart3 },
    '/toko': { title: 'Kelola Toko', section: 'Sistem', icon: Store },
    '/users': { title: 'Users', section: 'Sistem', icon: Users },
    '/rp': { title: 'Roles', section: 'Sistem', icon: ShieldAlert },
    '/settings': { title: 'Settings', section: 'Sistem', icon: Settings },
    '/profile': { title: 'Profile', section: 'User', icon: UserCircle },
  };

  function handleWindowClick(e: MouseEvent) {
    if (storeDropdownOpen && dropdownRef && !dropdownRef.contains(e.target as Node)) {
      storeDropdownOpen = false;
    }
  }

  async function handleSelectStore(tokoId: number) {
    storeDropdownOpen = false;
    if (tokoId === auth.activeTokoId || switchingStore) return;

    if (cart.items.length > 0) {
      const confirmed = await dialog.confirm({
        title: 'Pindah Toko & Kosongkan Keranjang?',
        message: `Keranjang Kasir saat ini berisi ${cart.totalItems} item dari toko "${auth.activeToko?.nama}". Berpindah toko akan mengosongkan keranjang. Lanjutkan?`,
        confirmText: 'Ya, Pindah Toko',
        cancelText: 'Batal',
        variant: 'warning',
      });
      if (!confirmed) return;
      cart.clear();
    }

    switchingStore = true;
    try {
      await auth.switchToko(tokoId);
      const chosen = auth.tokoList.find((t) => t.id === tokoId);
      toast.success(`Beralih ke toko "${chosen?.nama || 'Toko'}".`, 'Toko Aktif Diubah');
    } catch (err: any) {
      toast.error('Gagal mengganti toko: ' + (err.message || ''));
    } finally {
      switchingStore = false;
    }
  }

  async function handleLogout() {
    const confirmed = await dialog.confirm({
      title: 'Keluar dari Akun KasirKu',
      message: 'Apakah Anda yakin ingin mengakhiri sesi kasir saat ini? Anda harus login kembali untuk melanjutkan.',
      confirmText: 'Keluar Akun',
      cancelText: 'Batal',
      variant: 'danger',
    });
    if (confirmed) {
      sse.disconnect();
      await auth.logout();
      router.navigate('/login', true);
    }
  }
</script>

<svelte:window onclick={handleWindowClick} />

<header class="h-14 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-md flex items-center justify-between px-4 sm:px-6 relative z-30">
  <!-- Left: Hamburger (Mobile) / Sidebar Collapse Toggle (Desktop) + Online Status + Store Switcher -->
  <div class="flex items-center gap-2.5 min-w-0">
    <!-- Mobile Hamburger Button -->
    <button
      type="button"
      class="p-1.5 -ml-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] lg:hidden"
      onclick={ontogglemobile}
      aria-label="Buka menu navigasi"
    >
      <Menu class="w-5 h-5" />
    </button>

    <!-- Desktop Sidebar Toggle Button (especially visible when sidebar is collapsed) -->
    <button
      type="button"
      class="hidden lg:flex p-1.5 -ml-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
      onclick={() => ui.toggleSidebar()}
      aria-label="Toggle sidebar (Ctrl+B)"
      title="Toggle sidebar (Ctrl+B)"
    >
      <PanelLeft class="w-4 h-4" />
    </button>

    <!-- Server Connection Online / Offline Status -->
    <SseStatus />

    <!-- Active Store Pill / Multi-Store Switcher -->
    {#if auth.activeToko}
      <div class="relative min-w-0" bind:this={dropdownRef}>
        {#if auth.canSwitchToko}
          <button
            type="button"
            onclick={() => (storeDropdownOpen = !storeDropdownOpen)}
            disabled={switchingStore || (sse.status !== 'online' && !sse.isTokenReconnecting)}
            title="Pilih toko aktif"
            class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] transition-colors max-w-[170px] sm:max-w-[230px]"
          >
            <Store class="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
            <span class="truncate">{auth.activeToko.nama}</span>
            <ChevronDown class="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform {storeDropdownOpen ? 'rotate-180' : ''}" />
          </button>

          {#if storeDropdownOpen}
            <div class="absolute left-0 mt-1.5 w-64 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-lg py-1.5 z-50">
              <div class="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                Pilih Toko Aktif ({auth.tokoList.length})
              </div>
              <div class="max-h-60 overflow-y-auto py-1">
                {#each auth.tokoList as store (store.id)}
                  {@const isSelected = store.id === auth.activeTokoId}
                  <button
                    type="button"
                    onclick={() => handleSelectStore(store.id)}
                    class="w-full px-3 py-2 text-left flex items-start justify-between gap-2 hover:bg-[var(--bg-hover)] transition-colors {isSelected ? 'bg-[var(--brand-soft)]/50' : ''}"
                  >
                    <div class="min-w-0 flex-1">
                      <div class="text-xs font-medium truncate {isSelected ? 'text-[var(--brand-ink)] font-semibold' : 'text-[var(--text-primary)]'}">
                        {store.nama}
                      </div>
                      {#if store.alamat}
                        <div class="text-[10px] text-[var(--text-muted)] truncate flex items-center gap-1 mt-0.5">
                          <MapPin class="w-2.5 h-2.5 shrink-0" />
                          <span class="truncate">{store.alamat}</span>
                        </div>
                      {/if}
                    </div>
                    {#if isSelected}
                      <Check class="w-3.5 h-3.5 text-[var(--brand)] shrink-0 mt-0.5" />
                    {/if}
                  </button>
                {/each}
              </div>
              {#if auth.can(Permissions.ADMINISTRATOR)}
                <div class="border-t border-[var(--border-subtle)] pt-1 mt-1 px-1.5">
                  <button
                    type="button"
                    onclick={() => {
                      storeDropdownOpen = false;
                      router.navigate('/toko');
                    }}
                    class="w-full px-2.5 py-1.5 rounded text-xs font-medium text-[var(--brand-ink)] hover:bg-[var(--bg-hover)] flex items-center justify-between transition-colors"
                  >
                    <span>Kelola Semua Toko</span>
                    <Store class="w-3.5 h-3.5" />
                  </button>
                </div>
              {/if}
            </div>
          {/if}
        {:else}
          <div
            class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 text-xs font-medium text-[var(--text-secondary)] max-w-[150px] sm:max-w-[210px]"
            title={auth.activeToko.nama}
          >
            <Store class="w-3.5 h-3.5 text-[var(--brand)] shrink-0" />
            <span class="truncate">{auth.activeToko.nama}</span>
          </div>
        {/if}
      </div>
    {/if}
  </div>

  <!-- Right: Shortcuts, Status & Controls -->
  <div class="flex items-center gap-2 sm:gap-3 shrink-0">
    <!-- Quick POS Button if on other page -->
    {#if router.currentPath !== '/kasir' && auth.can(Permissions.KASIR)}
      <button
        type="button"
        onclick={() => {
          if (sse.status !== 'online' && !sse.isTokenReconnecting) {
            toast.warning('Server sedang terputus (SSE offline). Navigasi dinonaktifkan.', 'Koneksi Offline');
            return;
          }
          router.navigate('/kasir');
        }}
        disabled={sse.status !== 'online' && !sse.isTokenReconnecting}
        title={sse.status !== 'online' && !sse.isTokenReconnecting ? 'Server terputus (SSE offline) - Navigasi dinonaktifkan' : 'Buka Kasir'}
        class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[var(--brand)] text-[var(--accent-fg)] hover:bg-[var(--brand-hover)] shadow-2xs transition-colors {sse.status !== 'online' && !sse.isTokenReconnecting ? 'opacity-40 cursor-not-allowed' : ''}"
      >
        <ShoppingBag class="w-3.5 h-3.5" />
        <span>Buka Kasir</span>
      </button>
    {/if}

    <!-- Live Interactive Calendar Widget -->
    <CalendarWidget />

    <ThemeToggle />

    <!-- Sign Out button -->
    <button
      type="button"
      onclick={handleLogout}
      class="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition-colors hover:border-red-300 dark:hover:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400"
      aria-label="Keluar dari akun"
      title="Keluar (Sign Out)"
    >
      <LogOut class="w-4 h-4" />
    </button>
  </div>
</header>
