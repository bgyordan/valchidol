import type { APIRoute } from 'astro';
import { useEnv } from '../../lib/runtime';

// /files/... — снимките и документите от R2 (връзката FILES), направо и с кеш в браузъра за 1 ден.
export const prerender = false;

const TYPES: Record<string, string> = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
  doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export const GET: APIRoute = async ({ request }) => {
  const bucket = useEnv().FILES as R2Bucket | undefined;
  if (!bucket) return new Response('Няма хранилище', { status: 503 });
  const url = new URL(request.url);
  let k: string;
  try {
    k = url.pathname.slice('/files/'.length).split('/').map(decodeURIComponent).join('/');
  } catch {
    return new Response('Не е намерено', { status: 404 });
  }
  const obj = await bucket.get(k, { onlyIf: request.headers, range: request.headers });
  if (!obj) return new Response('Не е намерено', { status: 404 });

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  // по-стари файлове понякога са записани без вид → оправяме го по разширението, за да се отварят направо
  const ext = (k.match(/\.([a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();
  const ct = headers.get('content-type') ?? '';
  if (TYPES[ext] && (!ct || ct === 'application/octet-stream' || ct === 'binary/octet-stream')) headers.set('content-type', TYPES[ext]);
  if (/^(pdf|jpe?g|png|gif|webp)$/.test(ext)) headers.set('content-disposition', 'inline');
  headers.set('etag', obj.httpEtag);
  headers.set('cache-control', 'public, max-age=86400');
  if (!('body' in obj)) return new Response(null, { status: 304, headers }); // не е променен
  return new Response(obj.body, { status: request.headers.has('range') && obj.range ? 206 : 200, headers });
};
export const HEAD = GET;
