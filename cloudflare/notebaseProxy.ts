export interface PagesContext {
  request: Request;
  next: () => Promise<Response>;
}

const UPSTREAM_ORIGIN = 'https://notebase-sigma.vercel.app';
const ALLOWED_PROXY_METHODS = new Set(['GET', 'HEAD', 'POST']);
const MAX_POST_BYTES = 1024 * 1024;
const MAX_RESPONSE_BYTES = 15 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 15000;
const MAX_REDIRECT_HOPS = 3;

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
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function relaxFrameCsp(csp: string): string {
  return csp
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !part.toLowerCase().startsWith('frame-ancestors'))
    .join('; ');
}

async function readLimitedBytes(
  stream: ReadableStream<Uint8Array> | null,
  maxBytes: number,
  declaredLen = 0,
): Promise<Uint8Array<ArrayBuffer>> {
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    throw new Error('Payload exceeds size limit');
  }
  if (!stream) {
    return new Uint8Array(0);
  }
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Stream exceeded size limit');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function fetchSameOriginUpstream(
  initialUrl: URL,
  method: string,
  headers: Headers,
  body?: Uint8Array<ArrayBuffer>,
): Promise<Response> {
  let currentUrl = initialUrl;
  let currentMethod = method;
  let currentBody = body;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
    const response = await fetch(currentUrl.toString(), {
      method: currentMethod,
      headers,
      body: currentBody && currentBody.byteLength > 0 ? currentBody : undefined,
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

export async function proxyToNotebase(
  request: Request,
  options: { overridePath?: string; injectRootHistoryFix?: boolean } = {},
): Promise<Response> {
  const method = request.method.toUpperCase();
  if (!ALLOWED_PROXY_METHODS.has(method)) {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const incomingUrl = new URL(request.url);
  const basePath = options.overridePath ?? incomingUrl.pathname;
  const combinedPath = incomingUrl.search
    ? `${basePath}${basePath.includes('?') ? '&' : '?'}${incomingUrl.search.slice(1)}`
    : basePath;

  const targetPath = sanitizeUpstreamPath(combinedPath);
  if (!targetPath) {
    return new Response('Invalid path', { status: 400 });
  }

  const targetUrl = new URL(targetPath, UPSTREAM_ORIGIN);
  if (
    targetUrl.origin !== UPSTREAM_ORIGIN ||
    !isAllowedUpstreamPathname(targetUrl.pathname)
  ) {
    return new Response('Invalid target', { status: 400 });
  }

  const rawUa = request.headers.get('user-agent');
  const safeUa = rawUa ? sanitizeHeaderValue(rawUa, 512) : null;

  const upstreamHeaders = new Headers();
  upstreamHeaders.set('accept-encoding', 'identity');
  upstreamHeaders.set(
    'user-agent',
    safeUa ??
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
  );

  for (const name of FORWARDED_REQ_HEADERS) {
    const val = request.headers.get(name);
    if (val) {
      const safeVal = sanitizeHeaderValue(val);
      if (safeVal) {
        upstreamHeaders.set(name, safeVal);
      }
    }
  }

  try {
    let body: Uint8Array<ArrayBuffer> | undefined;
    if (method === 'POST') {
      const declaredReqLen = Number(request.headers.get('content-length') || '0');
      try {
        body = await readLimitedBytes(request.body, MAX_POST_BYTES, declaredReqLen);
      } catch {
        return new Response('Payload Too Large', { status: 413 });
      }
    }

    const upstream = await fetchSameOriginUpstream(
      targetUrl,
      method,
      upstreamHeaders,
      body,
    );

    const respHeaders = new Headers();
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (
        lower === 'x-frame-options' ||
        lower === 'content-encoding' ||
        lower === 'content-length' ||
        lower === 'transfer-encoding' ||
        lower === 'connection' ||
        lower === 'set-cookie' ||
        lower === 'cache-control'
      ) {
        return;
      }
      if (lower === 'content-security-policy') {
        const relaxed = relaxFrameCsp(value);
        if (relaxed) {
          respHeaders.set('content-security-policy', relaxed);
        }
        return;
      }
      respHeaders.set(key, value);
    });

    if (targetUrl.pathname.startsWith('/_next/static/')) {
      respHeaders.set('cache-control', 'public, max-age=31536000, immutable');
    } else if (
      targetUrl.pathname === '/logo.png' ||
      targetUrl.pathname === '/icon.png' ||
      targetUrl.pathname === '/manifest.json'
    ) {
      respHeaders.set('cache-control', 'public, max-age=86400, stale-while-revalidate=86400');
    } else {
      const upstreamCc = upstream.headers.get('cache-control');
      if (upstreamCc) {
        respHeaders.set('cache-control', upstreamCc);
      }
    }

    if (method === 'HEAD') {
      return new Response(null, { status: upstream.status, headers: respHeaders });
    }

    const declaredRespLen = Number(upstream.headers.get('content-length') || '0');
    const payload = await readLimitedBytes(
      upstream.body,
      MAX_RESPONSE_BYTES,
      declaredRespLen,
    );

    const contentType = upstream.headers.get('content-type') || '';
    if (options.injectRootHistoryFix && contentType.includes('text/html')) {
      let html = new TextDecoder().decode(payload);
      const rootFixScript =
        "<script>try{if(window.location.pathname==='/live-notebase'){window.history.replaceState(null,'','/');}}catch(e){}</script>";
      html = html.replace(/<head(\s[^>]*)?>/i, (match) => `${match}${rootFixScript}`);
      return new Response(html, { status: upstream.status, headers: respHeaders });
    }

    return new Response(payload, { status: upstream.status, headers: respHeaders });
  } catch (err) {
    console.error('NoteBase Cloudflare proxy error:', err);
    return new Response('Unable to reach NoteBase live portal.', { status: 502 });
  }
}
