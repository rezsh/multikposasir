<script lang="ts">
  import { auth, Permissions } from '../../stores/auth.svelte';
  import { router } from '../../stores/router.svelte';
  import { getTokoFilterMeta, type TokoFilterValue } from '../../utils/tokoFilter';
  import { Layers, Store, RotateCcw, ArrowRight } from 'lucide-svelte';

  interface Props {
    value?: TokoFilterValue;
    onreset?: () => void;
  }

  let {
    value = $bindable<TokoFilterValue>('active'),
    onreset,
  }: Props = $props();

  const visible = $derived(auth.can(Permissions.ADMINISTRATOR) || auth.canSwitchToko);
  const meta = $derived(getTokoFilterMeta(value, auth.activeToko, auth.tokoList));

  function handleReset() {
    value = 'active';
    onreset?.();
  }
</script>

{#if visible && meta.isFiltered}
  <div
    role="status"
    class="rounded-lg border border-[var(--brand)]/40 bg-[var(--brand-soft)] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs"
  >
    <div class="flex items-start sm:items-center gap-3 min-w-0">
      <div class="w-7 h-7 rounded-md bg-[var(--brand)] text-[var(--accent-fg)] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
        {#if meta.isAll}
          <Layers class="w-3.5 h-3.5" />
        {:else}
          <Store class="w-3.5 h-3.5" />
        {/if}
      </div>
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--brand)] text-[var(--accent-fg)] text-[10px] font-bold uppercase tracking-wider leading-none">
            <span class="w-1.5 h-1.5 rounded-full bg-white"></span>
            Filter Nyala
          </span>
          <span class="text-xs sm:text-sm font-bold text-[var(--brand-ink)] truncate">
            {meta.bannerTitle}
          </span>
        </div>
        <p class="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
          {meta.bannerDescription}
        </p>
      </div>
    </div>

    <div class="flex items-center gap-2 shrink-0 self-end sm:self-center">
      {#if meta.isAll && auth.tokoList.length <= 1 && auth.can(Permissions.ADMINISTRATOR)}
        <button
          type="button"
          onclick={() => router.navigate('/toko')}
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--brand)]/35 bg-[var(--bg-surface)]/80 hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--brand-ink)] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Tambah Cabang</span>
          <ArrowRight class="w-3 h-3" />
        </button>
      {/if}
      <button
        type="button"
        onclick={handleReset}
        class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--brand)]/40 bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--brand-ink)] shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
      >
        <RotateCcw class="w-3.5 h-3.5" />
        <span>Reset ke Toko Aktif</span>
      </button>
    </div>
  </div>
{/if}
