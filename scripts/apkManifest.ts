import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface ApkManifestEntry {
  fileName: string;
  url: string;
  version: string;
  sizeBytes: number;
  sizeLabel: string;
  hash: string;
  updatedAt: string;
}

export interface ApkManifest {
  generatedAt: string;
  student: ApkManifestEntry | null;
  coordinator: ApkManifestEntry | null;
}

function parseVersionTuple(fileName: string): [number, number, number] {
  const dotted = fileName.match(/v?(\d+)\.(\d+)(?:\.(\d+))?/i);
  if (dotted) {
    return [
      Number.parseInt(dotted[1] || '0', 10),
      Number.parseInt(dotted[2] || '0', 10),
      Number.parseInt(dotted[3] || '0', 10),
    ];
  }
  const single = fileName.match(/\bv(\d+)\b/i);
  if (single) {
    return [Number.parseInt(single[1] || '0', 10), 0, 0];
  }
  return [0, 0, 0];
}

function extractVersionLabel(fileName: string): string {
  const match = fileName.match(/v?(\d+\.\d+(?:\.\d+)?)/i);
  if (match) return `v${match[1]}`;
  const singleMatch = fileName.match(/\bv(\d+)\b/i);
  if (singleMatch) return `v${singleMatch[1]}.0.0`;
  return 'Latest';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb >= 10 ? mb.toFixed(1) : mb.toFixed(2).replace(/\.00$/, '')} MB`;
}

function getEffectiveTimestampMs(fullPath: string, fallbackMtimeMs: number): number {
  const dir = path.dirname(fullPath);
  const base = path.basename(fullPath);
  try {
    // If file is untracked or locally modified, its filesystem mtime is authoritative.
    const status = execFileSync('git', ['status', '--porcelain', '--', base], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 3000,
    }).trim();
    if (status.length > 0) {
      return fallbackMtimeMs;
    }

    const commitUnix = execFileSync('git', ['log', '-1', '--format=%ct', '--', base], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 3000,
    }).trim();
    const parsed = Number.parseInt(commitUnix, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed * 1000;
    }
  } catch {
    // Non-git environment or shallow clone without git binary; fall back to mtime.
  }
  return fallbackMtimeMs;
}

function compareCandidates(
  a: {
    fileName: string;
    effectiveTimeMs: number;
    mtimeMs: number;
    versionTuple: [number, number, number];
  },
  b: {
    fileName: string;
    effectiveTimeMs: number;
    mtimeMs: number;
    versionTuple: [number, number, number];
  },
): number {
  // 1. Most recently committed / modified file wins (ignore sub-second checkout jitter).
  if (Math.abs(a.effectiveTimeMs - b.effectiveTimeMs) > 2000) {
    return b.effectiveTimeMs - a.effectiveTimeMs;
  }
  // 2. Same commit (or shallow clone): highest semantic version wins.
  for (let i = 0; i < 3; i += 1) {
    if (a.versionTuple[i] !== b.versionTuple[i]) {
      return b.versionTuple[i] - a.versionTuple[i];
    }
  }
  // 3. Fallback to exact mtime, then descending filename.
  if (a.mtimeMs !== b.mtimeMs) {
    return b.mtimeMs - a.mtimeMs;
  }
  return b.fileName.localeCompare(a.fileName);
}

/**
 * Scans public/apk/ for .apk files and picks the newest Student APK and newest Coordinator APK
 * using latest git commit time + semantic version + SHA-256 content hash for zero-stale downloads.
 */
export function scanApkDirectory(apkDir: string): ApkManifest {
  const manifest: ApkManifest = {
    generatedAt: new Date().toISOString(),
    student: null,
    coordinator: null,
  };

  const resolvedApkDir = path.resolve(apkDir);
  if (!fs.existsSync(resolvedApkDir)) {
    return manifest;
  }

  const entries = fs.readdirSync(resolvedApkDir, { withFileTypes: true });
  const candidates: Array<{
    fileName: string;
    fullPath: string;
    effectiveTimeMs: number;
    mtimeMs: number;
    sizeBytes: number;
    versionTuple: [number, number, number];
    isCoordinator: boolean;
  }> = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (!entry.name.toLowerCase().endsWith('.apk')) continue;
    const fullPath = path.resolve(resolvedApkDir, entry.name);
    if (!fullPath.startsWith(resolvedApkDir + path.sep)) continue;
    const stat = fs.statSync(fullPath);
    if (stat.size <= 0) continue;

    candidates.push({
      fileName: entry.name,
      fullPath,
      effectiveTimeMs: getEffectiveTimestampMs(fullPath, stat.mtimeMs),
      mtimeMs: stat.mtimeMs,
      sizeBytes: stat.size,
      versionTuple: parseVersionTuple(entry.name),
      isCoordinator: /coordinator|admin/i.test(entry.name),
    });
  }

  const toManifestEntry = (item: (typeof candidates)[number]): ApkManifestEntry => {
    const fileBuf = fs.readFileSync(item.fullPath);
    const hash = crypto.createHash('sha256').update(fileBuf).digest('hex').slice(0, 10);
    return {
      fileName: item.fileName,
      url: `/apk/${encodeURIComponent(item.fileName)}?v=${hash}`,
      version: extractVersionLabel(item.fileName),
      sizeBytes: item.sizeBytes,
      sizeLabel: formatFileSize(item.sizeBytes),
      hash,
      updatedAt: new Date(item.effectiveTimeMs).toISOString(),
    };
  };

  const studentCandidates = candidates.filter((c) => !c.isCoordinator).sort(compareCandidates);
  const coordinatorCandidates = candidates.filter((c) => c.isCoordinator).sort(compareCandidates);

  if (studentCandidates.length > 0) {
    manifest.student = toManifestEntry(studentCandidates[0]);
  }
  if (coordinatorCandidates.length > 0) {
    manifest.coordinator = toManifestEntry(coordinatorCandidates[0]);
  }

  return manifest;
}
