import {
  Download,
  ExternalLink,
  Mail,
  Monitor,
  Phone,
  Smartphone,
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
  { id: 'about', label: 'About' },
];

const PORTAL_LINKS = [
  { label: 'Student Web Portal', url: NOTEBASE_CONFIG.webAppUrl },
  { label: 'Coordinator Portal', url: NOTEBASE_CONFIG.coordinatorPortalUrl },
] as const;

export function Footer({ activePage, onNavigate, onOpenDownload, onOpenAdmin }: FooterProps) {
  const year = new Date().getFullYear();
  const { manifest } = useLatestApkManifest();
  const studentVersion = manifest?.student?.version ?? NOTEBASE_CONFIG.version;

  const androidDownloads: Array<{
    target: DownloadModalTarget;
    label: string;
    meta: string;
  }> = [
    { target: 'student', label: 'Student APK', meta: studentVersion },
  ];

  const windowsDownloads: Array<{
    target: DownloadModalTarget;
    label: string;
    meta: string;
  }> = [
    { target: 'windows-student', label: 'Student EXE', meta: 'Win' },
  ];

  return (
    <footer className="relative z-10 bg-[#F3F4F6] text-[#475569] border-t border-slate-200/90 overflow-hidden">
      {/* Subtle theme-aware top highlight line */}
      <div
        aria-hidden="true"
        className="h-px w-full bg-gradient-to-r from-transparent via-indigo-200/80 to-transparent"
      />

      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 xl:px-12 pt-12 pb-16 sm:pt-14 sm:pb-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-9 lg:gap-10">
          {/* Column 1: Brand, Mission & Direct Email */}
          <div className="sm:col-span-2 lg:col-span-4 flex flex-col items-start">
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

            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#475569]">
              A dedicated learning companion for Government Engineering College Barmer
              (gecbmr) students — offering Notes, PYQs, Lab Manuals, and Lectures across
              4 years, 8 semesters, and 7 branches.
            </p>

            <a
              href={`mailto:${NOTEBASE_CONFIG.contactEmail}`}
              className="group mt-4 inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
            >
              <Mail className="h-3.5 w-3.5 text-[#4F46E5]" />
              <span>{NOTEBASE_CONFIG.contactEmail}</span>
            </a>
          </div>

          {/* Column 2: Explore */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5">
              {NAV_LINKS.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      className={`group inline-flex items-center gap-2 text-sm transition-colors cursor-pointer ${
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
          </div>

          {/* Column 3: Web Portals */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Web Portals
            </h3>
            <ul className="mt-4 space-y-2.5">
              {PORTAL_LINKS.map(({ label, url }) => (
                <li key={label}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
                  >
                    <span>{label}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#4F46E5]" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Direct App Downloads */}
          <div className="sm:col-span-2 lg:col-span-4">
            <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              App Downloads
            </h3>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Android APK */}
              <div>
                <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Smartphone className="h-3.5 w-3.5 text-[#0F172A]" />
                  Android (.apk)
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {androidDownloads.map(({ target, label, meta }) => (
                    <button
                      key={target}
                      type="button"
                      onClick={() => onOpenDownload(target)}
                      className="group nb-btn-sheen inline-flex items-center justify-between gap-2 rounded-xl bg-[#111827] px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#1E293B] hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer tabular-nums"
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Download className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-y-0.5" />
                        <span className="truncate">{label}</span>
                      </span>
                      <span className="shrink-0 text-[10px] font-semibold text-white/75">
                        {meta}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Windows Installer */}
              <div>
                <p className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Monitor className="h-3.5 w-3.5 text-[#0F172A]" />
                  Windows (.exe)
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {windowsDownloads.map(({ target, label, meta }) => (
                    <button
                      key={target}
                      type="button"
                      onClick={() => onOpenDownload(target)}
                      className="group nb-btn-sheen inline-flex items-center justify-between gap-2 rounded-xl bg-[#111827] px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#1E293B] hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer tabular-nums"
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Monitor className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3" />
                        <span className="truncate">{label}</span>
                      </span>
                      <span className="shrink-0 text-[10px] font-semibold text-white/75">
                        {meta}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Bottom Bar */}
        <ScrollReveal
          direction="up"
          distance={14}
          delay={0.04}
          duration={0.45}
          isFooter
        >
          <div className="mt-10 pt-6 border-t border-slate-200/85 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-[#475569]">
            <p className="tabular-nums text-center sm:text-left">
              © {year} <span className="font-semibold text-[#0F172A]">NoteBase</span>. All
              rights reserved.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <button
                type="button"
                onClick={onOpenAdmin}
                className="font-semibold text-[#475569] hover:text-[#0F172A] hover:underline transition-colors cursor-pointer"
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
                className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] hover:text-[#2563EB] transition-colors tabular-nums"
              >
                <Phone className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>{NOTEBASE_CONFIG.contactPhone}</span>
              </a>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </footer>
  );
}
