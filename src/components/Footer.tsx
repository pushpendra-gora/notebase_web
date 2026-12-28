import {
  ArrowUpRight,
  BookOpen,
  Download,
  ExternalLink,
  Mail,
  Monitor,
  Phone,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { DownloadModalTarget, NOTEBASE_CONFIG, PageId } from '../config/notebaseConfig';
import { useLatestApkManifest } from '../hooks/useLatestApkManifest';
import { BrandLogo } from './BrandLogo';
import { ScrollReveal } from './ScrollReveal';

interface FooterProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onOpenDownload: (target?: DownloadModalTarget) => void;
  onOpenAdmin: () => void;
}

const NAV_LINKS: { id: PageId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'download', label: 'Download' },
  { id: 'about', label: 'About' },
];

const PORTAL_LINKS = [
  {
    label: 'Student Web Portal',
    subtitle: 'Instant browser access',
    url: NOTEBASE_CONFIG.webAppUrl,
  },
  {
    label: 'Coordinator Portal',
    subtitle: 'Upload & manage notes',
    url: NOTEBASE_CONFIG.coordinatorPortalUrl,
  },
] as const;

export function Footer({ activePage, onNavigate, onOpenDownload, onOpenAdmin }: FooterProps) {
  const year = new Date().getFullYear();
  const { manifest } = useLatestApkManifest();
  const studentVersion = manifest?.student?.version ?? NOTEBASE_CONFIG.version;
  const coordinatorVersion =
    manifest?.coordinator?.version ?? NOTEBASE_CONFIG.coordinatorApk.version;

  const androidDownloads: Array<{
    target: DownloadModalTarget;
    label: string;
    meta: string;
  }> = [
    { target: 'student', label: 'Student APK', meta: studentVersion },
    { target: 'coordinator', label: 'Coordinator APK', meta: coordinatorVersion },
  ];

  const windowsDownloads: Array<{
    target: DownloadModalTarget;
    label: string;
    meta: string;
  }> = [
    { target: 'windows-student', label: 'Student EXE', meta: 'Win 10+' },
    { target: 'windows-coordinator', label: 'Coordinator EXE', meta: 'Win 10+' },
  ];

  return (
    <footer className="relative z-10 bg-[#F3F4F6] text-[#475569] border-t border-slate-200/90 overflow-hidden">
      {/* Subtle theme-aware top highlight line */}
      <div
        aria-hidden="true"
        className="h-px w-full bg-gradient-to-r from-transparent via-indigo-200/80 to-transparent"
      />

      <div className="mx-auto max-w-6xl px-5 sm:px-8 pt-12 pb-8 sm:pt-14 sm:pb-10">
        {/* Main Organized Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-9">
          {/* Column 1: Brand, Mission & Quick Highlights */}
          <ScrollReveal
            direction="right"
            distance={28}
            duration={0.55}
            isFooter
            className="sm:col-span-2 lg:col-span-4 flex flex-col items-start"
          >
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="group flex items-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] rounded-xl"
            >
              <BrandLogo
                size="sm"
                className="transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-6"
              />
              <div className="text-left">
                <span className="block font-display text-xl font-extrabold tracking-tight text-[#0F172A] leading-none">
                  {NOTEBASE_CONFIG.appName}
                </span>
                <span className="mt-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4F46E5]">
                  GEC Barmer · Study Hub
                </span>
              </div>
            </button>

            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#475569]">
              A dedicated learning companion for Government Engineering College Barmer
              (gecbmr) students — offering Notes, PYQs, Lab Manuals, and Lectures across
              4 years, 8 semesters, and 7 branches.
            </p>

            {/* Compact Platform Trust Badges */}
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] border border-slate-200/80 shadow-2xs">
                <BookOpen className="h-3 w-3 text-[#4F46E5]" />
                7 Branches
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] border border-slate-200/80 shadow-2xs">
                <Sparkles className="h-3 w-3 text-[#4F46E5]" />
                Offline Ready
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] border border-slate-200/80 shadow-2xs">
                <ShieldCheck className="h-3 w-3 text-[#4F46E5]" />
                Ad-Free
              </span>
            </div>

            {/* Direct Contact Shortcuts */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <a
                href={`mailto:${NOTEBASE_CONFIG.contactEmail}`}
                className="group inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] border border-slate-200/80 hover:border-indigo-200 hover:-translate-y-0.5 transition-all shadow-2xs"
              >
                <Mail className="h-3.5 w-3.5 text-[#4F46E5]" />
                <span>{NOTEBASE_CONFIG.contactEmail}</span>
              </a>
            </div>
          </ScrollReveal>

          {/* Column 2: Explore Navigation */}
          <ScrollReveal
            direction="up"
            distance={24}
            delay={0.05}
            duration={0.55}
            isFooter
            className="lg:col-span-2"
          >
            <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Explore
            </h3>
            <ul className="mt-4 space-y-2">
              {NAV_LINKS.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      className={`group inline-flex items-center gap-2 text-sm transition-colors cursor-pointer py-0.5 ${
                        isActive
                          ? 'text-[#0F172A] font-bold'
                          : 'text-[#475569] font-medium hover:text-[#0F172A]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full transition-all duration-200 ${
                          isActive
                            ? 'bg-[#4F46E5] scale-100'
                            : 'bg-slate-400 scale-0 group-hover:scale-100'
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </ScrollReveal>

          {/* Column 3: Web Portals */}
          <ScrollReveal
            direction="up"
            distance={24}
            delay={0.09}
            duration={0.55}
            isFooter
            className="lg:col-span-2"
          >
            <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Web Portals
            </h3>
            <ul className="mt-4 space-y-2.5">
              {PORTAL_LINKS.map(({ label, subtitle, url }) => (
                <li key={label}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col rounded-xl bg-white/95 px-3 py-2.5 border border-slate-200/80 hover:border-indigo-200 hover:-translate-y-0.5 transition-all shadow-2xs"
                  >
                    <span className="inline-flex items-center justify-between gap-1.5 text-xs font-bold text-[#0F172A]">
                      <span className="truncate">{label}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#4F46E5]" />
                    </span>
                    <span className="mt-0.5 text-[11px] text-[#475569]">{subtitle}</span>
                  </a>
                </li>
              ))}
            </ul>
          </ScrollReveal>

          {/* Column 4: Elevated App Downloads Dock */}
          <ScrollReveal
            direction="left"
            distance={28}
            delay={0.12}
            duration={0.55}
            isFooter
            className="sm:col-span-2 lg:col-span-4"
          >
            <div className="rounded-2xl bg-white/95 p-4 sm:p-5 border border-slate-200/85 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
                  Direct Installers
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('download')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4F46E5] hover:underline cursor-pointer"
                >
                  All Guides
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>

              <div className="mt-3.5 space-y-3.5">
                {/* Android APKs */}
                <div>
                  <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <Smartphone className="h-3.5 w-3.5 text-[#0F172A]" />
                    Android (.apk)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {androidDownloads.map(({ target, label, meta }) => (
                      <button
                        key={target}
                        type="button"
                        onClick={() => onOpenDownload(target)}
                        className="group nb-btn-sheen inline-flex items-center justify-between gap-2 rounded-xl bg-[#111827] px-3 py-2.5 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#1E293B] hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer tabular-nums"
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <Download className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-y-0.5" />
                          <span className="truncate">{label}</span>
                        </span>
                        <span className="shrink-0 rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-white/90">
                          {meta}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Windows Installers */}
                <div>
                  <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <Monitor className="h-3.5 w-3.5 text-[#0F172A]" />
                    Windows (.exe)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {windowsDownloads.map(({ target, label, meta }) => (
                      <button
                        key={target}
                        type="button"
                        onClick={() => onOpenDownload(target)}
                        className="group nb-btn-sheen inline-flex items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2.5 text-xs font-bold text-[#0F172A] border border-slate-200/85 shadow-2xs transition-all duration-200 hover:bg-white hover:border-indigo-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer tabular-nums"
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <Monitor className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3" />
                          <span className="truncate">{label}</span>
                        </span>
                        <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {meta}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>

        {/* Bottom Copyright, Admin Access & Creator Bar */}
        <ScrollReveal
          direction="up"
          distance={18}
          delay={0.08}
          duration={0.5}
          isFooter
        >
          <div className="mt-10 pt-6 border-t border-slate-200/85 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-[#475569]">
            <p className="tabular-nums text-center sm:text-left">
              © {year} <span className="font-semibold text-[#0F172A]">NoteBase</span> ·
              Government Engineering College Barmer.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2">
              <button
                type="button"
                onClick={onOpenAdmin}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[#475569] hover:text-[#0F172A] hover:bg-white transition-colors cursor-pointer"
              >
                Admin
              </button>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                Designed &amp; Built by{' '}
                <span className="font-semibold text-[#0F172A]">
                  {NOTEBASE_CONFIG.creatorName}
                </span>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <a
                href={`tel:+91${NOTEBASE_CONFIG.contactPhone}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#0F172A] border border-slate-200/80 hover:border-indigo-200 hover:text-[#2563EB] transition-all tabular-nums shadow-2xs"
              >
                <Phone className="h-3 w-3 text-[#2563EB]" />
                <span>{NOTEBASE_CONFIG.contactPhone}</span>
              </a>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </footer>
  );
}
