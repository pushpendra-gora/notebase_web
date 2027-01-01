import { PagesContext } from '../cloudflare/notebaseProxy';

const PREVIEW_PAGES_HOST_RE = /^[a-f0-9]{6,}\.gecnotebase\.pages\.dev$/i;

export async function onRequest(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url);
  const canonicalOrigin = PREVIEW_PAGES_HOST_RE.test(url.hostname)
    ? 'https://gecnotebase.pages.dev'
    : url.origin;

  const body = `# NoteBase (gecnotebase) — GEC Barmer Study Hub

> NoteBase (gecnotebase) is a free, ad-free, offline-ready academic platform built for Government Engineering College Barmer (GEC Barmer / gecbmr) students. It provides organized engineering Notes, Previous Year Question Papers (PYQs), Lab Manuals, and topic-wise Video Lectures across all 4 years, 8 semesters, and 7 branches with no login required.

## Core Resources

- [NoteBase Home](${canonicalOrigin}/): Main landing page with interactive 3D showcase and direct Android & Windows student installers.
- [Student Web Portal](https://notebase-sigma.vercel.app/): Web application to browse and read semester-wise Notes, PYQs, Lab Manuals, and Video Lectures online or offline.
- [Coordinator Portal](https://notebase-sigma.vercel.app/coordinator): Portal for faculty and coordinators to upload and organize academic study material.
- [Sitemap](${canonicalOrigin}/sitemap.xml): XML sitemap for NoteBase (gecnotebase).
- [Agentic Resource Discovery Manifest](${canonicalOrigin}/.well-known/ard.json): Machine-readable ARD v1.0 manifest describing NoteBase portals and resources.

## Official Apps

- [NoteBase Student Android APK](${canonicalOrigin}/apk/NoteBase-Student.apk): Official Android installer for GEC Barmer students (Android 10+).
- [NoteBase Student Windows Setup](${canonicalOrigin}/exe/NoteBase-Student-Setup.exe): Official Windows desktop installer for students (Windows 10+).

## Institution

- [Government Engineering College Barmer](https://gecbarmer.ac.in/): Official college website of GEC Barmer (gecbmr).
`;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
