<script>
  import { tick } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  import TaskPicker from '../components/TaskPicker.svelte';
  import TaskDescriber from '../components/TaskDescriber.svelte';
  import Results from '../components/Results.svelte';
  import { ModelSelector } from '../lib/recommendation/ModelSelector.js';
  import { formatDate } from '../lib/format.js';
  import modelsData from '../lib/data/models.json';
  import tasksData from '../lib/data/tasks.json';

  const selector = new ModelSelector(modelsData);
  const available = selector.getAvailableCategories();

  const DEPLOY_FILTERS = [
    { value: null, label: 'Any device' },
    { value: 'browser', label: 'Browser' },
    { value: 'edge', label: 'Phone, laptop or edge' }
  ];

  // The URL is the only state: tasks and filters are links, so every view can be shared
  function hrefFor(category, subcategory, deploy) {
    const params = new URLSearchParams({ category, task: subcategory });
    if (deploy) params.set('deploy', deploy);
    return `?${params}`;
  }

  let deploy = $state(null);
  let selectedKey = $state(null);

  const groups = $derived(
    Object.entries(tasksData.taskTaxonomy)
      .map(([category, { label, subcategories }]) => ({
        key: category,
        label,
        tasks: Object.entries(subcategories)
          .filter(([subcategory]) => available[category]?.[subcategory])
          .map(([subcategory, task]) => ({
            ...task,
            category,
            subcategory,
            key: `${category}/${subcategory}`,
            href: hrefFor(category, subcategory, deploy)
          }))
      }))
      .filter((group) => group.tasks.length)
  );
  const tasks = $derived(groups.flatMap((group) => group.tasks));
  const selectedTask = $derived(tasks.find((task) => task.key === selectedKey));

  const groupedFor = (task, target) =>
    selector.getTaskModelsGroupedByTier(task.category, task.subcategory, 0, target);

  const filters = $derived(
    selectedTask
      ? DEPLOY_FILTERS.map((filter) => ({
          ...filter,
          href: hrefFor(selectedTask.category, selectedTask.subcategory, filter.value),
          count: groupedFor(selectedTask, filter.value).totalShown
        }))
      : []
  );

  const findTask = (category, subcategory) => tasks.find((task) => task.key === `${category}/${subcategory}`);

  // Runs on load (shared links) and on every task or filter link, including back and forward
  afterNavigate(async () => {
    const params = new URLSearchParams(window.location.search);
    const target = params.get('deploy');
    // deploy=cloud in older links means the same as no filter
    deploy = DEPLOY_FILTERS.some((filter) => filter.value === target) ? target : null;

    const previousKey = selectedKey;
    const key = `${params.get('category')}/${params.get('task')}`;
    selectedKey = tasks.some((task) => task.key === key) ? key : null;

    if (selectedKey && selectedKey !== previousKey) {
      await tick();
      const title = document.getElementById('results-title');
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      title?.focus({ preventScroll: true });
      title?.closest('section')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  });
</script>

<svelte:head>
  <title>{selectedTask ? `${selectedTask.label} models` : 'Find AI that runs on your device'} | AI Model Advisor</title>
  <meta name="description" content="Find AI models you can run in the browser, on a phone or at the edge. No server required." />
</svelte:head>

<div class="page">
  <header class="site">
    <a class="brand" href="?" data-sveltekit-reset="false">AI Model Advisor</a>
    <a href="https://github.com/IsmaelMartinez/ai-model-advisor">GitHub</a>
  </header>

  <main>
    <div class="intro">
      <h1>Find an AI model that runs on your device</h1>
      <p>
        Pick a task to see {modelsData.models.length} open models sorted by size, smallest first. A small model can run
        in a browser or on a phone, so your data stays with you and no server is needed.
      </p>
      <TaskDescriber {findTask} />
    </div>

    <TaskPicker {groups} selected={selectedKey} />

    {#if selectedTask}
      <div class="results">
        <Results task={selectedTask} grouped={groupedFor(selectedTask, deploy)} {deploy} {filters} />
      </div>
    {/if}
  </main>

  <footer>
    <p>
      Model data from the Hugging Face Hub, updated {formatDate(modelsData.lastUpdated)}. Reuse it:
      <a href="models.json" data-sveltekit-reload>models.json</a> and its
      <a href="models.schema.json" data-sveltekit-reload>schema</a>.
    </p>
  </footer>
</div>

<style>
  .page {
    max-width: 1080px;
    margin: 0 auto;
    padding: 0 1.5rem;
  }

  .site {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    padding: 1.25rem 0;
  }

  .brand {
    color: var(--ink);
    font-weight: 800;
    text-decoration: none;
  }

  .intro {
    padding: clamp(2rem, 6vw, 4rem) 0 2rem;
  }

  h1 {
    max-width: 16ch;
    margin: 0;
    font-size: clamp(2.3rem, 6.5vw, 4rem);
    font-weight: 800;
    letter-spacing: -0.035em;
    line-height: 1.05;
    text-wrap: balance;
  }

  .intro > p {
    max-width: 60ch;
    margin: 1.25rem 0 1rem;
    color: var(--muted);
    font-size: 1.1rem;
  }

  .results {
    margin-top: 3rem;
  }

  footer {
    margin-top: 4rem;
    padding: 1.5rem 0 2.5rem;
    border-top: 1px solid var(--line);
    color: var(--muted);
    font-size: 0.875rem;
  }

  footer p {
    margin: 0;
  }

  @media (max-width: 640px) {
    .page {
      padding: 0 1rem;
    }
  }
</style>
