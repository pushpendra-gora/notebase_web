import { Download, ExternalLink, Monitor, Phone } from 'lucide-react';
import { DownloadModalTarget, NOTEBASE_CONFIG, PageId } from '../config/notebaseConfig';
import { useLatestApkManifest } from '../hooks/useLatestApkManifest';
import { BrandLogo } from './BrandLogo';
import { ScrollReveal } from './ScrollReveal';

interface FooterProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onOpenDownload: (target?: DownloadModalTarget) => void;
}

const NAV_LINKS: { id: PageId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'download', label: 'Download' },
  { id: 'about', label: 'About' },
];

export function Footer({ activePage, onNavigate, onOpenDownload }: FooterProps) {
  const year = new Date().getFullYear();
  const { manifest } = useLatestApkManifest();
  const studentVersion = manifest?.student?.version ?? NOTEBASE_CONFIG.version;
  const coordinatorVersion =
    manifest?.coordinator?.version ?? NOTEBASE_CONFIG.coordinatorApk.version;

  return (
    <footer className="bg-[#F3F4F6] text-[#475569] border-t border-slate-200/90">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand & Mission */}
          <ScrollReveal
            direction="right"
            distance={32}
            duration={0.55}
            isFooter
            className="md:col-span-5 flex flex-col items-start"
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
              <span className="font-display text-xl font-extrabold tracking-tight text-[#0F172A]">
                {NOTEBASE_CONFIG.appName}
              </span>
            </button>

            <p className="mt-3.5 max-w-sm text-sm leading-relaxed text-[#475569]">
              A dedicated learning platform for engineering students, offering academic
              resources across 4 years, 8 semesters, and 7 branches.
            </p>
          </ScrollReveal>

          {/* Site Navigation */}
          <ScrollReveal
            direction="up"
            distance={28}
            delay={0.07}
            duration={0.55}
            isFooter
            className="md:col-span-3"
          >
            <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Navigation
            </h3>
            <ul className="mt-4 space-y-2.5">
              {NAV_LINKS.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      className={`text-sm font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'text-[#0F172A] font-semibold'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </ScrollReveal>

          {/* Live Portals & Android App */}
          <ScrollReveal
            direction="left"
            distance={32}
            delay={0.12}
            duration={0.55}
            isFooter
            className="md:col-span-4"
          >
            <h3 className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Portals &amp; App
            </h3>
            <ul className="mt-4 space-y-2.5">
              <li>
                <a
                  href={NOTEBASE_CONFIG.webAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
                >
                  <span>Student Web Portal</span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0F172A]" />
                </a>
              </li>
              <li>
                <a
                  href={NOTEBASE_CONFIG.coordinatorPortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
                >
                  <span>Coordinator Portal</span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0F172A]" />
                </a>
              </li>
              <li className="pt-1 flex flex-col items-start gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDownload('student')}
                  className="group nb-btn-sheen inline-flex items-center gap-2 rounded-full bg-[#111827] px-4 py-2 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#1E293B] hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer tabular-nums"
                >
                  <Download className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
                  <span>NoteBase Student APK ({studentVersion})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDownload('coordinator')}
                  className="group nb-btn-sheen inline-flex items-center gap-2 rounded-full bg-[#111827] px-4 py-2 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:bg-[#1E293B] hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer tabular-nums"
                >
                  <Download className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
                  <span>NoteBase Coordinator APK ({coordinatorVersion})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDownload('windows-student')}
                  className="group nb-btn-sheen inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0F172A] border border-slate-300 shadow-xs transition-all duration-200 hover:bg-slate-50 hover:border-indigo-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer tabular-nums"
                >
                  <Monitor className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3" />
                  <span>NoteBase Student EXE (Windows)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDownload('windows-coordinator')}
                  className="group nb-btn-sheen inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0F172A] border border-slate-300 shadow-xs transition-all duration-200 hover:bg-slate-50 hover:border-indigo-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer tabular-nums"
                >
                  <Monitor className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3" />
                  <span>NoteBase Coordinator EXE (Windows)</span>
                </button>
              </li>
            </ul>
          </ScrollReveal>
        </div>

        {/* Bottom Copyright & Creator Credit */}
        <ScrollReveal
          direction="up"
          distance={20}
          delay={0.08}
          duration={0.5}
          isFooter
        >
          <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-[#475569]">
            <p className="tabular-nums">
              © {year} <span className="font-semibold text-[#0F172A]">NoteBase</span>. All
              rights reserved.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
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
