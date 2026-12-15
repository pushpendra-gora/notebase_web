# NoteBase — Engineering Study Companion

Official web showcase and Android APK download portal for **NoteBase** (Government Engineering College Barmer), created by **Pushpendra Gora**.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4
- **3D & Motion**: Three.js (`Text3D`, `NoteBaseIcon3D`, `StudyStack3D`, `Logo3DMedallion`, `Logo3DShowcase`), Motion (`motion/react`)
- **Hosting & Live Preview Proxy**: Cloudflare Pages + Cloudflare Pages Functions (`functions/` + `cloudflare/notebaseProxy.ts` + `public/_headers`), plus Express (`server.ts`) for local dev

## Project Structure
```text
├── cloudflare/
│   └── notebaseProxy.ts       # Shared Web-Standard proxy helper for Cloudflare Pages Functions
├── functions/                 # Cloudflare Pages Functions for live NoteBase mobile preview (/live-notebase)
├── public/
│   ├── _headers               # Cloudflare Pages security, caching & APK download headers
│   ├── apk/                   # Android APKs served directly via Cloudflare Pages CDN
│   │   ├── NoteBase-Student.apk
│   │   └── NoteBase-Coordinator.apk
│   └── notebase-icon.png      # App icon, favicon & OpenGraph preview image
├── src/
│   ├── assets/                # Bundled 3D display font
│   ├── components/            # Page views, interactive 3D canvases & UI components
│   ├── config/                # Central NoteBase app/APK links, branches & specs
│   ├── hooks/                 # Batched 60fps scroll-scrubbing & APK manifest hooks
│   ├── App.tsx                # Unified scroll-spy SPA + direct section routes
│   ├── index.css              # Tailwind v4 theme & surface styles
│   └── main.tsx               # React entry point
├── index.html                 # SEO, OpenGraph & JSON-LD metadata
├── server.ts                  # Local dev server (port 3000)
└── vite.config.ts             # Vite build + Rolldown code splitting + APK manifest generator
```

## Local Development
```bash
npm install
npm run dev
```
App runs at `http://localhost:3000`.

## Production Build & Type Check
```bash
npm run lint
npm run build
```

## Deploy to Cloudflare Pages via GitHub
1. Open [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select repository `pushpendra-gora/notebase_web` (`main` branch).
3. Use these build settings:
   - **Framework preset**: `Vite` (or `None`)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. **No environment variables are required** — click **Save and Deploy**.
