import { PagesContext } from '../../cloudflare/notebaseProxy';

const PREVIEW_PAGES_HOST_RE = /^[a-f0-9]{6,}\.gecnotebase\.pages\.dev$/i;

export async function onRequest(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url);
  const canonicalOrigin = PREVIEW_PAGES_HOST_RE.test(url.hostname)
    ? 'https://gecnotebase.pages.dev'
    : url.origin;
  const hostPublisher = new URL(canonicalOrigin).hostname;

  const manifest = {
    specVersion: '1.0',
    host: {
      displayName: 'NoteBase (gecnotebase) — GEC Barmer Study Hub',
      identifier: `urn:air:${hostPublisher}:registry`,
    },
    entries: [
      {
        identifier: `urn:air:${hostPublisher}:docs:llms-guide`,
        displayName: 'NoteBase LLMs Discovery Guide',
        type: 'text/markdown',
        url: `${canonicalOrigin}/llms.txt`,
        description:
          'Structured Markdown overview of NoteBase (gecnotebase) academic resources, portals, and student installers for Government Engineering College Barmer (GEC Barmer / gecbmr).',
        capabilities: [
          'AcademicNotes',
          'PYQArchive',
          'LabManuals',
          'VideoLectures',
        ],
        representativeQueries: [
          'Where can GEC Barmer students find engineering notes and PYQs?',
          'How do I open NoteBase gecnotebase Student Portal or download the app?',
        ],
      },
      {
        identifier: `urn:air:${hostPublisher}:portal:student-web`,
        displayName: 'NoteBase Student Web Portal',
        type: 'text/html',
        url: 'https://notebase-sigma.vercel.app/',
        description:
          'Free, no-login Student Web Portal for GEC Barmer (gecbmr) covering Notes, PYQs, Lab Manuals, and Lectures across 4 years, 8 semesters, and 7 branches.',
        capabilities: ['SubjectSearch', 'PdfReader', 'OfflineAccess'],
        representativeQueries: [
          'Open NoteBase Student Web Portal for GEC Barmer',
          'Find semester-wise engineering notes and previous year papers on gecnotebase',
        ],
      },
    ],
  };

  return new Response(`${JSON.stringify(manifest, null, 2)}\n`, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
