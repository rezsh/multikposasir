<svelte:head>
  <title>KasirKu | Kelola Toko</title>
</svelte:head>

<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { api } from '../../api/api';
  import { auth } from '../../stores/auth.svelte';
  import { cart } from '../../stores/cart.svelte';
  import { toast } from '../../stores/toast.svelte';
  import { confirmDialog } from '../../stores/dialog.svelte';
  import { sse } from '../../stores/sse.svelte';
  import Button from '../../components/ui/Button.svelte';
  import Input from '../../components/ui/Input.svelte';
  import Modal from '../../components/ui/Modal.svelte';
  import Badge from '../../components/ui/Badge.svelte';
  import Skeleton from '../../components/ui/Skeleton.svelte';
  import TablePagination from '../../components/ui/TablePagination.svelte';
  import { formatDateTime } from '../../utils/format';
  import {
    Store,
    Plus,
    Search,
    RefreshCw,
    Pencil,
    Trash2,
    Check,
    AlertCircle,
    MapPin,
    Phone,
    FileText,
    Package,
    ReceiptText,
    Users,
    ArrowRightLeft,
  } from 'lucide-svelte';

  export interface TokoManageItem {
    id: number;
    nama: string;
    deskripsi: string | null;
    alamat: string | null;
    telepon: string | null;
    is_active: number;
    created_ms: number;
    modified_ms: number;
    barang_count?: number;
    penjualan_count?: number;
    user_count?: number;
  }

  let storeList = $state<TokoManageItem[]>([]);
  let loading = $state(true);
  let searchQuery = $state('');

  // Modal: Add Toko
  let isAddModalOpen = $state(false);
  let formNama = $state('');
  let formDeskripsi = $state('');
  let formAlamat = $state('');
  let formTelepon = $state('');
  let formIsActive = $state(true);
  let isSubmittingAdd = $state(false);
  let addErrorMessage = $state<string | null>(null);
  let namaError = $state<string | null>(null);
  let teleponError = $state<string | null>(null);

  // Modal: Edit Toko
  let isEditModalOpen = $state(false);
  let editingStore = $state<TokoManageItem | null>(null);
  let editNama = $state('');
  let editDeskripsi = $state('');
  let editAlamat = $state('');
  let editTelepon = $state('');
  let editIsActive = $state(true);
  let isSubmittingEdit = $state(false);
  let editErrorMessage = $state<string | null>(null);
  let editNamaError = $state<string | null>(null);
  let editTeleponError = $state<string | null>(null);

  const phoneRegex = /^[0-9+\-\s()]+$/;

  async function fetchData() {
    loading = true;
    try {
      const res = await api.get<{ stores: TokoManageItem[] }>('/api/toko?manage=1');
      storeList = Array.isArray(res?.stores) ? res.stores : [];
    } catch (err: any) {
      toast.error('Gagal memuat daftar toko: ' + (err.message || ''));
    } finally {
      loading = false;
    }
  }

  function openAddModal() {
    formNama = '';
    formDeskripsi = '';
    formAlamat = '';
    formTelepon = '';
    formIsActive = true;
    addErrorMessage = null;
    namaError = null;
    teleponError = null;
    isAddModalOpen = true;
  }

  async function handleAddStore(e: Event) {
    e.preventDefault();
    addErrorMessage = null;
    namaError = null;
    teleponError = null;

    const nama = formNama.trim();
    const telepon = formTelepon.trim();
    let hasError = false;

    if (!nama) {
      namaError = 'Nama toko wajib diisi.';
      hasError = true;
    }
    if (telepon && !phoneRegex.test(telepon)) {
      teleponError = 'Format nomor telepon tidak valid.';
      hasError = true;
    }
    if (hasError) return;

    isSubmittingAdd = true;
    try {
      const params = new URLSearchParams({
        nama,
        deskripsi: formDeskripsi.trim(),
        alamat: formAlamat.trim(),
        telepon,
        is_active: formIsActive ? '1' : '0',
      });
      await api.post('/api/toko', params);
      toast.success(`Toko "${nama}" berhasil ditambahkan.`);
      isAddModalOpen = false;
      await Promise.all([fetchData(), auth.fetchProfile()]);
    } catch (err: any) {
      addErrorMessage = err.message || 'Gagal menambahkan toko.';
    } finally {
      isSubmittingAdd = false;
    }
  }

  function openEditModal(store: TokoManageItem) {
    editingStore = store;
    editNama = store.nama || '';
    editDeskripsi = store.deskripsi || '';
    editAlamat = store.alamat || '';
    editTelepon = store.telepon || '';
    editIsActive = Number(store.is_active) === 1;
    editErrorMessage = null;
    editNamaError = null;
    editTeleponError = null;
    isEditModalOpen = true;
  }

  async function handleEditStore(e: Event) {
    e.preventDefault();
    if (!editingStore) return;
    editErrorMessage = null;
    editNamaError = null;
    editTeleponError = null;

    const nama = editNama.trim();
    const telepon = editTelepon.trim();
    let hasError = false;

    if (!nama) {
      editNamaError = 'Nama toko wajib diisi.';
      hasError = true;
    }
    if (telepon && !phoneRegex.test(telepon)) {
      editTeleponError = 'Format nomor telepon tidak valid.';
      hasError = true;
    }
    if (hasError) return;

    isSubmittingEdit = true;
    try {
      const params = new URLSearchParams({
        id: String(editingStore.id),
        nama,
        deskripsi: editDeskripsi.trim(),
        alamat: editAlamat.trim(),
        telepon,
        is_active: editIsActive ? '1' : '0',
      });
      await api.patch('/api/toko', params);
      toast.success(`Toko "${nama}" berhasil diperbarui.`);
      isEditModalOpen = false;
      await Promise.all([fetchData(), auth.fetchProfile()]);
    } catch (err: any) {
      if (err.status === 403 && err.message === '1') {
        editErrorMessage = 'Tidak dapat menonaktifkan satu-satunya toko yang aktif.';
      } else {
        editErrorMessage = err.message || 'Gagal memperbarui toko.';
      }
    } finally {
      isSubmittingEdit = false;
    }
  }

  async function handleSwitchStore(store: TokoManageItem) {
    if (Number(store.is_active) !== 1) {
      toast.warning('Aktifkan toko ini terlebih dahulu sebelum memilihnya.');
      return;
    }
    if (store.id === auth.activeTokoId) return;

    if (cart.items.length > 0) {
      const confirmed = await confirmDialog({
        title: 'Pindah Toko & Kosongkan Keranjang?',
        message: `Keranjang Kasir berisi ${cart.totalItems} item dari "${auth.activeToko?.nama}". Berpindah ke "${store.nama}" akan mengosongkan keranjang. Lanjutkan?`,
        confirmText: 'Ya, Pindah Toko',
        cancelText: 'Batal',
        variant: 'warning',
      });
      if (!confirmed) return;
      cart.clear();
    }

    try {
      await auth.switchToko(store.id);
      toast.success(`Toko aktif diganti ke "${store.nama}".`);
    } catch (err: any) {
      toast.error('Gagal berpindah toko: ' + (err.message || ''));
    }
  }

  async function handleDeleteStore(store: TokoManageItem) {
    const confirmed = await confirmDialog({
      title: 'Hapus Toko?',
      message: `Apakah Anda yakin ingin menghapus toko "${store.nama}"?`,
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      variant: 'danger',
    });
    if (!confirmed) return;

    try {
      await api.delete('/api/toko', new URLSearchParams({ id: String(store.id), force: '0' }));
      toast.success(`Toko "${store.nama}" berhasil dihapus.`);
      await Promise.all([fetchData(), auth.fetchProfile()]);
    } catch (err: any) {
      if (err.status === 403 && err.message === '1') {
        toast.error('Tidak dapat menghapus satu-satunya toko yang aktif.');
      } else if (err.status === 403 && err.message === '2') {
        const forceConfirmed = await confirmDialog({
          title: 'Toko Masih Memiliki Data!',
          message: `Toko "${store.nama}" memiliki data barang, penjualan, atau pembukuan. Menghapus paksa akan menghapus seluruh data toko ini secara permanen. Tetap hapus?`,
          confirmText: 'Ya, Hapus Permanen',
          cancelText: 'Batal',
          variant: 'danger',
        });
        if (!forceConfirmed) return;
        try {
          await api.delete('/api/toko', new URLSearchParams({ id: String(store.id), force: '1' }));
          toast.success(`Toko "${store.nama}" beserta seluruh datanya berhasil dihapus.`);
          await Promise.all([fetchData(), auth.fetchProfile()]);
        } catch (err2: any) {
          toast.error('Gagal menghapus toko: ' + (err2.message || ''));
        }
      } else {
        toast.error('Gagal menghapus toko: ' + (err.message || ''));
      }
    }
  }

  const filteredStores = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return storeList;
    return storeList.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        (s.alamat || '').toLowerCase().includes(q) ||
        (s.deskripsi || '').toLowerCase().includes(q) ||
        String(s.id).includes(q)
    );
  });

  let currentPage = $state(1);
  let pageSize = $state(10);
  const paginatedStores = $derived(
    filteredStores.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  );

  $effect(() => {
    void searchQuery;
    currentPage = 1;
  });

  let sseUnsub: (() => void) | null = null;

  onMount(() => {
    fetchData();
    sseUnsub = sse.subscribe((event) => {
      if (event?.code === 'REFRESH_TOKO' || event?.code === 'UPDATE_TOKO_SETTING') {
        fetchData();
      }
    });
  });

  onDestroy(() => {
    sseUnsub?.();
  });
