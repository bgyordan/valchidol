import type { APIRoute } from 'astro';
import { useEnv } from '../../lib/runtime';
import { POST as handle } from '../../server/abonament';

export const prerender = false;
export const POST: APIRoute = ({ request }) => { useEnv(); return handle(request); };
