<script lang="ts">
  import { auth, Permissions } from '../../stores/auth.svelte';
  import { getTokoFilterMeta, type TokoFilterValue } from '../../utils/tokoFilter';
  import { Store, Layers, X } from 'lucide-svelte';

  interface Props {
    value?: TokoFilterValue;
    onchange?: (value: TokoFilterValue) => void;
  }

  let {
    value = $bindable<TokoFilterValue>('active'),
    onchange,
  }: Props = $props();

  const visible = $derived(auth.can(Permissions.ADMINISTRATOR) || auth.canSwitchToko);
  const storeCount = $derived(auth.tokoList.length || (auth.activeToko ? 1 : 0));
  const meta = $derived(getTokoFilterMeta(value, auth.activeToko, auth.tokoList));

  function selectValue(next: TokoFilterValue) {
    let normalized: TokoFilterValue = next;
    if (
      next !== 'active' &&
      next !== 'all' &&
      auth.activeTokoId !== null &&
      String(next) === String(auth.activeTokoId)
    ) {
      normalized = 'active';
    }
    if (value === normalized) return;
    value = normalized;
    onchange?.(normalized);
  }
</script>

{#if visible}
  <div class="inline-flex items-center">
    <div
      role="group"
      aria-label="Filter toko"
      class="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg border transition-all {meta.isFiltered
        ? 'border-[var(--brand)]/55 bg-[var(--brand-soft)] ring-2 ring-[var(--brand)]/20 shadow-xs'
        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'}"
    >
      <!-- Active Store Button -->
      <button
        type="button"
        onclick={() => selectValue('active')}
        title={`Tampilkan hanya toko aktif (${auth.activeToko?.nama || 'Toko Aktif'})`}
        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer {!meta.isFiltered
          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs border border-[var(--border-subtle)] font-semibold'
          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/70 border border-transparent'}"
      >
        <Store class="w-3.5 h-3.5 shrink-0 {!meta.isFiltered ? 'text-[var(--brand)]' : 'opacity-70'}" />
        <span class="max-w-[140px] truncate">{auth.activeToko?.nama || 'Toko Aktif'}</span>
      </button>

      <!-- All Stores Combined Button -->
      <button
        type="button"
        onclick={() => selectValue('all')}
        title="Gabungkan data dari semua toko yang Anda miliki"
        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-all cursor-pointer {meta.isAll
          ? 'bg-[var(--brand)] text-[var(--accent-fg)] font-semibold shadow-xs border border-transparent'
          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/70 font-medium border border-transparent'}"
      >
        {#if meta.isAll}
          <span class="w-1.5 h-1.5 rounded-full bg-white shrink-0"></span>
        {/if}
        <Layers class="w-3.5 h-3.5 shrink-0 {meta.isAll ? '' : 'opacity-75'}" />
        <span>Semua Toko</span>
        {#if storeCount > 0}
          <span
            class="px-1.5 py-0.2 rounded-full text-[10px] font-semibold tabular-nums leading-tight {meta.isAll
              ? 'bg-white/20 text-white'
              : 'bg-neutral-200/80 dark:bg-neutral-700/80 text-[var(--text-secondary)]'}"
          >
            {storeCount}
          </span>
        {/if}
      </button>

      <!-- Active Focus Badge when filtered to a specific branch via table action -->
      {#if meta.isFiltered && !meta.isAll && meta.selectedStore}
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-[var(--brand)] text-[var(--accent-fg)] font-semibold shadow-xs">
          <span class="w-1.5 h-1.5 rounded-full bg-white shrink-0"></span>
          <span class="max-w-[130px] truncate">{meta.selectedStore.nama}</span>
        </span>
      {/if}

      <!-- Quick Clear Filter -->
      {#if meta.isFiltered}
        <button
          type="button"
          onclick={() => selectValue('active')}
          title="Reset filter ke toko aktif"
          aria-label="Reset filter toko"
          class="p-1 rounded-md text-[var(--brand-ink)] hover:bg-[var(--brand)]/15 transition-colors cursor-pointer"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      {/if}
    </div>
  </div>
{/if}
