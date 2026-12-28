<div align="center">

# NoteBase — Engineering Study Companion

Official showcase, interactive 3D portal, and direct installer hub for **NoteBase (`gecnotebase`)** — built for **Government Engineering College Barmer (GEC Barmer)**.

[![Live Website](https://img.shields.io/badge/Live%20Site-gecnotebase.pages.dev-4F46E5?style=for-the-badge&logo=cloudflarepages&logoColor=white)](https://gecnotebase.pages.dev/)
[![React](https://img.shields.io/badge/React-19-0F172A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-1E293B?style=for-the-badge&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-1E1B4B?style=for-the-badge&logo=vite&logoColor=FFD62E)](https://vite.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-3D%20UI-111827?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com/)

[Live Site](https://gecnotebase.pages.dev/) · [Student Web App](https://notebase-sigma.vercel.app/) · [Coordinator Portal](https://notebase-sigma.vercel.app/coordinator)

</div>

---

## Overview

**NoteBase** gives engineering students instant access to subject-wise **Notes, Previous Year Question Papers (PYQs), Lab Manuals, and Topic-Wise Lectures** — completely free, ad-free, offline-ready, and with zero login required.

- **Academic Coverage**: 1st Year (`ABCD` & `EFGH` groups) through 4th Year (Semesters 1–8)
- **Engineering Branches**:
  - CSE (AI&ML)
  - Electronics & Communication
  - Electrical Engineering
  - Mechanical Engineering
  - Civil Engineering
  - Chemical Engineering
  - Petroleum Engineering

---

## Key Features

- **Interactive 3D Experience**: Custom `Three.js` canvases (`NoteBaseIcon3D`, `StudyStack3D`, `Logo3DMedallion`, `Logo3DShowcase`, `Text3D`) paired with smooth scroll-scrubbing physics (`usePartScrollProgress`).
- **Spatial Dynamic Live Wallpaper**: GPU-friendly `<canvas>` wallpaper (`LiveBackground`) featuring Lissajous liquid mesh color pools, sweeping volumetric studio light beams, zero-gravity frosted glass tiles, scroll depth parallax, tap/click ripple waves, and desktop hover proximity physics.
- **8-Theme Studio Switcher**: Instant live theme switching across `studio`, `ocean`, `emerald`, `sunset`, `royal`, `rose`, `amber`, and `midnight` persisted in `localStorage` and synchronized across UI surfaces and 3D materials.
- **Direct Multi-Platform Downloads**: Zero-cost static CDN distribution on Cloudflare Pages for both **Android (`.apk`)** and **Windows (`.exe`)** installers with auto-generated build-time manifest (`dist/apk/latest.json`).
- **Embedded Live App Preview Proxy**: Same-origin Cloudflare Pages Functions (`/live-notebase` & `/_next`, `/api`, `/preview`, `/results`) powering the interactive mobile phone mockup right inside the landing page.
- **SEO Ready**: Dynamic `sitemap.xml` & `robots.txt` endpoints, canonical URL injection during Vite build, Google Search Console verification, OpenGraph metadata, and JSON-LD structured data.

---

## Portals & Installers

| Role | Web Portal | Android (`.apk`) | Windows Setup (`.exe`) |
| :--- | :--- | :--- | :--- |
| **Student** | [Open Student Portal](https://notebase-sigma.vercel.app/) | `public/apk/NoteBase-Student.apk` | `public/exe/NoteBase-Student-Setup.exe` |
| **Coordinator** | [Open Coordinator Portal](https://notebase-sigma.vercel.app/coordinator) | `public/apk/NoteBase-Coordinator.apk` | `public/exe/NoteBase-Coordinator-Setup.exe` |
| **Admin** *(Footer menu)* | [Open Admin Portal](https://notebase-sigma.vercel.app/admin) | `public/apk/NoteBase-Admin.apk` | `public/exe/NoteBase-Admin-Setup.exe` |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8 (Rolldown manual chunks), Tailwind CSS v4 |
| **3D & Animation** | Three.js, Motion (`motion/react`), Lucide React |
| **Live Background** | HTML5 2D Canvas (`LiveBackground.tsx`) with adaptive viewport breakpoints & DPR capping |
| **Edge & Proxy** | Cloudflare Pages, Cloudflare Pages Functions (`functions/`), custom cache/security headers (`public/_headers`) |
| **Local Dev Server** | Express (`server.ts` + `tsx`) |

---

## Project Structure

```text
├── cloudflare/
│   └── notebaseProxy.ts               # Shared Web-Standard proxy helper for Cloudflare Pages Functions
├── functions/                         # Cloudflare Pages Functions (live preview proxy, robots.txt, sitemap.xml)
├── public/
│   ├── _headers                       # Security, caching & direct download headers for Cloudflare Pages
│   ├── apk/                           # Android APK binaries (Student, Coordinator, Admin)
│   ├── exe/                           # Windows Setup .exe binaries (Student, Coordinator, Admin)
│   ├── google122f768b7b7ac87c.html    # Google Search Console verification file
│   └── notebase-icon.png              # App icon, favicon & OpenGraph social preview
├── scripts/
│   └── apkManifest.ts                 # Scans public/apk/ during build to emit dist/apk/latest.json
├── src/
│   ├── assets/                        # Bundled 3D typeface JSON
│   ├── components/                    # Page sections, modals, 3D canvases, theme toggle & live wallpaper
│   ├── config/
│   │   └── notebaseConfig.ts          # Central portal URLs, installer paths, branches & feature specs
│   ├── hooks/
│   │   ├── useLatestApkManifest.ts    # Direct download helpers & live APK manifest hook
│   │   ├── usePartScrollProgress.ts   # Batched 60fps scroll-scrub hook
│   │   └── useTheme.ts                # 8-theme state, persistence & palette synchronization
│   ├── App.tsx                        # Main SPA layout with scroll-spy & lazy view loading
│   ├── index.css                      # Tailwind v4 setup, custom theme variables & surface styles
│   └── main.tsx                       # React root entry point
├── index.html                         # SEO metadata, OpenGraph tags, theme bootstrap & JSON-LD
├── server.ts                          # Local Express dev server (port 3000)
└── vite.config.ts                     # Vite 8 config, OG URL resolution & APK manifest generator
```

---

## Local Development

**Prerequisites:** Node.js `>= 20.0.0`

```bash
# 1. Install dependencies
npm install

# 2. Start local development server (http://localhost:3000)
npm run dev
```

### Type Check & Production Build

```bash
# Run TypeScript compiler check
npm run lint

# Build production bundle + generate dist/apk/latest.json
npm run build

# Preview production build locally
npm run preview
```

---

## Deploy to Cloudflare Pages

1. Open [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select repository **`pushpendra-gora/notebase_web`** on the **`main`** branch.
3. Configure build settings:
   - **Framework preset**: `Vite` (or `None`)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. No environment variables are required — click **Save and Deploy**.

---

## Author

Created and maintained by **Pushpendra Gora** ([@pushpendra-gora](https://github.com/pushpendra-gora)).
