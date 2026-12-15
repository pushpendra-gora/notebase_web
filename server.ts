import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { scanApkDirectory } from './scripts/apkManifest';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPSTREAM_ORIGIN = 'https://notebase-sigma.vercel.app';
const PORT = Number(process.env.PORT) || 3000;

const ALLOWED_PROXY_METHODS = new Set(['GET', 'HEAD', 'POST']);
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
const MAX_POST_BYTES = 1024 * 1024;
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

async function proxyToNotebase(
  req: Request,
  res: Response,
  overridePath?: string,
  injectRootHistoryFix = false
) {
  if (!ALLOWED_PROXY_METHODS.has(req.method)) {
    res.status(405).send('Method Not Allowed');
    return;
  }

  const targetPath = sanitizeUpstreamPath(overridePath ?? req.originalUrl);
  if (!targetPath) {
    res.status(400).send('Invalid path');
    return;
  }

  const targetUrl = new URL(targetPath, UPSTREAM_ORIGIN);
  if (
    targetUrl.origin !== UPSTREAM_ORIGIN ||
    !isAllowedUpstreamPathname(targetUrl.pathname)
  ) {
    res.status(400).send('Invalid target');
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
    if (req.method === 'POST') {
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      for await (const chunk of req) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buf.length;
        if (totalBytes > MAX_POST_BYTES) {
          res.status(413).send('Payload Too Large');
          return;
        }
        chunks.push(buf);
      }
      body = Buffer.concat(chunks);
    }

    const upstream = await fetchSameOriginUpstream(
      targetUrl,
      req.method,
      headers,
      body && body.length > 0 ? new Uint8Array(body) : undefined
    );

    res.status(upstream.status);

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
      res.setHeader(key, value);
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const payload = await readLimitedResponseBuffer(upstream, MAX_RESPONSE_BYTES);
    const contentType = upstream.headers.get('content-type') || '';
    if (injectRootHistoryFix && contentType.includes('text/html')) {
      let html = payload.toString('utf8');
      const rootFixScript =
        "<script>try{if(window.location.pathname==='/live-notebase'){window.history.replaceState(null,'','/');}}catch(e){}</script>";
      html = html.replace(/<head(\s[^>]*)?>/i, (match) => `${match}${rootFixScript}`);
      res.send(html);
      return;
    }

    res.send(payload);
  } catch (err) {
    console.error('NoteBase proxy error:', err);
    res.status(502).send('Unable to reach NoteBase live portal.');
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Baseline iframe-safe browser security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  const publicApkDir = path.resolve(__dirname, 'public/apk');
  const distApkDir = path.resolve(__dirname, 'dist/apk');
  const publicExeDir = path.resolve(__dirname, 'public/exe');
  const distExeDir = path.resolve(__dirname, 'dist/exe');

  const resolveActiveApkDir = () =>
    process.env.NODE_ENV === 'production' && fs.existsSync(distApkDir)
      ? distApkDir
      : publicApkDir;

  const resolveActiveExeDir = () =>
    process.env.NODE_ENV === 'production' && fs.existsSync(distExeDir)
      ? distExeDir
      : publicExeDir;

  // Always return fresh latest-APK metadata (never cached) from active APK directory
  app.get('/apk/latest.json', (_req, res) => {
    const manifest = scanApkDirectory(resolveActiveApkDir());
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.json(manifest);
  });

  const createInstallerMiddleware =
    (
      ext: '.apk' | '.exe',
      contentType: string,
      notFoundLabel: string,
      resolveBaseDir: () => string,
    ) =>
    (req: Request, res: Response, next: () => void) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');

      const relativeReqPath = req.path.replace(/^\/+/, '');
      if (!relativeReqPath || !relativeReqPath.toLowerCase().endsWith(ext)) {
        res.status(404).send(`${notFoundLabel} file not found`);
        return;
      }

      let decodedRelPath = relativeReqPath;
      try {
        decodedRelPath = decodeURIComponent(relativeReqPath);
      } catch {
        res.status(400).send('Invalid path');
        return;
      }

      const baseDir = resolveBaseDir();
      const resolvedFile = path.resolve(baseDir, decodedRelPath);
      if (!resolvedFile.startsWith(baseDir + path.sep)) {
        res.status(404).send(`${notFoundLabel} file not found`);
        return;
      }

      try {
        if (!fs.statSync(resolvedFile).isFile()) {
          res.status(404).send(`${notFoundLabel} file not found`);
          return;
        }
      } catch {
        res.status(404).send(`${notFoundLabel} file not found`);
        return;
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', 'attachment');
      next();
    };

  // Serve only real .apk and .exe files with no-cache, strict confinement, and attachment headers
  app.use(
    '/apk',
    createInstallerMiddleware(
      '.apk',
      'application/vnd.android.package-archive',
      'APK',
      resolveActiveApkDir,
    ),
  );
  app.use(
    '/exe',
    createInstallerMiddleware(
      '.exe',
      'application/octet-stream',
      'EXE',
      resolveActiveExeDir,
    ),
  );

  // Entry route for the live NoteBase mobile embed
  app.get('/live-notebase', (req, res) => {
    const queryIndex = req.originalUrl.indexOf('?');
    const query = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
    void proxyToNotebase(req, res, `/${query}`, true);
  });

  // Next.js App Router RSC navigations back to root '/' inside the iframe
  app.use((req, res, next) => {
    if (
      req.path === '/' &&
      (req.headers['rsc'] === '1' ||
        req.headers['next-router-state-tree'] !== undefined ||
        typeof req.query._rsc === 'string')
    ) {
      void proxyToNotebase(req, res);
      return;
    }
    next();
  });

  // Proxy live NoteBase Next.js assets, pages, and API routes
  const exactProxyPaths = ['/logo.png', '/icon.png', '/manifest.json'];
  for (const exactPath of exactProxyPaths) {
    app.all(exactPath, (req, res) => {
      void proxyToNotebase(req, res);
    });
  }

  app.use(['/_next', '/results', '/preview', '/api'], (req, res) => {
    void proxyToNotebase(req, res);
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/apk/') || req.path.startsWith('/exe/')) {
        res.status(404).send('Installer file not found');
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NoteBase server running on http://localhost:${PORT}`);
  });
}

void startServer();
