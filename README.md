# NoteBase — Engineering Study Companion

Official web showcase and Android APK download portal for **NoteBase** (Government Engineering College Barmer), created by **Pushpendra Gora**.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4
- **3D & Motion**: Three.js (`Text3D`, `NoteBaseIcon3D`, `StudyStack3D`, `Logo3DMedallion`), Motion (`motion/react`)
- **Live App Preview Proxy**: Express (`server.ts` for local dev) + Vercel Serverless Function (`api/notebase-proxy.ts` + `vercel.json` for production)

## Project Structure
```text
├── api/
│   └── notebase-proxy.ts      # Vercel Serverless proxy for live NoteBase mobile embed
├── public/
│   ├── apk/                   # Drop both APKs here before committing to GitHub:
│   │   ├── NoteBase-v1.0.0.apk
│   │   └── NoteBase-Coordinator-v1.0.0.apk
│   └── notebase-icon.png      # App icon, favicon & WhatsApp/OpenGraph preview image
├── src/
│   ├── assets/                # Bundled 3D display font
│   ├── components/            # Page views, interactive 3D canvases & UI components
│   ├── config/                # Central NoteBase app/APK links, branches & specs
│   ├── hooks/                 # Batched 60fps scroll-scrubbing engine
│   ├── App.tsx                # Unified scroll-spy SPA + direct section routes
│   ├── index.css              # Tailwind v4 theme & surface styles
│   └── main.tsx               # React entry point
├── index.html                 # SEO, OpenGraph & JSON-LD metadata
├── server.ts                  # Local dev server (port 3000)
├── vercel.json                # Vercel build, caching & rewrite configuration
└── vite.config.ts             # Vite build configuration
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

## Deploy to Vercel via GitHub
1. Push this repository to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial NoteBase web release"
   git branch -M main
   git remote add origin <YOUR_GITHUB_REPO_URL>
   git push -u origin main
   ```
2. Open [Vercel](https://vercel.com/new) and import your GitHub repository.
3. Keep the auto-detected settings (`Framework: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
4. **No environment variables are required** — click **Deploy**.
   - `vercel.json` and `api/notebase-proxy.ts` automatically handle both SPA routes and the live 3D mobile NoteBase preview (`/live-notebase`).
