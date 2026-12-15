import { PagesContext, proxyToNotebase } from '../cloudflare/notebaseProxy';

export async function onRequest(context: PagesContext): Promise<Response> {
  return proxyToNotebase(context.request, {
    overridePath: '/',
    injectRootHistoryFix: true,
  });
}
