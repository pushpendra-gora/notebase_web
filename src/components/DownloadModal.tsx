import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  GraduationCap,
  Monitor,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ApkTarget,
  DownloadModalTarget,
  NOTEBASE_CONFIG,
  PageId,
} from '../config/notebaseConfig';
import {
  isSafeApkUrl,
  triggerDirectApkDownload,
  triggerDirectFileDownload,
  useLatestApkManifest,
} from '../hooks/useLatestApkManifest';
import { BrandLogo } from './BrandLogo';

interface DownloadModalProps {
  open: boolean;
  target?: DownloadModalTarget;
  onClose: () => void;
  onNavigate: (page: PageId) => void;
}

interface InstallerOption {
  id:
    | 'student'
    | 'coordinator'
    | 'admin'
    | 'windows-student'
    | 'windows-coordinator'
    | 'windows-admin';
  title: string;
  appName: string;
  version: string;
  fileSize: string;
  minOs: string;
  packageName: string;
  downloadUrl: string;
  summary: string;
  isApk: boolean;
  apkTarget?: ApkTarget;
}

export function DownloadModal({
  open,
  target = 'android',
  onClose,
  onNavigate,
}: DownloadModalProps) {
  const [stage, setStage] = useState<'ready' | 'downloading' | 'complete' | 'unavailable'>('ready');
  const [progress, setProgress] = useState(0);
  const [downloadedName, setDownloadedName] = useState('');
  const openRef = useRef(open);
  openRef.current = open;
  const downloadReqIdRef = useRef(0);
  const { manifest, refresh } = useLatestApkManifest();

  const studentEntry = manifest?.student;
  const coordinatorEntry = manifest?.coordinator;

  const studentApkOption: InstallerOption = {
    id: 'student',
    title: 'Student APK',
    appName: NOTEBASE_CONFIG.appName,
    version: studentEntry?.version ?? NOTEBASE_CONFIG.version,
    fileSize: studentEntry?.sizeLabel ?? NOTEBASE_CONFIG.fileSize,
    minOs: NOTEBASE_CONFIG.minAndroid,
    packageName: studentEntry?.fileName ?? NOTEBASE_CONFIG.packageName,
    downloadUrl: studentEntry?.url ?? NOTEBASE_CONFIG.apkDownloadUrl,
    summary:
      'Built-in PDF reader, offline note saving, PYQs & lectures — no login required.',
    isApk: true,
    apkTarget: 'student',
  };

  const coordinatorApkOption: InstallerOption = {
    id: 'coordinator',
    title: 'Coordinator APK',
    appName: NOTEBASE_CONFIG.coordinatorApk.appName,
    version: coordinatorEntry?.version ?? NOTEBASE_CONFIG.coordinatorApk.version,
    fileSize: coordinatorEntry?.sizeLabel ?? NOTEBASE_CONFIG.coordinatorApk.fileSize,
    minOs: NOTEBASE_CONFIG.coordinatorApk.minAndroid,
    packageName:
      coordinatorEntry?.fileName ?? NOTEBASE_CONFIG.coordinatorApk.packageName,
    downloadUrl:
      coordinatorEntry?.url ?? NOTEBASE_CONFIG.coordinatorApk.apkDownloadUrl,
    summary:
      'Upload and manage subject notes, PYQs, lab manuals, and lectures from Android.',
    isApk: true,
    apkTarget: 'coordinator',
  };

  const studentExeOption: InstallerOption = {
    id: 'windows-student',
    title: 'Student Setup (.exe)',
    appName: NOTEBASE_CONFIG.windowsExe.student.appName,
    version: NOTEBASE_CONFIG.windowsExe.student.version,
    fileSize: NOTEBASE_CONFIG.windowsExe.student.fileSize,
    minOs: NOTEBASE_CONFIG.windowsExe.student.minOs,
    packageName: NOTEBASE_CONFIG.windowsExe.student.packageName,
    downloadUrl: NOTEBASE_CONFIG.windowsExe.student.downloadUrl,
    summary:
      'Desktop Windows installer for students — quick access to Notes, PYQs & Lectures.',
    isApk: false,
  };

  const coordinatorExeOption: InstallerOption = {
    id: 'windows-coordinator',
    title: 'Coordinator Setup (.exe)',
    appName: NOTEBASE_CONFIG.windowsExe.coordinator.appName,
    version: NOTEBASE_CONFIG.windowsExe.coordinator.version,
    fileSize: NOTEBASE_CONFIG.windowsExe.coordinator.fileSize,
    minOs: NOTEBASE_CONFIG.windowsExe.coordinator.minOs,
    packageName: NOTEBASE_CONFIG.windowsExe.coordinator.packageName,
    downloadUrl: NOTEBASE_CONFIG.windowsExe.coordinator.downloadUrl,
    summary:
      'Desktop Windows installer for coordinators to upload & manage study resources.',
    isApk: false,
  };

  const adminApkOption: InstallerOption = {
    id: 'admin',
    title: 'Admin APK',
    appName: NOTEBASE_CONFIG.adminApk.appName,
    version: NOTEBASE_CONFIG.adminApk.version,
    fileSize: NOTEBASE_CONFIG.adminApk.fileSize,
    minOs: NOTEBASE_CONFIG.adminApk.minAndroid,
    packageName: NOTEBASE_CONFIG.adminApk.packageName,
    downloadUrl: NOTEBASE_CONFIG.adminApk.apkDownloadUrl,
    summary: 'Admin Android app to oversee and manage NoteBase operations.',
    isApk: false,
  };

  const adminExeOption: InstallerOption = {
    id: 'windows-admin',
    title: 'Admin Setup (.exe)',
    appName: NOTEBASE_CONFIG.windowsExe.admin.appName,
    version: NOTEBASE_CONFIG.windowsExe.admin.version,
    fileSize: NOTEBASE_CONFIG.windowsExe.admin.fileSize,
    minOs: NOTEBASE_CONFIG.windowsExe.admin.minOs,
    packageName: NOTEBASE_CONFIG.windowsExe.admin.packageName,
    downloadUrl: NOTEBASE_CONFIG.windowsExe.admin.downloadUrl,
    summary: 'Desktop Windows installer for NoteBase administration.',
    isApk: false,
  };

  const isPicker = target === 'android' || target === 'windows';
  const isWindowsMode =
    target === 'windows' ||
    target === 'windows-student' ||
    target === 'windows-coordinator' ||
    target === 'windows-admin';

  const pickerOptions =
    target === 'android'
      ? [studentApkOption, coordinatorApkOption]
      : target === 'windows'
        ? [studentExeOption, coordinatorExeOption]
        : [];

  const singleOptionsByTarget: Record<string, InstallerOption> = {
    student: studentApkOption,
    coordinator: coordinatorApkOption,
    admin: adminApkOption,
    'windows-student': studentExeOption,
    'windows-coordinator': coordinatorExeOption,
    'windows-admin': adminExeOption,
  };
  const singleOption: InstallerOption = singleOptionsByTarget[target] ?? studentApkOption;

  useEffect(() => {
    downloadReqIdRef.current += 1;
    setStage('ready');
    setProgress(0);
    setDownloadedName('');
    if (!open) return;
    if (!isWindowsMode) {
      void refresh();
    }
  }, [open, target, isWindowsMode, refresh]);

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

  const triggerOptionDownload = async (option: InstallerOption) => {
    const reqId = ++downloadReqIdRef.current;
    const isCurrentRequest = () => openRef.current && downloadReqIdRef.current === reqId;

    setStage('downloading');
    setProgress(35);
    setDownloadedName(option.packageName);

    const baseUrl = option.downloadUrl.trim();
    if (!baseUrl || !isSafeApkUrl(baseUrl)) {
      setProgress(0);
      setStage('unavailable');
      return;
    }

    let started = false;
    if (option.isApk && option.apkTarget) {
      setProgress(55);
      const latestManifest = await refresh();
      if (!isCurrentRequest()) return;
      setProgress(80);
      started = await triggerDirectApkDownload(
        option.apkTarget,
        latestManifest ?? manifest,
      );
    } else {
      setProgress(75);
      started = await triggerDirectFileDownload(baseUrl, option.packageName);
    }

    if (!isCurrentRequest()) return;

    if (!started) {
      setProgress(0);
      setStage('unavailable');
      return;
    }

    setProgress(100);
    setStage('complete');
  };

  const modalTitle =
    target === 'android'
      ? `${NOTEBASE_CONFIG.appName} for Android`
      : target === 'windows'
        ? `${NOTEBASE_CONFIG.appName} for Windows`
        : `${singleOption.appName} for ${isWindowsMode ? 'Windows' : 'Android'}`;

  const modalSubtitle =
    target === 'android'
      ? `Select Student or Coordinator APK · ${NOTEBASE_CONFIG.minAndroid}`
      : target === 'windows'
        ? `Select Student or Coordinator Setup (.exe) · Windows 10+`
        : `${singleOption.version} · ${singleOption.fileSize} · ${singleOption.minOs}`;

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
                  {modalTitle}
                </h2>
                <p className="text-xs text-[#475569] tabular-nums mt-0.5">
                  {modalSubtitle}
                </p>
              </div>
            </div>

            {isPicker ? (
              <div className="mt-5 flex flex-col gap-3">
                {pickerOptions.map((option) => {
                  const isCoord = option.id.includes('coordinator');
                  const RoleIcon = isCoord
                    ? ShieldCheck
                    : isWindowsMode
                      ? Monitor
                      : GraduationCap;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={stage === 'downloading'}
                      onClick={() => void triggerOptionDownload(option)}
                      className="group nb-card-sheen w-full text-left flex items-start justify-between gap-3 rounded-2xl bg-[#F8FAFC] p-4 border border-slate-200/80 hover:bg-white hover:border-[#111827] hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] disabled:opacity-70 transition-all duration-200 cursor-pointer"
                    >
                      <div className="relative z-10 flex items-start gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200/80 text-[#0F172A] group-hover:bg-[#111827] group-hover:text-white group-hover:border-[#111827] group-hover:scale-110 group-hover:-rotate-3 transition-all duration-200">
                          <RoleIcon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-[#0F172A]">
                              {option.title}
                            </p>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 border border-slate-200/80 tabular-nums">
                              {option.fileSize}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] font-mono text-slate-500 truncate">
                            {option.packageName}
                          </p>
                          <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                            {option.summary}
                          </p>
                        </div>
                      </div>
                      <Download className="relative z-10 h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#0F172A] group-hover:translate-y-0.5 mt-1 transition-all duration-200" />
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-5 rounded-2xl bg-[#F8FAFC] p-4 border border-slate-200/80">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="font-semibold text-slate-800 truncate">
                    {singleOption.packageName}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 shrink-0 ml-2">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified · Ad-Free
                  </span>
                </div>

                <p className="mt-2 text-[11px] text-slate-500">
                  {singleOption.summary}
                </p>
              </div>
            )}

            {/* Status / Progress Feedback */}
            {stage === 'downloading' && (
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs font-medium text-[#111827] tabular-nums mb-1.5">
                  <span>Starting download…</span>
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
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 p-3 text-xs text-slate-700 leading-relaxed">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>
                  Your <strong>{downloadedName || singleOption.packageName}</strong>{' '}
                  download has started.
                </span>
              </div>
            )}

            {stage === 'unavailable' && (
              <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2.5 text-xs text-amber-900 leading-relaxed">
                <strong>{downloadedName || singleOption.packageName}</strong> could not
                be downloaded right now. Please try again or open the Web Portal below.
              </div>
            )}

            {/* Primary & Secondary Actions */}
            <div className="mt-6 flex flex-col gap-2.5">
              {!isPicker && stage !== 'complete' && (
                <button
                  type="button"
                  onClick={() => void triggerOptionDownload(singleOption)}
                  disabled={stage === 'downloading'}
                  className="group nb-btn-sheen w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#111827] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_12px_26px_-6px_rgba(15,23,42,0.4)] transition-all duration-200 hover:bg-[#1F2937] hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-70 cursor-pointer"
                >
                  {isWindowsMode ? (
                    <Monitor className="h-4 w-4" />
                  ) : (
                    <Smartphone className="h-4 w-4" />
                  )}
                  {stage === 'downloading'
                    ? 'Starting Download…'
                    : `Download ${isWindowsMode ? 'Setup (.exe)' : 'APK'} (${singleOption.version})`}
                </button>
              )}

              {!isWindowsMode && stage === 'complete' && (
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
                href={
                  target === 'coordinator' || target === 'windows-coordinator'
                    ? NOTEBASE_CONFIG.coordinatorPortalUrl
                    : NOTEBASE_CONFIG.webAppUrl
                }
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-6 py-3 text-sm font-semibold text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors"
              >
                Open Web Portal
                <ExternalLink className="h-3.5 w-3.5 text-[#111827]" />
              </a>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
