import type { IncomingMessage, ServerResponse } from 'node:http';

const UPSTREAM_ORIGIN = 'https://notebase-sigma.vercel.app';
const ALLOWED_PROXY_METHODS = new Set(['GET', 'HEAD', 'POST']);
const MAX_POST_BYTES = 1024 * 1024;

const FORWARDED_REQ_HEADERS = [
  'accept',
  'accept-language',
  'content-type',
  'rsc',
  'next-router-state-tree',
  'next-router-prefetch',
  'next-router-segment-prefetch',
  'next-url',
];

const UPSTREAM_TIMEOUT_MS = 15000;
const MAX_REDIRECT_HOPS = 3;
const MAX_RESPONSE_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXACT_PATHS = new Set(['/', '/logo.png', '/icon.png', '/manifest.json']);
const ALLOWED_PATH_PREFIXES = ['/_next', '/results', '/preview', '/api'];

function sanitizeHeaderValue(value: string, maxLen = 2048): string | null {
  if (!value || value.length > maxLen || /[\r\n\u0000]/.test(value)) {
    return null;
  }
  return value;
}

function sanitizeUpstreamPath(rawPath: string): string | null {
  if (!rawPath || rawPath.length > 4096 || /[\u0000-\u001f\u007f]/.test(rawPath)) {
    return null;
  }
  if (!rawPath.startsWith('/') || rawPath.startsWith('//')) {
    return null;
  }

  let current = rawPath;
  for (let round = 0; round < 2; round += 1) {
    if (
      current.includes('..') ||
      current.includes('\\') ||
      /[\u0000-\u001f\u007f]/.test(current)
    ) {
      return null;
    }
    try {
      const next = decodeURIComponent(current);
      if (next === current) break;
      current = next;
    } catch {
      return null;
    }
  }
  if (
    current.includes('..') ||
    current.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(current)
  ) {
    return null;
  }
  return rawPath;
}

function isAllowedUpstreamPathname(pathname: string): boolean {
  if (ALLOWED_EXACT_PATHS.has(pathname)) {
    return true;
  }
  return ALLOWED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function relaxFrameCsp(csp: string): string {
  return csp
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !part.toLowerCase().startsWith('frame-ancestors'))
    .join('; ');
}

async function readLimitedResponseBuffer(
  upstream: globalThis.Response,
  maxBytes: number
): Promise<Buffer> {
  const declaredLen = Number(upstream.headers.get('content-length') || '0');
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    throw new Error('Upstream response too large');
  }
  if (!upstream.body) {
    return Buffer.alloc(0);
  }
  const reader = upstream.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Upstream response exceeded size limit');
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}

