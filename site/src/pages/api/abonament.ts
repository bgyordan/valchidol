import type { APIRoute } from 'astro';
import { withEnv } from '../../lib/runtime';
import { POST as handle } from '../../server/abonament';

export const prerender = false;
export const POST: APIRoute = ({ request }) => withEnv({}, () => handle(request));
