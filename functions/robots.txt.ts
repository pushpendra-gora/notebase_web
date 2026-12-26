import { PagesContext } from '../cloudflare/notebaseProxy';

const PREVIEW_PAGES_HOST_RE = /^[a-f0-9]{6,}\.gecnotebase\.pages\.dev$/i;

export async function onRequest(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url);
  const isPreviewSubdomain = PREVIEW_PAGES_HOST_RE.test(url.hostname);
  const canonicalOrigin = isPreviewSubdomain
    ? 'https://gecnotebase.pages.dev'
    : url.origin;

  const body = isPreviewSubdomain
    ? ['User-agent: *', 'Disallow: /', '', `Sitemap: ${canonicalOrigin}/sitemap.xml`, ''].join(
        '\n',
      )
    : [
        'User-agent: *',
        'Allow: /',
        'Allow: /apk/latest.json',
        'Disallow: /live-notebase',
        'Disallow: /api/',
        'Disallow: /_next/',
        'Disallow: /preview/',
        'Disallow: /results/',
        'Disallow: /*.apk$',
        'Disallow: /*.exe$',
        '',
        `Sitemap: ${canonicalOrigin}/sitemap.xml`,
        '',
      ].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
