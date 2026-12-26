<script>
  /**
   * Every task as a link, grouped by category.
   * @type {{ groups: Array, selected: string | null }}
   */
  let { groups, selected } = $props();
</script>

<nav aria-label="Tasks">
  {#each groups as group (group.key)}
    <section>
      <h2 id="group-{group.key}">{group.label}</h2>
      <ul aria-labelledby="group-{group.key}">
        {#each group.tasks as task (task.key)}
          <li>
            <a
              href={task.href}
              title={task.description}
              aria-current={task.key === selected ? 'true' : undefined}
              data-sveltekit-reset="false"
            >
              {task.label}
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</nav>

<style>
  nav {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 14px;
    padding: 0.5rem 1.5rem;
  }

  section {
    display: grid;
    grid-template-columns: 11rem 1fr;
    gap: 0.75rem 1.5rem;
    padding: 1rem 0;
  }

  section + section {
    border-top: 1px solid var(--line);
  }

  h2 {
    margin: 0;
    padding-top: 0.45rem;
    font-size: 0.95rem;
    font-weight: 700;
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: block;
    padding: 0.45rem 0.9rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    color: var(--ink);
    font-size: 0.95rem;
    text-decoration: none;
  }

  a:hover {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  a[aria-current] {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }

  @media (max-width: 640px) {
    nav {
      padding: 0.25rem 1rem;
    }

    section {
      grid-template-columns: 1fr;
    }

    h2 {
      padding-top: 0;
    }

    a {
      padding: 0.6rem 0.9rem;
    }
  }
</style>
