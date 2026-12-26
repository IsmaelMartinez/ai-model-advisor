<script>
  import ModelRow from './ModelRow.svelte';

  /**
   * @type {{ task: Object, grouped: Object, deploy: string | null, filters: Array }}
   * grouped: result of ModelSelector.getTaskModelsGroupedByTier
   */
  let { task, grouped, deploy, filters } = $props();

  const MATURITY = {
    excellent: 'Works well on-device.',
    good: 'Works on-device with the right model.',
    limited: 'Hard to run on-device.',
    emerging: 'On-device support is still early.'
  };

  const TIERS = [
    { key: 'lightweight', title: 'Up to 500 MB', hint: 'Phones, laptops and small devices' },
    { key: 'standard', title: '500 MB to 4 GB', hint: 'A desktop with a GPU, or the cloud' },
    { key: 'advanced', title: '4 GB to 20 GB', hint: 'A dedicated GPU' }
  ];

  const visibleTiers = $derived(TIERS.filter(({ key }) => grouped[key].models.length));
  const oversized = $derived(grouped.xlarge.models);
</script>

<section aria-labelledby="results-title">
  <header>
    <h2 id="results-title" tabindex="-1">{task.label}</h2>
    <p>{task.description}. <strong>{MATURITY[task.edgeMaturity]}</strong> {task.edgeNotes}.</p>
  </header>

  <nav aria-label="Where it runs">
    {#each filters as filter (filter.label)}
      <a
        href={filter.href}
        aria-current={filter.value === deploy ? 'true' : undefined}
        data-sveltekit-reset="false"
      >
        {filter.label} <span>{filter.count}</span>
      </a>
    {/each}
  </nav>

  <p class="sr-only" role="status">{grouped.totalShown} models for {task.label}</p>

  {#if grouped.totalShown === 0}
    <p class="empty">
      We don't list a model for this task that runs there yet.
      <a href={filters[0].href} data-sveltekit-reset="false">Show models for any device</a>
    </p>
  {/if}

  {#each visibleTiers as tier (tier.key)}
    <div class="tier">
      <h3>{tier.title} <span>{tier.hint}</span></h3>
      <ol>
        {#each grouped[tier.key].models as model (model.id)}
          <ModelRow {model} />
        {/each}
      </ol>
    </div>
  {/each}

  {#if oversized.length}
    <!-- Out of scope for "no server", so available but closed, again for each new task -->
    {#key task.key}
      <details>
        <summary>
          {oversized.length} {oversized.length === 1 ? 'model' : 'models'} over 20 GB, which {oversized.length === 1 ? 'needs' : 'need'} a server
        </summary>
        <ol>
          {#each oversized as model (model.id)}
            <ModelRow {model} />
          {/each}
        </ol>
      </details>
    {/key}
  {/if}

  {#if grouped.totalShown > 0}
    <p class="legend">
      Smallest first. Size is the download on Hugging Face, and also our rough guide to energy use. Bars use a log
      scale, so each fifth of the bar is ten times larger.
    </p>
  {/if}
</section>

<style>
  section {
    scroll-margin-top: 1.5rem;
  }

  h2 {
    margin: 0;
    font-size: clamp(1.6rem, 4vw, 2.1rem);
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.2;
  }

  h2:focus {
    outline: none;
  }

  header p {
    max-width: 68ch;
    margin: 0.5rem 0 0;
    color: var(--muted);
  }

  header strong {
    color: var(--ink);
  }

  nav {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    margin: 1.5rem 0 0;
    padding: 0.25rem;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--surface);
  }

  nav a {
    padding: 0.45rem 0.9rem;
    border-radius: 7px;
    color: var(--ink);
    font-size: 0.95rem;
    text-decoration: none;
  }

  nav a span {
    margin-left: 0.2rem;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }

  nav a:hover {
    background: var(--accent-soft);
  }

  nav a[aria-current] {
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }

  nav a[aria-current] span {
    color: inherit;
  }

  .tier,
  details {
    margin-top: 2rem;
  }

  h3 {
    margin: 0 0 0.6rem;
    font-size: 1.05rem;
    font-weight: 700;
  }

  h3 span {
    margin-left: 0.5rem;
    color: var(--muted);
    font-size: 0.925rem;
    font-weight: 400;
  }

  ol {
    margin: 0;
    padding: 0 1.5rem;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--surface);
    list-style: none;
  }

  ol :global(li:first-child) {
    border-top: 0;
  }

  summary {
    margin-bottom: 0.6rem;
    font-weight: 600;
    cursor: pointer;
  }

  .empty {
    margin: 1.5rem 0 0;
    padding: 1.5rem;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--surface);
  }

  .legend {
    max-width: 68ch;
    margin: 1.5rem 0 0;
    color: var(--muted);
    font-size: 0.875rem;
  }

  @media (max-width: 640px) {
    ol {
      padding: 0 1rem;
    }

    h3 span {
      display: block;
      margin-left: 0;
    }
  }
</style>
