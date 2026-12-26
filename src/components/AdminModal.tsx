import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Monitor,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { NOTEBASE_CONFIG } from '../config/notebaseConfig';
import { isSafeApkUrl, triggerDirectFileDownload } from '../hooks/useLatestApkManifest';
import { BrandLogo } from './BrandLogo';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
}

export function AdminModal({ open, onClose }: AdminModalProps) {
  const [status, setStatus] = useState<'idle' | 'downloading' | 'started' | 'error'>('idle');
  const [activeFile, setActiveFile] = useState('');
  const openRef = useRef(open);
  openRef.current = open;
  const reqIdRef = useRef(0);

  useEffect(() => {
    reqIdRef.current += 1;
    setStatus('idle');
    setActiveFile('');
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

  const handleDownload = async (url: string, fileName: string) => {
    const reqId = ++reqIdRef.current;
    setStatus('downloading');
    setActiveFile(fileName);

    if (!url || !isSafeApkUrl(url)) {
      setStatus('error');
      return;
    }

    const ok = await triggerDirectFileDownload(url, fileName);
    if (!openRef.current || reqIdRef.current !== reqId) return;
    setStatus(ok ? 'started' : 'error');
  };

  const downloadItems = [
    {
      id: 'admin-apk',
      title: 'Admin APK (Android)',
      subtitle: `${NOTEBASE_CONFIG.adminApk.packageName} · ${NOTEBASE_CONFIG.adminApk.fileSize}`,
      url: NOTEBASE_CONFIG.adminApk.apkDownloadUrl,
      fileName: NOTEBASE_CONFIG.adminApk.packageName,
      Icon: Smartphone,
    },
    {
      id: 'admin-exe',
      title: 'Admin Setup (.exe)',
      subtitle: `${NOTEBASE_CONFIG.windowsExe.admin.packageName} · ${NOTEBASE_CONFIG.windowsExe.admin.fileSize}`,
      url: NOTEBASE_CONFIG.windowsExe.admin.downloadUrl,
      fileName: NOTEBASE_CONFIG.windowsExe.admin.packageName,
      Icon: Monitor,
    },
  ] as const;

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
          aria-labelledby="admin-modal-title"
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
              aria-label="Close admin modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-4">
              <BrandLogo size="lg" />
              <div>
                <h2
                  id="admin-modal-title"
                  className="font-display text-xl font-bold text-[#0F172A]"
                >
                  {NOTEBASE_CONFIG.appName} Admin
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Admin Web Portal &amp; Installer Downloads
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              {/* Admin Web Portal Link */}
              <a
                href={NOTEBASE_CONFIG.adminPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="group nb-card-sheen flex items-start justify-between gap-3 rounded-2xl bg-[#F8FAFC] p-4 border border-slate-200/80 hover:bg-white hover:border-[#111827] hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] transition-all duration-200"
              >
                <div className="relative z-10 flex items-start gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200/80 text-[#0F172A] group-hover:bg-[#111827] group-hover:text-white group-hover:border-[#111827] group-hover:scale-110 group-hover:-rotate-3 transition-all duration-200">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A]">Admin Web Portal</p>
                    <p className="mt-0.5 text-xs text-[#475569] truncate">
                      {NOTEBASE_CONFIG.adminPortalUrl}
                    </p>
                  </div>
                </div>
                <ExternalLink className="relative z-10 h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#0F172A] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 mt-1 transition-all duration-200" />
              </a>

              {/* Admin APK & EXE Downloads */}
              {downloadItems.map(({ id, title, subtitle, url, fileName, Icon }) => (
                <button
                  key={id}
                  type="button"
                  disabled={status === 'downloading'}
                  onClick={() => void handleDownload(url, fileName)}
                  className="group nb-card-sheen w-full text-left flex items-start justify-between gap-3 rounded-2xl bg-[#F8FAFC] p-4 border border-slate-200/80 hover:bg-white hover:border-[#111827] hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] disabled:opacity-70 transition-all duration-200 cursor-pointer"
                >
                  <div className="relative z-10 flex items-start gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200/80 text-[#0F172A] group-hover:bg-[#111827] group-hover:text-white group-hover:border-[#111827] group-hover:scale-110 group-hover:-rotate-3 transition-all duration-200">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F172A]">{title}</p>
                      <p className="mt-0.5 text-[11px] font-mono text-slate-500 truncate">
                        {subtitle}
                      </p>
                    </div>
                  </div>
                  <Download className="relative z-10 h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#0F172A] group-hover:translate-y-0.5 mt-1 transition-all duration-200" />
                </button>
              ))}
            </div>

            {status === 'started' && (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 p-3 text-xs text-slate-700">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>
                  <strong>{activeFile}</strong> download has started.
                </span>
              </div>
            )}

            {status === 'error' && (
              <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2.5 text-xs text-amber-900">
                Could not download <strong>{activeFile}</strong>. Please try again.
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
