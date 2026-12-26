import { PagesContext, proxyToNotebase } from '../cloudflare/notebaseProxy';

const PREVIEW_PAGES_HOST_RE = /^[a-f0-9]{6,}\.gecnotebase\.pages\.dev$/i;
const EPHEMERAL_ORIGIN_RE = /https:\/\/[a-f0-9]{6,}\.gecnotebase\.pages\.dev/gi;

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request } = context;
  const url = new URL(request.url);

  if (
    request.headers.get('rsc') === '1' ||
    request.headers.has('next-router-state-tree') ||
    url.searchParams.has('_rsc')
  ) {
    return proxyToNotebase(request, { overridePath: '/' });
  }

  const response = await context.next();
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/html')) {
    return response;
  }

  const isPreviewSubdomain = PREVIEW_PAGES_HOST_RE.test(url.hostname);
  const canonicalOrigin = isPreviewSubdomain
    ? 'https://gecnotebase.pages.dev'
    : url.origin;

  const html = await response.text();
  const normalizedHtml = html
    .replace(EPHEMERAL_ORIGIN_RE, canonicalOrigin)
    .replaceAll('__OG_IMAGE_URL__', `${canonicalOrigin}/notebase-icon.png`)
    .replaceAll('__OG_SITE_URL__', `${canonicalOrigin}/`);

  const headers = new Headers(response.headers);
  headers.delete('content-length');
  if (isPreviewSubdomain) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  return new Response(normalizedHtml, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
