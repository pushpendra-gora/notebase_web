import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import { scanApkDirectory } from './scripts/apkManifest.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  const rawSiteUrl =
    process.env.VITE_SITE_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    process.env.APP_URL ||
    '';
  let normalizedOrigin = '';
  if (rawSiteUrl) {
    try {
      const candidate = rawSiteUrl.startsWith('http://') || rawSiteUrl.startsWith('https://')
        ? rawSiteUrl
        : `https://${rawSiteUrl}`;
      const parsed = new URL(candidate);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        normalizedOrigin = parsed.origin;
      }
    } catch {
      normalizedOrigin = '';
    }
  }
  const ogImageUrl = normalizedOrigin
    ? `${normalizedOrigin}/notebase-icon.png`
    : '/notebase-icon.png';
  const ogSiteUrl = normalizedOrigin ? `${normalizedOrigin}/` : '/';

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'resolve-og-urls',
        transformIndexHtml(html: string): string {
          return html
            .replaceAll('__OG_IMAGE_URL__', ogImageUrl)
            .replaceAll('__OG_SITE_URL__', ogSiteUrl);
        },
      },
      // Generates dist/apk/latest.json from public/apk/*.apk when local APKs are present.
      {
        name: 'generate-apk-manifest',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const publicApkDir = path.resolve(__dirname, 'public/apk');
          const distApkDir = path.resolve(distDir, 'apk');
          fs.mkdirSync(distApkDir, { recursive: true });
          const apkManifest = scanApkDirectory(publicApkDir);
          fs.writeFileSync(
            path.join(distApkDir, 'latest.json'),
            JSON.stringify(apkManifest, null, 2),
            'utf8',
          );
        },
      },
    ],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-three',
                test: /node_modules[/\\]three[/\\]/,
                priority: 30,
              },
              {
                name: 'vendor-motion',
                test: /node_modules[/\\](?:motion|framer-motion)[/\\]/,
                priority: 25,
              },
              {
                name: 'vendor-react',
                test: /node_modules[/\\](?:react|react-dom|scheduler)[/\\]/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
