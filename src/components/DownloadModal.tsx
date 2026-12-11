import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ApkTarget, NOTEBASE_CONFIG, PageId } from '../config/notebaseConfig';
import { isSafeApkUrl, useLatestApkManifest } from '../hooks/useLatestApkManifest';
import { BrandLogo } from './BrandLogo';

interface DownloadModalProps {
  open: boolean;
  target?: ApkTarget;
  onClose: () => void;
  onNavigate: (page: PageId) => void;
}

export function DownloadModal({
  open,
  target = 'student',
  onClose,
  onNavigate,
}: DownloadModalProps) {
  const [stage, setStage] = useState<'ready' | 'downloading' | 'complete' | 'unavailable'>('ready');
  const [progress, setProgress] = useState(0);
  const openRef = useRef(open);
  openRef.current = open;
  const downloadReqIdRef = useRef(0);
  const { manifest, refresh } = useLatestApkManifest();

  const isCoordinator = target === 'coordinator';
  const liveEntry = isCoordinator ? manifest?.coordinator : manifest?.student;

  const activeApk = isCoordinator
    ? {
        appName: NOTEBASE_CONFIG.coordinatorApk.appName,
        version: liveEntry?.version ?? NOTEBASE_CONFIG.coordinatorApk.version,
        fileSize: liveEntry?.sizeLabel ?? NOTEBASE_CONFIG.coordinatorApk.fileSize,
        minAndroid: NOTEBASE_CONFIG.coordinatorApk.minAndroid,
        packageName: liveEntry?.fileName ?? NOTEBASE_CONFIG.coordinatorApk.packageName,
        apkDownloadUrl: liveEntry?.url ?? NOTEBASE_CONFIG.coordinatorApk.apkDownloadUrl,
        portalUrl: NOTEBASE_CONFIG.coordinatorPortalUrl,
        portalLabel: 'Open Coordinator Web Portal',
        summary:
          'Upload and manage subject notes, PYQs, lab manuals, and lectures for students right from your Android phone.',
      }
    : {
        appName: NOTEBASE_CONFIG.appName,
        version: liveEntry?.version ?? NOTEBASE_CONFIG.version,
        fileSize: liveEntry?.sizeLabel ?? NOTEBASE_CONFIG.fileSize,
        minAndroid: NOTEBASE_CONFIG.minAndroid,
        packageName: liveEntry?.fileName ?? NOTEBASE_CONFIG.packageName,
        apkDownloadUrl: liveEntry?.url ?? NOTEBASE_CONFIG.apkDownloadUrl,
        portalUrl: NOTEBASE_CONFIG.webAppUrl,
        portalLabel: 'Open NoteBase Web Portal',
        summary:
          'Includes built-in PDF reader, offline note saving, and instant access with no login required.',
      };

  useEffect(() => {
    downloadReqIdRef.current += 1;
    setStage('ready');
    setProgress(0);
    if (!open) return;
    void refresh();
  }, [open, target, refresh]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  const startBrowserDownload = (url: string, fileName: string) => {
    if (!isSafeApkUrl(url)) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const triggerDownload = async () => {
    const reqId = ++downloadReqIdRef.current;
    const isCurrentRequest = () => openRef.current && downloadReqIdRef.current === reqId;

    setStage('downloading');
    setProgress(25);

    // Always re-check /apk/latest.json with no-store so newly committed APKs are picked up immediately
    const latestManifest = await refresh();
    if (!isCurrentRequest()) return;

    const freshEntry = isCoordinator ? latestManifest?.coordinator : latestManifest?.student;
    const baseUrl = (freshEntry?.url ?? activeApk.apkDownloadUrl).trim();
    if (!baseUrl || !isSafeApkUrl(baseUrl)) {
      setProgress(0);
      setStage('unavailable');
      return;
    }

    const resolvedName = freshEntry?.fileName ?? activeApk.packageName;
    const separator = baseUrl.includes('?') ? '&' : '?';
    const resolvedUrl = baseUrl.startsWith('/') ? `${baseUrl}${separator}t=${Date.now()}` : baseUrl;

    // For same-origin /apk/ files hosted in this repo, verify the binary APK exists before triggering download
    if (resolvedUrl.startsWith('/')) {
      setProgress(55);
      try {
        const res = await fetch(resolvedUrl, { method: 'HEAD', cache: 'no-store' });
        if (!isCurrentRequest()) return;
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || contentType.includes('text/html')) {
          setProgress(0);
          setStage('unavailable');
          return;
        }
      } catch {
        if (!isCurrentRequest()) return;
        setProgress(0);
        setStage('unavailable');
        return;
      }
    }

    if (!isCurrentRequest()) return;
    startBrowserDownload(resolvedUrl, resolvedName);
    setProgress(100);
    setStage('complete');
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="download-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl bg-white p-5 sm:p-7 border border-slate-200/90 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] transition-colors cursor-pointer"
              aria-label="Close download modal"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Brand Header */}
            <div className="flex items-center gap-4">
              <BrandLogo size="lg" />
              <div>
                <h2
                  id="download-modal-title"
                  className="font-display text-xl font-bold text-[#0F172A]"
                >
                  {activeApk.appName} for Android
                </h2>
                <p className="text-xs text-[#475569] tabular-nums mt-0.5">
                  {activeApk.version} · {activeApk.fileSize} · {activeApk.minAndroid}
                </p>
              </div>
            </div>

            {/* Clean Package Card */}
            <div className="mt-5 rounded-2xl bg-[#F8FAFC] p-4 border border-slate-200/80">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold text-slate-800 truncate">
                  {activeApk.packageName}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 shrink-0 ml-2">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified · Ad-Free
                </span>
              </div>

              <p className="mt-2 text-[11px] text-slate-500">
                {activeApk.summary}
              </p>

              {stage === 'downloading' && (
                <div className="mt-3.5">
                  <div className="flex items-center justify-between text-xs font-medium text-[#111827] tabular-nums mb-1.5">
                    <span>Preparing download…</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#111827] transition-all duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              {stage === 'complete' && (
                <div className="mt-3 flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                  <span>
                    Your <strong>{activeApk.packageName}</strong> download has started.
                    Follow the 3 quick installation steps on Android to get started.
                  </span>
                </div>
              )}

              {stage === 'unavailable' && (
                <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2.5 text-xs text-amber-900 leading-relaxed">
                  <strong>{activeApk.packageName}</strong> is not uploaded to{' '}
                  <code className="font-mono text-[11px]">public/apk/</code> yet. Commit the
                  APK file to your GitHub repo or open the Web Portal below.
                </div>
              )}
            </div>

            {/* Primary & Secondary Actions */}
            <div className="mt-6 flex flex-col gap-2.5">
              {stage !== 'complete' ? (
                <button
                  type="button"
                  onClick={() => void triggerDownload()}
                  disabled={stage === 'downloading'}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#111827] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_12px_26px_-6px_rgba(15,23,42,0.4)] transition-all hover:bg-[#1F2937] disabled:opacity-70 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  {stage === 'downloading'
                    ? 'Starting Download…'
                    : `Download APK (${activeApk.version})`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate('download');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#111827] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#1F2937] transition-all cursor-pointer"
                >
                  View Installation Steps
                </button>
              )}

              <a
                href={activeApk.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-6 py-3 text-sm font-semibold text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors"
              >
                {activeApk.portalLabel}
                <ExternalLink className="h-3.5 w-3.5 text-[#111827]" />
              </a>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
