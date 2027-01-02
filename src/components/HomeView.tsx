import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  Monitor,
  SlidersHorizontal,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { PageId } from '../config/notebaseConfig';
import { Button3D } from './Button3D';
import { PhoneMockup } from './PhoneMockup';
import { ScatterHeadline } from './ScatterHeadline';
import { ScrollReveal } from './ScrollReveal';
import { Text3D } from './Text3D';

interface HomeViewProps {
  launchReady?: boolean;
  onNavigate: (page: PageId) => void;
  onOpenAndroidDownload: () => void;
  onOpenWindowsDownload: () => void;
  onOpenPortals: () => void;
  onFirstPageLoaded?: () => void;
}

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Choose Year, Branch & Semester',
    description:
      'Pick 1st Year (ABCD/EFGH) or any of the 7 engineering branches and jump straight to your semester — no login required.',
    icon: SlidersHorizontal,
  },
  {
    number: '02',
    title: 'Browse Notes, PYQs, Lab Manual & Lectures',
    description:
      'Switch cleanly between subjects to read handwritten notes, inspect previous year papers, check lab manuals, or watch topic lectures.',
    icon: BookOpen,
  },
  {
    number: '03',
    title: 'Revise Offline Anytime',
    description:
      'Your opened PDFs and downloaded notes stay ready on your phone so exam prep continues smoothly without internet.',
    icon: WifiOff,
  },
] as const;

