import { useCallback, useEffect, useState } from 'react';
import { ApkTarget, NOTEBASE_CONFIG } from '../config/notebaseConfig';

export interface LiveApkEntry {
  fileName: string;
  url: string;
  version: string;
  sizeBytes: number;
  sizeLabel: string;
  hash: string;
  updatedAt: string;
}

export interface LiveApkManifest {
  generatedAt: string;
  student: LiveApkEntry | null;
  coordinator: LiveApkEntry | null;
}

export function isSafeApkUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('..') && !trimmed.includes('\\');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeApkEntry(raw: unknown): LiveApkEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.fileName !== 'string' ||
    typeof obj.url !== 'string' ||
    typeof obj.version !== 'string' ||
    typeof obj.sizeLabel !== 'string'
  ) {
    return null;
  }
  if (
    !obj.fileName.toLowerCase().endsWith('.apk') ||
    obj.fileName.includes('/') ||
    obj.fileName.includes('\\') ||
    obj.fileName.includes('..') ||
    !isSafeApkUrl(obj.url)
  ) {
    return null;
  }
  return {
    fileName: obj.fileName,
    url: obj.url,
    version: obj.version.slice(0, 32),
    sizeBytes: typeof obj.sizeBytes === 'number' && Number.isFinite(obj.sizeBytes) ? obj.sizeBytes : 0,
    sizeLabel: obj.sizeLabel.slice(0, 32),
    hash: typeof obj.hash === 'string' ? obj.hash.slice(0, 64) : '',
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt.slice(0, 64) : '',
  };
}

const USES_EXTERNAL_APK_CDN =
  !NOTEBASE_CONFIG.apkDownloadUrl.startsWith('/') &&
  !NOTEBASE_CONFIG.coordinatorApk.apkDownloadUrl.startsWith('/');

export async function fetchLatestApkManifest(): Promise<LiveApkManifest | null> {
  if (USES_EXTERNAL_APK_CDN) {
    return null;
  }
  try {
    const res = await fetch(`/apk/latest.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) return null;
    const raw = (await res.json()) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') return null;
    return {
      generatedAt: typeof raw.generatedAt === 'string' ? raw.generatedAt : '',
      student: sanitizeApkEntry(raw.student),
      coordinator: sanitizeApkEntry(raw.coordinator),
    };
  } catch {
    return null;
  }
}

export function useLatestApkManifest() {
  const [manifest, setManifest] = useState<LiveApkManifest | null>(null);

  const refresh = useCallback(async () => {
    const next = await fetchLatestApkManifest();
    if (next) {
      setManifest(next);
    }
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    void fetchLatestApkManifest().then((next) => {
      if (active && next) {
        setManifest(next);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return { manifest, refresh };
}

const inFlightDownloads = new Set<string>();

function clickDownloadAnchor(href: string, fileName: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = fileName;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function triggerDirectFileDownload(
  rawUrl: string,
  fileName: string,
): Promise<boolean> {
  const url = rawUrl.trim();
  if (!isSafeApkUrl(url)) {
    return false;
  }

  if (url.startsWith('/')) {
    const separator = url.includes('?') ? '&' : '?';
    const resolvedUrl = `${url}${separator}t=${Date.now()}`;
    try {
      const headRes = await fetch(resolvedUrl, { method: 'HEAD', cache: 'no-store' });
      const contentType = (headRes.headers.get('content-type') || '').toLowerCase();
      if (!headRes.ok || contentType.includes('text/html')) {
        return false;
      }
    } catch {
      return false;
    }
    clickDownloadAnchor(resolvedUrl, fileName);
    return true;
  }

  if (inFlightDownloads.has(url)) {
    return false;
  }

  inFlightDownloads.add(url);
  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const buf = await res.arrayBuffer();
    const fileBlob = new Blob([buf], { type: 'application/octet-stream' });
    const blobUrl = URL.createObjectURL(fileBlob);
    clickDownloadAnchor(blobUrl, fileName);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    return true;
  } catch {
    clickDownloadAnchor(url, fileName);
    return true;
  } finally {
    inFlightDownloads.delete(url);
  }
}

export async function triggerDirectApkDownload(
  target: ApkTarget = 'student',
  manifest?: LiveApkManifest | null,
): Promise<boolean> {
  const isCoordinator = target === 'coordinator';
  const liveEntry = isCoordinator ? manifest?.coordinator : manifest?.student;
  const fallbackUrl = isCoordinator
    ? NOTEBASE_CONFIG.coordinatorApk.apkDownloadUrl
    : NOTEBASE_CONFIG.apkDownloadUrl;
  const fallbackName = isCoordinator
    ? NOTEBASE_CONFIG.coordinatorApk.packageName
    : NOTEBASE_CONFIG.packageName;

  const url = (liveEntry?.url ?? fallbackUrl).trim();
  const fileName = liveEntry?.fileName ?? fallbackName;
  return triggerDirectFileDownload(url, fileName);
}
