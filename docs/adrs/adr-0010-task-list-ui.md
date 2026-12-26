# ADR-0010: One-page task list, URL as state, xlarge closed by default

## Status
Accepted

## Date
2026-12-26

## Context
Seeing any model took two dropdowns, a third for deployment and a submit button, although there are only 15 tasks with models. Results were cards that repeated size in three ways (tier, impact and MB) and gave server-class models the same weight as ones that run on a phone. Issue #222 also left open what to do with the xlarge tier (over 20 GB).

## Decision
- Show every task at once, as links grouped by category. The URL (`category`, `task`, `deploy`) is the only state, so each view can be shared and the back button works.
- "Describe your task instead" suggests tasks as links and never picks one itself.
- List models by size tier with one size bar on a log scale, and one phrase for the lightest hardware each is tagged for.
- Keep xlarge models in the data and in the page, inside a closed section that says they need a server.
- Remove the Cloud filter: every model matched it. Old `deploy=cloud` links behave as no filter.
- Publish `models.json` and its schema as static files.

## Consequences
- Supersedes the badge described in ADR-0009: browser models that nobody has run say "not yet tested by us".
- The task list has to be rethought if the taxonomy grows well beyond 15 tasks.
