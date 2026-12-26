<script>
  import { onMount } from 'svelte';
  import { asset } from '$app/paths';
  import '../app.css';

  let { children } = $props();

  onMount(() => {
    navigator.serviceWorker?.register(asset('service-worker.js')).catch((error) => {
      console.warn('[PWA] Service Worker registration failed:', error);
    });
  });
</script>

{@render children()}
