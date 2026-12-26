<script>
  import {
    formatDate,
    formatSize,
    sizeBarPercent,
    runsOn,
    describeSpecialization,
    usefulDescription
  } from '../lib/format.js';

  let { model } = $props();

  const description = $derived(usefulDescription(model));
  const specialization = $derived(describeSpecialization(model));
  const inBrowser = $derived(model.deploymentOptions.includes('browser'));
</script>

<li>
  <div class="identity">
    <h4>
      <a href="https://huggingface.co/{model.huggingFaceId}" target="_blank" rel="noopener noreferrer">
        {model.name}<span class="sr-only"> on Hugging Face, opens in a new tab</span>
      </a>
      {#if specialization}<span class="specialization">{specialization}</span>{/if}
    </h4>
    {#if description}<p>{description}</p>{/if}
    <p class="meta">{model.huggingFaceId}, updated {formatDate(model.lastUpdated)}</p>
  </div>

  <div class="target" class:in-browser={inBrowser}>
    {runsOn(model)}
    {#if inBrowser && !model.runtime?.browser?.tested}<small>not yet tested by us</small>{/if}
  </div>

  <div class="size">
    <strong>{formatSize(model.sizeMB)}</strong>
    <div class="track" aria-hidden="true">
      <div class="bar score-{model.environmentalScore}" style="width: {sizeBarPercent(model.sizeMB)}%"></div>
    </div>
  </div>
</li>

<style>
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 11rem 13rem;
    gap: 0.5rem 1.5rem;
    align-items: center;
    padding: 1rem 0;
    border-top: 1px solid var(--line);
  }

  h4 {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.1rem 0.75rem;
    margin: 0;
    font-size: 1.05rem;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  h4 a {
    color: var(--ink);
    text-decoration-color: var(--line);
    text-underline-offset: 0.2em;
  }

  h4 a:hover {
    color: var(--accent);
    text-decoration-color: currentColor;
  }

  .specialization {
    color: var(--muted);
    font-size: 0.875rem;
    font-weight: 500;
  }

  p {
    margin: 0.15rem 0 0;
    font-size: 0.925rem;
  }

  .meta {
    color: var(--muted);
    font-size: 0.85rem;
    overflow-wrap: anywhere;
  }

  .target {
    color: var(--muted);
    font-size: 0.925rem;
  }

  .target.in-browser {
    color: var(--accent);
    font-weight: 600;
  }

  small {
    display: block;
    color: var(--muted);
    font-size: 0.8rem;
    font-weight: 400;
  }

  strong {
    font-size: 1.05rem;
    font-variant-numeric: tabular-nums;
  }

  .track {
    height: 8px;
    margin-top: 0.3rem;
    border-radius: 4px;
    background: var(--track);
    overflow: hidden;
  }

  .bar {
    height: 100%;
    border-radius: 4px;
  }

  .score-1 { background: var(--size-1); }
  .score-2 { background: var(--size-2); }
  .score-3 { background: var(--size-3); }

  @media (max-width: 760px) {
    li {
      grid-template-columns: 1fr 1fr;
    }

    .identity {
      grid-column: 1 / -1;
    }

    .target {
      order: 1;
    }
  }
</style>
