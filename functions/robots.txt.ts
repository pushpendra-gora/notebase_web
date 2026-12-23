import { PagesContext } from '../cloudflare/notebaseProxy';

export async function onRequest(context: PagesContext): Promise<Response> {
  const origin = new URL(context.request.url).origin;

  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /live-notebase',
    'Disallow: /api/',
    'Disallow: /_next/',
    'Disallow: /preview/',
    'Disallow: /results/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