export function HomeView({
  launchReady = true,
  onNavigate,
  onOpenAndroidDownload,
  onOpenWindowsDownload,
  onOpenPortals,
  onFirstPageLoaded,
}: HomeViewProps) {
  const [mobile3DReady, setMobile3DReady] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 1024,
  );
  const [text3DReady, setText3DReady] = useState(false);
  const [phone3DReady, setPhone3DReady] = useState(false);
  const firstPageNotifiedRef = useRef(false);
  const onFirstPageLoadedRef = useRef(onFirstPageLoaded);
  onFirstPageLoadedRef.current = onFirstPageLoaded;

  const handleText3DReady = useCallback(() => setText3DReady(true), []);
  const handlePhone3DReady = useCallback(() => setPhone3DReady(true), []);

  // On Mobile (< 1024px stacked layout), load written Hero content FIRST, then mount Phone 3D smoothly
  useEffect(() => {
    if (!launchReady || mobile3DReady) return;
    let raf1 = 0;
    let timer = 0;
    raf1 = window.requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        setMobile3DReady(true);
      }, 320);
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
    };
  }, [launchReady, mobile3DReady]);

  // Signal parent as soon as the full 1st page (text + 3D) finishes loading so lower sections start automatically
  useEffect(() => {
    if (!launchReady || firstPageNotifiedRef.current) return;
    if (text3DReady && phone3DReady) {
      firstPageNotifiedRef.current = true;
      onFirstPageLoadedRef.current?.();
      return;
    }
    const fallbackTimer = window.setTimeout(() => {
      if (firstPageNotifiedRef.current) return;
      firstPageNotifiedRef.current = true;
      onFirstPageLoadedRef.current?.();
    }, 1500);
    return () => window.clearTimeout(fallbackTimer);
  }, [launchReady, text3DReady, phone3DReady]);

  return (
    <div className="relative overflow-x-clip">
      {/* Subtle architectural micro-dot surface fading cleanly below hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[680px] surface-grid [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_45%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full nb-aura-drift"
        style={{
          background: 'radial-gradient(circle, var(--nb-aura-1) 0%, transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-40 right-1/4 h-80 w-80 rounded-full nb-aura-drift-alt"
        style={{
          background: 'radial-gradient(circle, var(--nb-aura-2) 0%, transparent 70%)',
        }}
      />

      {/* Primary Hero Section — Redesigned Split Launch Stage + Frosted Action Dock */}
      <section className="relative z-10 pt-7 pb-12 sm:pt-10 sm:pb-16 lg:pt-12 lg:pb-18">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 xl:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-12">
            {/* Left Hero Content */}
            <div className="relative z-20 lg:col-span-7 flex flex-col items-start text-left">
              <ScrollReveal
                direction="down"
                distance={24}
                delay={0.03}
                enabled={launchReady}
                immediate
                className="mb-3"
              >
                <p className="inline-flex items-center gap-2 rounded-full bg-white/85 backdrop-blur-md px-3 sm:px-4 py-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-[0.11em] sm:tracking-[0.16em] text-[#4F46E5] border border-slate-200/85 shadow-xs whitespace-nowrap">
                  <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                    <span className="nb-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#6366F1]" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#4F46E5]" />
                  </span>
                  Government Engineering College Barmer
                </p>
              </ScrollReveal>

              {/* Solid 3D Black NoteBase with Continuous Scroll-Scrubbed 8-Direction Letter Flight */}
              <div className="w-full">
                <Text3D
                  text="NoteBase"
                  align="left"
                  launchReady={launchReady}
                  scatterLetters
                  scrollScrub
                  eager
                  onReady={handleText3DReady}
                  stageClassName="h-[72px] sm:h-[90px] lg:h-[104px]"
                />
              </div>

              <ScatterHeadline
                as="h1"
                segments={[
                  { text: 'Your Academic World, ' },
                  { text: 'Connected.', className: 'text-[#4F46E5]' },
                ]}
                intensity="section"
                delay={0.05}
                enabled={launchReady}
                immediate
                wrapperClassName="mt-3 sm:mt-4"
                className="font-display text-2xl sm:text-[32px] lg:text-[34px] font-extrabold tracking-[-0.025em] leading-[1.18] text-[#0F172A]"
              />

              <ScrollReveal
                direction="right"
                distance={32}
                delay={0.09}
                enabled={launchReady}
                immediate
                className="mt-3.5 max-w-xl"
              >
                <p className="text-[15.5px] sm:text-[17px] leading-[1.68] text-[#334155]">
                  Notes, previous year papers, lab manuals, and topic-wise lectures for{' '}
                  <strong className="font-semibold text-[#0F172A]">GEC Barmer (gecbmr)</strong> —
                  organized by semester, 100% free, and built to work offline with zero login.
                </p>
              </ScrollReveal>

              {/* Unified Frosted Launch Dock — Actions + Academic Snapshot Together */}
              <ScrollReveal
                direction="up"
                distance={24}
                delay={0.11}
                enabled={launchReady}
                immediate
                className="mt-7 relative z-30 w-full max-w-2xl"
              >
                <div className="rounded-3xl bg-white/85 backdrop-blur-xl border border-slate-200/85 shadow-[0_22px_54px_-24px_rgba(15,23,42,0.18)] overflow-hidden divide-y divide-slate-200/80">
                  {/* Top Row: Primary Download Actions & Web Portals */}
                  <div className="p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                      <Button3D
                        onClick={onOpenAndroidDownload}
                        rounded="2xl"
                        oscillateOnEnter
                        oscillateDelay={0.32}
                        launchReady={launchReady}
                        fullWidthMobile
                        className="px-5 py-3.5 text-sm sm:text-[15px]"
                      >
                        <Smartphone className="h-4 w-4 sm:h-5 sm:w-5 stroke-[2.2]" />
                        Download for Android
                      </Button3D>

                      <Button3D
                        onClick={onOpenWindowsDownload}
                        rounded="2xl"
                        oscillateOnEnter
                        oscillateDelay={0.42}
                        launchReady={launchReady}
                        backLabel="NoteBase EXE"
                        fullWidthMobile
                        className="px-5 py-3.5 text-sm sm:text-[15px]"
                      >
                        <Monitor className="h-4 w-4 sm:h-5 sm:w-5 stroke-[2.2]" />
                        Download for Windows
                      </Button3D>

                      <button
                        type="button"
                        onClick={onOpenPortals}
                        className="group nb-btn-sheen inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-[#EFF6FF] px-4 py-3.5 text-sm sm:text-[15px] font-semibold text-[#0F172A] border border-slate-200/85 transition-all duration-200 hover:border-indigo-200 hover:bg-indigo-50/60 hover:text-[#4F46E5] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ExternalLink className="h-4 w-4 stroke-[2.2] text-[#2563EB] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        Portal Links
                      </button>
                    </div>
                  </div>

                  {/* Bottom Row: Sleek 3-Column Academic Spec Snapshot */}
                  <div className="grid grid-cols-3 divide-x divide-slate-200/80 tabular-nums">
                    <div className="group px-3.5 py-3 sm:px-5 sm:py-3.5 transition-colors duration-200 hover:bg-indigo-50/60">
                      <p className="font-display text-[15px] sm:text-lg font-extrabold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors">
                        8 Sems
                      </p>
                      <p className="mt-0.5 text-[10.5px] sm:text-xs font-medium text-slate-500">
                        1st–4th Year
                      </p>
                    </div>
                    <div className="group px-3.5 py-3 sm:px-5 sm:py-3.5 transition-colors duration-200 hover:bg-indigo-50/60">
                      <p className="font-display text-[15px] sm:text-lg font-extrabold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors">
                        7 Branches
                      </p>
                      <p className="mt-0.5 text-[10.5px] sm:text-xs font-medium text-slate-500">
                        + 1st Yr Groups
                      </p>
                    </div>
                    <div className="group px-3.5 py-3 sm:px-5 sm:py-3.5 transition-colors duration-200 hover:bg-indigo-50/60">
                      <p className="font-display text-[15px] sm:text-lg font-extrabold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors">
                        100% Free
                      </p>
                      <p className="mt-0.5 text-[10.5px] sm:text-xs font-medium text-slate-500">
                        Offline · Ad-Free
                      </p>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            </div>

            {/* Right Interactive 3D Pixel Phone on Framed Radial Stage */}
            <div className="relative z-10 lg:col-span-5 flex justify-center lg:justify-end">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 m-auto h-[340px] w-[340px] sm:h-[430px] sm:w-[430px] rounded-full border border-slate-200/70 bg-white/85 opacity-30 blur-[2px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 m-auto h-[360px] w-[360px] sm:h-[440px] sm:w-[440px] rounded-full nb-aura-drift"
                style={{
                  background: 'radial-gradient(circle, var(--nb-aura-1) 0%, transparent 70%)',
                }}
              />
              <PhoneMockup
                launchReady={launchReady}
                scrollScrub
                allow3D={mobile3DReady}
                onReady={handlePhone3DReady}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Connected 3-Step Horizontal Stepper Band */}
      <section className="nb-live-band relative z-10 py-14 sm:py-16 lg:py-20 border-t border-slate-200/70">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 xl:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <ScrollReveal
                direction="down"
                distance={20}
                delay={0.02}
                enabled={launchReady}
              >
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
                  How It Works
                </p>
              </ScrollReveal>
              <ScrollReveal
                direction="up"
                distance={20}
                delay={0.04}
                enabled={launchReady}
                className="mt-2"
              >
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
                  From syllabus to revision in three steps
                </h2>
              </ScrollReveal>
            </div>

            <ScrollReveal
              direction="left"
              distance={24}
              delay={0.08}
              enabled={launchReady}
              className="self-start sm:self-auto"
            >
              <button
                type="button"
                onClick={() => onNavigate('features')}
                className="group inline-flex items-center gap-2 rounded-full bg-white/85 backdrop-blur-md border border-slate-200/85 px-4 py-2 text-xs sm:text-sm font-semibold text-[#0F172A] shadow-2xs transition-all duration-200 hover:border-indigo-200 hover:text-[#4F46E5] cursor-pointer"
              >
                <span>See all features</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </ScrollReveal>
          </div>

          <div className="mt-8 rounded-3xl bg-white/85 backdrop-blur-xl border border-slate-200/85 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.15)] p-6 sm:p-8 lg:p-10">
            <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-9">
              {/* Desktop horizontal connector line bridging step badges */}
              <div
                aria-hidden="true"
                className="pointer-events-none hidden md:block absolute top-6 left-12 right-12 h-px bg-gradient-to-r from-indigo-200/80 via-slate-200/80 to-indigo-200/80"
              />

              {WORKFLOW_STEPS.map(({ number, title, description, icon: Icon }, idx) => (
                <ScrollReveal
                  key={number}
                  direction="up"
                  distance={22}
                  delay={idx * 0.06}
                  duration={0.48}
                  enabled={launchReady}
                  className="relative"
                >
                  <article className="group flex flex-col items-start">
                    <div className="relative z-10 flex items-center gap-3 pr-4 bg-transparent">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] border border-slate-200/80 text-[#2563EB] shadow-2xs transition-all duration-300 group-hover:bg-[#0F172A] group-hover:text-white group-hover:scale-105">
                        <Icon className="h-5 w-5 stroke-[2]" />
                      </span>
                      <span className="inline-flex items-center rounded-full bg-white px-2.5 py-1 font-display text-[11px] font-extrabold tracking-[0.16em] text-[#4F46E5] border border-slate-200/85 shadow-2xs tabular-nums">
                        STEP {number}
                      </span>
                    </div>

                    <h3 className="mt-5 font-display text-[18px] font-bold tracking-[-0.015em] text-[#0F172A] group-hover:text-[#4F46E5] transition-colors duration-200">
                      {title}
                    </h3>
                    <p className="mt-2 text-[14.5px] leading-[1.68] text-[#334155]">
                      {description}
                    </p>
                  </article>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
