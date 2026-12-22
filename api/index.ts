import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleApiRequest } from '../server/supabaseStore.ts';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse extends ServerResponse {
  status?: (code: number) => VercelResponse;
  json?: (data: unknown) => void;
}

function sendJson(res: VercelResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown> | null> {
  if (req.method === 'GET' || req.method === 'HEAD') {
    return null;
  }

  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return req.body as Record<string, unknown>;
    }
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return null;
  return JSON.parse(text) as Record<string, unknown>;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const url = new URL(req.url || '/api', 'http://localhost');
  const queryParams = new URLSearchParams(url.searchParams);

  let apiPath = url.pathname;
  const rewrittenPath = queryParams.get('__path');
  if (rewrittenPath) {
    queryParams.delete('__path');
    apiPath = `/api/${rewrittenPath.replace(/^\/+/, '')}`;
  } else if (apiPath.startsWith('/api/index')) {
    apiPath = '/api';
  }

  let body: Record<string, unknown> | null = null;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }

  const authHeader =
    typeof req.headers.authorization === 'string' ? req.headers.authorization : null;

  const result = await handleApiRequest(
    (req.method || 'GET').toUpperCase(),
    apiPath,
    body,
    authHeader,
    queryParams
  );

  sendJson(res, result.status, result.data);
}
