import schema from '../../lib/data/models.schema.json';

export const prerender = true;
export const GET = () => Response.json(schema);