async function fetchSameOriginUpstream(
  initialUrl: URL,
  method: string,
  headers: Record<string, string>,
  body?: Uint8Array<ArrayBuffer>
): Promise<globalThis.Response> {
  let currentUrl = initialUrl;
  let currentMethod = method;
  let currentBody = body;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
    const response = await fetch(currentUrl.toString(), {
      method: currentMethod,
      headers,
      body: currentBody && currentBody.length > 0 ? currentBody : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        return response;
      }
      const nextUrl = new URL(location, currentUrl);
      if (
        nextUrl.origin !== UPSTREAM_ORIGIN ||
        !isAllowedUpstreamPathname(nextUrl.pathname)
      ) {
        throw new Error('Blocked off-origin or disallowed upstream redirect');
      }
      currentUrl = nextUrl;
      if (
        response.status === 303 ||
        (currentMethod === 'POST' && (response.status === 301 || response.status === 302))
      ) {
        currentMethod = 'GET';
        currentBody = undefined;
      }
      continue;
    }

    return response;
  }

  throw new Error('Too many upstream redirects');
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const method = (req.method || 'GET').toUpperCase();
  if (!ALLOWED_PROXY_METHODS.has(method)) {
    res.statusCode = 405;
    res.end('Method Not Allowed');
    return;
  }

  const parsedReqUrl = new URL(req.url || '/', 'http://localhost');
  const isEntry = parsedReqUrl.searchParams.get('__nb_entry') === '1';
  const rawOverride = parsedReqUrl.searchParams.get('__nb_path');

  // Preserve all genuine query parameters while stripping internal rewrite params
  parsedReqUrl.searchParams.delete('__nb_entry');
  parsedReqUrl.searchParams.delete('__nb_path');
  const cleanSearch = parsedReqUrl.searchParams.toString();
  const basePath = isEntry ? '/' : rawOverride || '/';
  const combinedPath = cleanSearch
    ? `${basePath}${basePath.includes('?') ? '&' : '?'}${cleanSearch}`
    : basePath;

  const targetPath = sanitizeUpstreamPath(combinedPath);
  if (!targetPath) {
    res.statusCode = 400;
    res.end('Invalid path');
    return;
  }

  const targetUrl = new URL(targetPath, UPSTREAM_ORIGIN);
  if (
    targetUrl.origin !== UPSTREAM_ORIGIN ||
    !isAllowedUpstreamPathname(targetUrl.pathname)
  ) {
    res.statusCode = 400;
    res.end('Invalid target');
    return;
  }

  const safeUa =
    typeof req.headers['user-agent'] === 'string'
      ? sanitizeHeaderValue(req.headers['user-agent'], 512)
      : null;

  const headers: Record<string, string> = {
    'accept-encoding': 'identity',
    'user-agent':
      safeUa ??
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
  };

  for (const name of FORWARDED_REQ_HEADERS) {
    const val = req.headers[name];
    if (typeof val === 'string') {
      const safeVal = sanitizeHeaderValue(val);
      if (safeVal) {
        headers[name] = safeVal;
      }
    }
  }

  try {
    let body: Buffer | undefined;
    if (method === 'POST') {
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      for await (const chunk of req) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buf.length;
        if (totalBytes > MAX_POST_BYTES) {
          res.statusCode = 413;
          res.end('Payload Too Large');
          return;
        }
        chunks.push(buf);
      }
      body = Buffer.concat(chunks);
    }

    const upstream = await fetchSameOriginUpstream(
      targetUrl,
      method,
      headers,
      body && body.length > 0 ? new Uint8Array(body) : undefined
    );

    res.statusCode = upstream.status;

    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (
        lower === 'x-frame-options' ||
        lower === 'content-encoding' ||
        lower === 'content-length' ||
        lower === 'transfer-encoding' ||
        lower === 'connection' ||
        lower === 'set-cookie'
      ) {
        return;
      }
      if (lower === 'content-security-policy') {
        const relaxed = relaxFrameCsp(value);
        if (relaxed) {
          res.setHeader('content-security-policy', relaxed);
        }
        return;
      }
      if (lower === 'cache-control') {
        return;
      }
      res.setHeader(key, value);
    });

    if (targetUrl.pathname.startsWith('/_next/static/')) {
      res.setHeader('cache-control', 'public, max-age=31536000, immutable');
    } else if (
      targetUrl.pathname === '/logo.png' ||
      targetUrl.pathname === '/icon.png' ||
      targetUrl.pathname === '/manifest.json'
    ) {
      res.setHeader('cache-control', 'public, max-age=86400, stale-while-revalidate=86400');
    } else {
      const upstreamCc = upstream.headers.get('cache-control');
      if (upstreamCc) {
        res.setHeader('cache-control', upstreamCc);
      }
    }

    if (method === 'HEAD') {
      res.end();
      return;
    }

    const payload = await readLimitedResponseBuffer(upstream, MAX_RESPONSE_BYTES);
    const contentType = upstream.headers.get('content-type') || '';
    if (isEntry && contentType.includes('text/html')) {
      let html = payload.toString('utf8');
      const rootFixScript =
        "<script>try{if(window.location.pathname==='/live-notebase'){window.history.replaceState(null,'','/');}}catch(e){}</script>";
      html = html.replace(/<head(\s[^>]*)?>/i, (match) => `${match}${rootFixScript}`);
      res.end(html);
      return;
    }

    res.end(payload);
  } catch (err) {
    console.error('NoteBase Vercel proxy error:', err);
    res.statusCode = 502;
    res.end('Unable to reach NoteBase live portal.');
  }
}
