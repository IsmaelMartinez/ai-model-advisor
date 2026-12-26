import models from '../../lib/data/models.json';

// Published next to the site so other projects can reuse the data (docs/model-data.md)
export const prerender = true;
export const GET = () => Response.json(models);
