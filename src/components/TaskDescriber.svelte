<script>
  import { BrowserTaskClassifier } from '../lib/classification/BrowserTaskClassifier.js';

  /**
   * Free-text way into the task list: suggests tasks, never picks one itself.
   * @type {{ findTask: (category: string, subcategory: string) => ({ key: string, label: string, href: string } | undefined) }}
   */
  let { findTask } = $props();

  let open = $state(false);
  let text = $state('');
  /** Predicted tasks, best first */
  let predictions = $state([]);
  let searched = $state(false);
  // Looked up on render, so the links follow the current device filter
  const suggestions = $derived(
    predictions.map((p) => findTask(p.category, p.subcategory)).filter(Boolean).slice(0, 3)
  );
  /** @type {'idle' | 'loading' | 'ready' | 'failed'} */
  let modelStatus = $state('idle');
  let progress = $state(0);

  const keywordClassifier = new BrowserTaskClassifier();
  let embeddingClassifier;
  let timer;
  let latestRequest = 0;

  function toggle() {
    open = !open;
    if (open && modelStatus === 'idle') loadModel();
  }

  // transformers.js and the embedding model (~50 MB on first use) are only fetched
  // when the visitor opens this panel; keywords answer until they are ready.
  async function loadModel() {
    modelStatus = 'loading';
    try {
      const { EmbeddingTaskClassifier } = await import('../lib/classification/EmbeddingTaskClassifier.js');
      const classifier = new EmbeddingTaskClassifier({
        onProgress: (event) => {
          if (event.status === 'downloading') progress = event.progress;
        }
      });
      const { success } = await classifier.initialize();
      if (success) embeddingClassifier = classifier;
      modelStatus = success ? 'ready' : 'failed';
      if (success) suggest();
    } catch (error) {
      console.warn('Could not load the embedding classifier, using keywords:', error);
      modelStatus = 'failed';
    }
  }

  function scheduleSuggest() {
    // Any answer still on its way is for the old text
    latestRequest++;
    clearTimeout(timer);
    timer = setTimeout(suggest, 300);
  }

  async function suggest() {
    const request = ++latestRequest;
    const description = text.trim();
    if (description.length < 4) {
      predictions = [];
      searched = false;
      return;
    }

    let result;
    try {
      result = await (embeddingClassifier ?? keywordClassifier).classify(description);
    } catch (error) {
      console.warn('Embedding classification failed, using keywords:', error);
      embeddingClassifier = undefined;
      modelStatus = 'failed';
      result = await keywordClassifier.classify(description);
    }
    // A slower answer to an older text must not replace a newer one
    if (request !== latestRequest) return;

    predictions = result.subcategoryPredictions;
    searched = true;
  }
</script>

<div class="describer">
  <button type="button" onclick={toggle} aria-expanded={open} aria-controls="describe-panel">
    {open ? 'Hide description' : 'Describe your task instead'}
  </button>

  <div id="describe-panel" class="panel" hidden={!open}>
    <label for="task-description">What do you want the model to do?</label>
    <textarea
      id="task-description"
      rows="2"
      maxlength="500"
      placeholder="Transcribe recordings of team meetings"
      bind:value={text}
      oninput={scheduleSuggest}
    ></textarea>

    <div class="suggestions" aria-live="polite">
      {#if suggestions.length}
        <span>Closest {suggestions.length === 1 ? 'task' : 'tasks'}:</span>
        {#each suggestions as task (task.key)}
          <a href={task.href} data-sveltekit-reset="false">{task.label}</a>
        {/each}
      {:else if searched}
        <span>No close match. Try naming the input, such as photos, text or audio, or pick a task below.</span>
      {/if}
    </div>

    <p class="note">
      {#if modelStatus === 'loading'}
        Matching on keywords while a small language model downloads (about 50 MB, first time only){progress > 0 ? `: ${progress}%` : ''}.
      {:else if modelStatus === 'failed'}
        The language model is not available, so suggestions use keywords only.
      {:else if modelStatus === 'ready'}
        Matched by a language model running in this tab. Your text is not sent anywhere.
      {/if}
    </p>
  </div>
</div>

<style>
  button {
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;
  }

  .panel {
    margin-top: 1rem;
    padding: 1.25rem 1.5rem;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--surface);
  }

  label {
    display: block;
    margin-bottom: 0.5rem;
    font-weight: 600;
  }

  textarea {
    display: block;
    width: 100%;
    padding: 0.7rem 0.9rem;
    border: 1px solid var(--muted);
    border-radius: 8px;
    background: var(--bg);
    resize: vertical;
  }

  textarea::placeholder {
    color: var(--muted);
    opacity: 1;
  }

  .suggestions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem 1rem;
    margin-top: 0.75rem;
  }

  .suggestions a {
    font-weight: 600;
  }

  .note {
    min-height: 1.5em;
    margin: 0.5rem 0 0;
    color: var(--muted);
    font-size: 0.875rem;
  }
</style>
