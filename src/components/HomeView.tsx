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

      {/* Primary Hero Section — Every Sub-Part Is Continuously Scroll-Scrubbed */}
      <section className="relative z-10 pt-8 pb-12 sm:pt-12 sm:pb-16 lg:pt-14 lg:pb-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 xl:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-10">
            {/* Left Hero Content */}
            <div className="relative z-20 lg:col-span-7 flex flex-col items-start text-left">
              <ScrollReveal
                direction="down"
                distance={32}
                delay={0.04}
                enabled={launchReady}
                immediate
                className="mb-2"
              >
                <p className="inline-flex items-center gap-2 rounded-full bg-white/85 px-3.5 py-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-[0.16em] text-[#4F46E5] border border-slate-200/80 shadow-xs">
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
                  stageClassName="h-[74px] sm:h-[92px] lg:h-[104px]"
                />
              </div>

              <ScatterHeadline
                as="p"
                segments={[{ text: 'Your Academic World, Connected' }]}
                intensity="section"
                delay={0.05}
                enabled={launchReady}
                immediate
                wrapperClassName="mt-4"
                className="font-display text-2xl sm:text-[30px] font-bold tracking-[-0.02em] text-[#334155]"
              />

              <ScrollReveal
                direction="right"
                distance={38}
                delay={0.1}
                enabled={launchReady}
                immediate
                className="mt-4 max-w-xl"
              >
                <p className="text-base sm:text-[17px] leading-relaxed text-[#475569]">
                  From your first semester to your final year at GEC Barmer (gecbmr), find
                  all your academic resources in one place. No login, no hassle — just
                  learning.
                </p>
              </ScrollReveal>

              {/* Primary 3D Download APK (Oscillates on Viewport Entry, Then Settles Stable) & Secondary Actions */}
              <ScrollReveal
                direction="scale"
                distance={44}
                delay={0.12}
                enabled={launchReady}
                immediate
                className="mt-8 relative z-30"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <Button3D
                    onClick={onOpenAndroidDownload}
                    rounded="2xl"
                    oscillateOnEnter
                    oscillateDelay={0.32}
                    launchReady={launchReady}
                    className="px-5 py-3.5 text-sm sm:text-base"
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
                    className="px-5 py-3.5 text-sm sm:text-base"
                  >
                    <Monitor className="h-4 w-4 sm:h-5 sm:w-5 stroke-[2.2]" />
                    Download for Windows
                  </Button3D>

                  <button
                    type="button"
                    onClick={onOpenPortals}
                    className="group nb-btn-sheen inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3.5 text-sm sm:text-base font-semibold text-[#0F172A] border border-slate-200/90 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.12),0_3px_0_0_#E2E8F0] transition-all duration-200 hover:border-indigo-200 hover:bg-slate-50/90 hover:-translate-y-0.5 hover:shadow-[0_14px_26px_-10px_rgba(79,70,229,0.18),0_3px_0_0_#CBD5E1] active:translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ExternalLink className="h-4 w-4 stroke-[2.2] text-[#0F172A] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    Portal Links
                  </button>
                </div>
              </ScrollReveal>

              {/* Architectural 3-Column Metric Cards — Each Metric Scrubs Independently */}
              <div className="mt-9 w-full max-w-xl grid grid-cols-3 gap-2.5 sm:gap-3.5 tabular-nums">
                <ScrollReveal
                  direction="right"
                  distance={34}
                  delay={0.03}
                  enabled={launchReady}
                  immediate
                >
                  <div className="group nb-card-sheen h-full rounded-2xl bg-white/85 border border-slate-200/80 px-3 py-3 sm:px-4 sm:py-3.5 shadow-[0_8px_20px_-14px_rgba(15,23,42,0.14)] transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200">
                    <p className="relative z-10 font-display text-[15px] sm:text-xl font-extrabold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors">
                      8 Sems
                    </p>
                    <p className="relative z-10 mt-0.5 text-[11px] sm:text-xs text-slate-500">
                      1st to 4th Year
                    </p>
                  </div>
                </ScrollReveal>
                <ScrollReveal
                  direction="up"
                  distance={34}
                  delay={0.09}
                  enabled={launchReady}
                  immediate
                >
                  <div className="group nb-card-sheen h-full rounded-2xl bg-white/85 border border-slate-200/80 px-3 py-3 sm:px-4 sm:py-3.5 shadow-[0_8px_20px_-14px_rgba(15,23,42,0.14)] transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200">
                    <p className="relative z-10 font-display text-[15px] sm:text-xl font-extrabold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors">
                      7 Branches
                    </p>
                    <p className="relative z-10 mt-0.5 text-[11px] sm:text-xs text-slate-500">
                      + 1st Yr Groups
                    </p>
                  </div>
                </ScrollReveal>
                <ScrollReveal
                  direction="left"
                  distance={34}
                  delay={0.15}
                  enabled={launchReady}
                  immediate
                >
                  <div className="group nb-card-sheen h-full rounded-2xl bg-white/85 border border-slate-200/80 px-3 py-3 sm:px-4 sm:py-3.5 shadow-[0_8px_20px_-14px_rgba(15,23,42,0.14)] transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200">
                    <p className="relative z-10 font-display text-[15px] sm:text-xl font-extrabold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors">
                      100% Free
                    </p>
                    <p className="relative z-10 mt-0.5 text-[11px] sm:text-xs text-slate-500">
                      Offline &amp; Ad-Free
                    </p>
                  </div>
                </ScrollReveal>
              </div>
            </div>

            {/* Right Interactive 3D Pixel Phone with Continuous Scroll-Scrubbing & Theme Spotlight */}
            <div className="relative z-10 lg:col-span-5 flex justify-center lg:justify-end">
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

      {/* Editorial 3-Step Product Showcase Band */}
      <section className="nb-live-band relative z-10 py-14 sm:py-18 lg:py-20 border-t border-slate-200/70">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 xl:px-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <ScrollReveal
                  direction="down"
                  distance={22}
                  delay={0.02}
                  enabled={launchReady}
                >
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
                    Simple Workflow
                  </p>
                </ScrollReveal>
                <ScatterHeadline
                  as="h2"
                  segments={[{ text: 'From syllabus to revision in three steps' }]}
                  intensity="section"
                  delay={0.04}
                  enabled={launchReady}
                  wrapperClassName="mt-2"
                  className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]"
                />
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
                  className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] hover:text-[#4F46E5] transition-colors cursor-pointer"
                >
                  <span>See all features</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </ScrollReveal>
            </div>

          <div className="mt-9 grid grid-cols-1 md:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map(({ number, title, description, icon: Icon }, idx) => (
              <ScrollReveal
                key={number}
                direction={idx === 0 ? 'tilt-left' : idx === 2 ? 'tilt-right' : 'up'}
                distance={36}
                delay={idx * 0.08}
                duration={0.62}
                enabled={launchReady}
                className="h-full"
              >
                <div className="group nb-card-sheen relative h-full rounded-3xl bg-[#FBFAFE] p-7 border border-slate-200/80 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.16)] transition-all duration-300 hover:-translate-y-1.5 hover:bg-white hover:border-indigo-200 hover:shadow-[0_22px_38px_-18px_rgba(79,70,229,0.22)]">
                  <span
                    aria-hidden="true"
                    style={{
                      background: 'linear-gradient(90deg, var(--nb-accent), var(--nb-accent-2))',
                    }}
                    className="pointer-events-none absolute top-0 inset-x-7 h-[2.5px] rounded-full origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100"
                  />
                  <div className="relative z-10 flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white border border-slate-200/80 text-[#0F172A] shadow-2xs transition-all duration-300 group-hover:bg-[#0F172A] group-hover:text-white group-hover:border-[#0F172A] group-hover:scale-110 group-hover:-rotate-6">
                      <Icon className="h-5 w-5 stroke-[2]" />
                    </div>
                    <span className="inline-flex items-center rounded-full bg-slate-100/80 px-2.5 py-1 font-display text-[11px] font-extrabold tracking-widest text-slate-500 border border-slate-200/70 group-hover:text-[#4F46E5] group-hover:scale-105 transition-all duration-200 tabular-nums">
                      {number}
                    </span>
                  </div>

                  <h3 className="relative z-10 mt-6 font-display text-lg font-bold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors duration-200">
                    {title}
                  </h3>
                  <p className="relative z-10 mt-2 text-sm leading-relaxed text-[#475569]">
                    {description}
                  </p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