</script>

<div class="space-y-6">
  <!-- Header -->
  <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
    <div>
      <h1 class="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
        <Store class="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
        <span>Kelola Toko</span>
      </h1>
      <p class="text-xs text-[var(--text-secondary)] mt-1">
        Kelola daftar cabang toko, status aktif, dan pilih toko yang sedang dikelola.
      </p>
    </div>

    <div class="flex items-center gap-2 shrink-0">
      <Button variant="secondary" size="sm" onclick={fetchData} loading={loading} title="Segarkan Data">
        <RefreshCw class="w-3.5 h-3.5" />
        <span class="hidden sm:inline">Refresh</span>
      </Button>
      <Button variant="primary" size="sm" onclick={openAddModal}>
        <Plus class="w-3.5 h-3.5" />
        <span>Tambah Toko</span>
      </Button>
    </div>
  </div>

  <!-- Search Bar -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div class="w-full sm:w-72 md:w-80">
      <Input
        id="search-toko-input"
        type="text"
        placeholder="Cari nama toko, alamat, atau ID..."
        bind:value={searchQuery}
        clearable
        class="h-9 text-xs"
      >
        {#snippet prefix()}
          <Search class="w-3.5 h-3.5 text-neutral-400" />
        {/snippet}
      </Input>
    </div>
    <div class="text-xs text-[var(--text-secondary)]">
      Total: <span class="font-semibold text-[var(--text-primary)]">{storeList.length}</span> toko
      ({storeList.filter((s) => Number(s.is_active) === 1).length} aktif)
    </div>
  </div>

  <!-- Table -->
  <div class="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
    <div class="overflow-x-auto">
      <table class="w-full text-xs border-collapse">
        <thead class="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-medium text-[11px]">
          <tr>
            <th class="py-2.5 px-3 text-center w-14">ID</th>
            <th class="py-2.5 px-3 text-left">Toko</th>
            <th class="py-2.5 px-3 text-left">Kontak & Alamat</th>
            <th class="py-2.5 px-3 text-center">Ringkasan</th>
            <th class="py-2.5 px-3 text-center">Status</th>
            <th class="py-2.5 px-3 text-center">Dibuat</th>
            <th class="py-2.5 px-3 text-center w-48">Action</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-[var(--border-subtle)]">
          {#if loading}
            {#each Array(3) as _}
              <tr>
                <td class="py-3 px-3 text-center"><Skeleton class="h-4 w-8 mx-auto" /></td>
                <td class="py-3 px-3"><Skeleton class="h-4 w-40" /></td>
                <td class="py-3 px-3"><Skeleton class="h-4 w-48" /></td>
                <td class="py-3 px-3 text-center"><Skeleton class="h-4 w-28 mx-auto" /></td>
                <td class="py-3 px-3 text-center"><Skeleton class="h-5 w-16 mx-auto" /></td>
                <td class="py-3 px-3 text-center"><Skeleton class="h-4 w-28 mx-auto" /></td>
                <td class="py-3 px-3 text-center"><Skeleton class="h-7 w-32 mx-auto" /></td>
              </tr>
            {/each}
          {:else if paginatedStores.length === 0}
            <tr>
              <td colspan="7" class="py-12 text-center text-neutral-500">
                <div class="flex flex-col items-center justify-center gap-2">
                  <Store class="w-8 h-8 text-neutral-400 opacity-60" />
                  <p class="font-medium text-xs">Tidak ada toko ditemukan.</p>
                </div>
              </td>
            </tr>
          {:else}
            {#each paginatedStores as store (store.id)}
              {@const isActiveSession = store.id === auth.activeTokoId}
              {@const isStoreActive = Number(store.is_active) === 1}
              <tr class="hover:bg-neutral-50/70 dark:hover:bg-neutral-900/40 transition-colors">
                <td class="py-2.5 px-3 text-center font-medium text-neutral-500 tabular-nums">
                  {store.id}
                </td>

                <td class="py-2.5 px-3">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-semibold text-[var(--text-primary)]">{store.nama}</span>
                    {#if isActiveSession}
                      <Badge variant="info" size="sm">Sedang Aktif</Badge>
                    {/if}
                  </div>
                  {#if store.deskripsi}
                    <p class="text-[11px] text-[var(--text-muted)] mt-0.5 line-clamp-1">{store.deskripsi}</p>
                  {/if}
                </td>

                <td class="py-2.5 px-3">
                  <div class="space-y-0.5 text-[11px] text-[var(--text-secondary)]">
                    {#if store.alamat}
                      <div class="flex items-center gap-1">
                        <MapPin class="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                        <span class="truncate max-w-[220px]">{store.alamat}</span>
                      </div>
                    {/if}
                    {#if store.telepon}
                      <div class="flex items-center gap-1">
                        <Phone class="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                        <span>{store.telepon}</span>
                      </div>
                    {/if}
                    {#if !store.alamat && !store.telepon}
                      <span class="text-[var(--text-muted)]">-</span>
                    {/if}
                  </div>
                </td>

                <td class="py-2.5 px-3 text-center">
                  <div class="inline-flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                    <span class="inline-flex items-center gap-1" title="Jumlah Produk">
                      <Package class="w-3 h-3 text-neutral-400" />
                      {store.barang_count ?? 0}
                    </span>
                    <span class="inline-flex items-center gap-1" title="Jumlah Transaksi">
                      <ReceiptText class="w-3 h-3 text-neutral-400" />
                      {store.penjualan_count ?? 0}
                    </span>
                    <span class="inline-flex items-center gap-1" title="Staf Ditugaskan">
                      <Users class="w-3 h-3 text-neutral-400" />
                      {store.user_count ?? 0}
                    </span>
                  </div>
                </td>

                <td class="py-2.5 px-3 text-center">
                  {#if isStoreActive}
                    <Badge variant="success" size="sm">Aktif</Badge>
                  {:else}
                    <Badge variant="neutral" size="sm">Nonaktif</Badge>
                  {/if}
                </td>

                <td class="py-2.5 px-3 text-center tabular-nums text-neutral-500 text-[11px]">
                  {formatDateTime(store.created_ms)}
                </td>

                <td class="py-2.5 px-3 text-center">
                  <div class="flex items-center justify-center gap-1.5">
                    {#if !isActiveSession}
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!isStoreActive}
                        onclick={() => handleSwitchStore(store)}
                        title="Jadikan Toko Aktif"
                      >
                        <ArrowRightLeft class="w-3 h-3" />
                        <span class="hidden sm:inline">Pilih</span>
                      </Button>
                    {/if}
                    <Button variant="secondary" size="sm" onclick={() => openEditModal(store)} title="Edit Toko">
                      <Pencil class="w-3 h-3" />
                      <span class="hidden sm:inline">Edit</span>
                    </Button>
                    <Button variant="danger" size="sm" onclick={() => handleDeleteStore(store)} title="Hapus Toko">
                      <Trash2 class="w-3 h-3" />
                    </Button>
                  </div>
                </td>
              </tr>
            {/each}
          {/if}
        </tbody>
      </table>
    </div>

    <TablePagination
      bind:currentPage
      bind:pageSize
      totalItems={filteredStores.length}
      currentItemsCount={paginatedStores.length}
      itemLabel="toko"
      storageKey="toko_limit"
    />
  </div>
</div>

<!-- MODAL: Tambah Toko -->
<Modal bind:open={isAddModalOpen} title="Tambah Toko Baru" size="md">
  <form novalidate onsubmit={handleAddStore} class="space-y-4">
    {#if addErrorMessage}
      <div class="p-3 rounded-md border border-red-500/30 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs flex items-start gap-2">
        <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
        <span>{addErrorMessage}</span>
      </div>
    {/if}

    <Input
      id="toko-nama"
      label="Nama Toko"
      bind:value={formNama}
      placeholder="contoh: Cabang Bandung"
      required
      autofocus
      error={namaError || undefined}
      oninput={() => { if (formNama.trim()) namaError = null; }}
    >
      {#snippet prefix()}
        <Store class="w-4 h-4 text-neutral-400" />
      {/snippet}
    </Input>

    <Input
      id="toko-deskripsi"
      label="Deskripsi Singkat"
      bind:value={formDeskripsi}
      placeholder="contoh: Toko Sembako & Kebutuhan Harian"
    >
      {#snippet prefix()}
        <FileText class="w-4 h-4 text-neutral-400" />
      {/snippet}
    </Input>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Input
        id="toko-alamat"
        label="Alamat"
        bind:value={formAlamat}
        placeholder="Jl. Merdeka No. 10"
      >
        {#snippet prefix()}
          <MapPin class="w-4 h-4 text-neutral-400" />
        {/snippet}
      </Input>

      <Input
        id="toko-telepon"
        label="No. Telepon"
        bind:value={formTelepon}
        placeholder="0812-3456-7890"
        error={teleponError || undefined}
        oninput={() => { teleponError = null; }}
      >
        {#snippet prefix()}
          <Phone class="w-4 h-4 text-neutral-400" />
        {/snippet}
      </Input>
    </div>

    <label class="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer select-none">
      <input type="checkbox" bind:checked={formIsActive} class="rounded border-neutral-300 dark:border-neutral-700" />
      <span>Aktifkan toko ini (dapat dipilih oleh kasir/admin)</span>
    </label>

    <div class="flex items-center justify-end gap-2 pt-4 border-t border-neutral-200 dark:border-neutral-800">
      <Button type="button" variant="secondary" onclick={() => (isAddModalOpen = false)}>Batal</Button>
      <Button type="submit" variant="primary" loading={isSubmittingAdd}>
        <Plus class="w-3.5 h-3.5" />
        <span>Buat Toko</span>
      </Button>
    </div>
  </form>
</Modal>

<!-- MODAL: Edit Toko -->
<Modal bind:open={isEditModalOpen} title="Edit Toko" size="md">
  {#if editingStore}
    <form novalidate onsubmit={handleEditStore} class="space-y-4">
      {#if editErrorMessage}
        <div class="p-3 rounded-md border border-red-500/30 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs flex items-start gap-2">
          <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
          <span>{editErrorMessage}</span>
        </div>
      {/if}

      <Input
        id="edit-toko-nama"
        label="Nama Toko"
        bind:value={editNama}
        placeholder="Nama Toko"
        required
        autofocus
        error={editNamaError || undefined}
        oninput={() => { if (editNama.trim()) editNamaError = null; }}
      >
        {#snippet prefix()}
          <Store class="w-4 h-4 text-neutral-400" />
        {/snippet}
      </Input>

      <Input
        id="edit-toko-deskripsi"
        label="Deskripsi Singkat"
        bind:value={editDeskripsi}
        placeholder="Deskripsi toko"
      >
        {#snippet prefix()}
          <FileText class="w-4 h-4 text-neutral-400" />
        {/snippet}
      </Input>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          id="edit-toko-alamat"
          label="Alamat"
          bind:value={editAlamat}
          placeholder="Alamat lengkap"
        >
          {#snippet prefix()}
            <MapPin class="w-4 h-4 text-neutral-400" />
          {/snippet}
        </Input>

        <Input
          id="edit-toko-telepon"
          label="No. Telepon"
          bind:value={editTelepon}
          placeholder="0812-3456-7890"
          error={editTeleponError || undefined}
          oninput={() => { editTeleponError = null; }}
        >
          {#snippet prefix()}
            <Phone class="w-4 h-4 text-neutral-400" />
          {/snippet}
        </Input>
      </div>

      <label class="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer select-none">
        <input type="checkbox" bind:checked={editIsActive} class="rounded border-neutral-300 dark:border-neutral-700" />
        <span>Toko aktif</span>
      </label>

      <div class="flex items-center justify-end gap-2 pt-4 border-t border-neutral-200 dark:border-neutral-800">
        <Button type="button" variant="secondary" onclick={() => (isEditModalOpen = false)}>Batal</Button>
        <Button type="submit" variant="primary" loading={isSubmittingEdit}>
          <Check class="w-3.5 h-3.5" />
          <span>Simpan Perubahan</span>
        </Button>
      </div>
    </form>
  {/if}
</Modal>
