import { PagesContext, proxyToNotebase } from '../cloudflare/notebaseProxy';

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

  return context.next();
}
