<script lang="ts">
  import type { Snippet } from 'svelte';
  import Sidebar from './Sidebar.svelte';
  import Topbar from './Topbar.svelte';
  import { ui } from '../../stores/ui.svelte';
  import { sse } from '../../stores/sse.svelte';
  import { WifiOff, RefreshCw } from 'lucide-svelte';

  interface Props {
    children?: Snippet;
  }

  let { children }: Props = $props();

  const isSseDown = $derived(sse.status !== 'online' && !sse.isTokenReconnecting);
</script>

<div class="min-h-screen flex bg-[var(--bg-canvas)] text-neutral-900 dark:text-neutral-100">
  <!-- Left Sidebar (fixed on desktop, off-canvas on mobile) -->
  <Sidebar />

  <!-- Main Content Wrapper with dynamic responsive padding -->
  <div class="flex-1 flex flex-col min-w-0 transition-all duration-200 ease-out {ui.sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-64'}">
    <!-- Sticky Header Wrapper: Keeps Topbar and Offline Banner fixed when scrolling -->
    <div class="sticky top-0 z-30">
      <Topbar ontogglemobile={() => ui.toggleMobileSidebar()} />

      {#if isSseDown}
        <div class="bg-red-50/95 dark:bg-red-950/95 border-b border-red-200 dark:border-red-900/60 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-red-700 dark:text-red-400 text-xs transition-all select-none backdrop-blur-md shadow-xs">
          <div class="flex items-center gap-2 min-w-0">
            <WifiOff class="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
            <p class="truncate sm:whitespace-normal font-medium">
              Koneksi ke server terputus. Seluruh input, tombol aksi, dan konten dinonaktifkan sementara hingga tersambung kembali.
            </p>
          </div>
        </div>
      {/if}
    </div>

    <main
      inert={isSseDown ? true : undefined}
      class="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto transition-all duration-200 {isSseDown ? 'opacity-40 pointer-events-none select-none cursor-not-allowed [&_*]:pointer-events-none' : ''}"
    >
      {@render children?.()}
    </main>
  </div>
</div>
