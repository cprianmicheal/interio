import { handleApiRequest } from '../../server/supabaseStore.ts';

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  let apiPath = url.pathname;
  if (apiPath.startsWith('/.netlify/functions/api')) {
    apiPath = '/api' + apiPath.slice('/.netlify/functions/api'.length);
  }

  let body: Record<string, unknown> | null = null;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    try {
      const text = await req.text();
      if (text) {
        body = JSON.parse(text) as Record<string, unknown>;
      }
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON request body.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  const result = await handleApiRequest(
    req.method.toUpperCase(),
    apiPath,
    body,
    req.headers.get('authorization'),
    url.searchParams
  );

  return new Response(JSON.stringify(result.data), {
    status: result.status,
    headers: { 'Content-Type': 'application/json' },
  });
}
