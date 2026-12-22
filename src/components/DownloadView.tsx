import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Download,
  HelpCircle,
  Info,
  Monitor,
  Shield,
  Smartphone,
  WifiOff,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  DownloadModalTarget,
  INSTALLATION_STEPS,
  NOTEBASE_CONFIG,
} from '../config/notebaseConfig';
import { clamp01, useNearViewport, useScrollScrubRef } from '../hooks/usePartScrollProgress';
import { useLatestApkManifest } from '../hooks/useLatestApkManifest';
import { Button3D } from './Button3D';
import { ScatterHeadline } from './ScatterHeadline';
import { ScrollReveal } from './ScrollReveal';
import { Text3D } from './Text3D';

const StudyStack3D = lazy(() =>
  import('./StudyStack3D').then((mod) => ({ default: mod.StudyStack3D })),
);

interface DownloadViewProps {
  launchReady?: boolean;
  asSection?: boolean;
  onOpenDownload: (target?: DownloadModalTarget) => void;
}

const HIGHLIGHTS = [
  { label: 'Built-In PDF Reader', icon: Smartphone },
  { label: 'Works Offline', icon: WifiOff },
  { label: 'No Login · Ad-Free', icon: Shield },
  { label: 'Fast & Lightweight', icon: Zap },
];

const DOWNLOAD_FAQS = [
  {
    q: 'Is NoteBase free and safe to install?',
    a: 'Yes, 100% free, ad-free, and requires no login. Official Student and Coordinator APK/EXE installers are served directly over HTTPS.',
  },
  {
    q: 'Do downloaded notes & PYQs work offline?',
    a: 'Yes! Once opened or downloaded inside the app, your PDFs stay saved on your device so you can revise anytime without internet.',
  },
  {
    q: 'Student vs Coordinator app — what is the difference?',
    a: 'Student app is built for reading Notes, PYQs, Lab Manuals, and Lectures. Coordinator app lets authorized coordinators upload and manage subject resources.',
  },
  {
    q: 'How can I request missing notes or report an issue?',
    a: 'You can send a note request right from the app menu or reach out directly via the contact details in the About section.',
  },
] as const;

const TILE_SCATTER: readonly { x: number; y: number; rot: number }[] = [
  { x: -105, y: -56, rot: -16 },
  { x: -38, y: 66, rot: 13 },
  { x: 38, y: -64, rot: -13 },
  { x: 105, y: 56, rot: 16 },
];

function HighlightTile({
  label,
  Icon,
  index,
  launchReady,
}: {
  label: string;
  Icon: typeof Smartphone;
  index: number;
  launchReady: boolean;
}) {
  const triggerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const sc = TILE_SCATTER[index % TILE_SCATTER.length];

  useScrollScrubRef(
    triggerRef,
    { enabled: launchReady, stagger: index * 0.045 },
    (p, exitSide) => {
      const inner = innerRef.current;
      if (!inner) return;
      const eased = 1 - Math.pow(1 - clamp01(p), 3);
      const scatter = 1 - eased;

      if (scatter < 0.001) {
        inner.style.transform = 'none';
        inner.style.opacity = '1';
        return;
      }

      const tx = sc.x * scatter;
      const ty = (sc.y + (exitSide === 'top' ? -36 : 36)) * scatter;
      const rot = sc.rot * scatter;
      const scale = 1 - 0.3 * scatter;
      const opacity = clamp01(p / 0.44);

      inner.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
      inner.style.opacity = opacity.toFixed(3);
    },
  );

  return (
    <div ref={triggerRef}>
      <div
        ref={innerRef}
        className="group nb-card-sheen flex flex-col items-center text-center gap-2.5 rounded-2xl bg-white border border-slate-200/80 px-3 py-4 shadow-[0_8px_18px_-12px_rgba(15,23,42,0.14)] opacity-0 will-change-transform transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-[0_14px_26px_-14px_rgba(79,70,229,0.22)]"
      >
        <div className="relative z-10 flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] transition-all duration-200 group-hover:bg-[#0F172A] group-hover:text-white group-hover:scale-110 group-hover:-rotate-3">
          <Icon className="h-5 w-5 stroke-[2]" />
        </div>
        <span className="relative z-10 text-xs font-semibold text-[#0F172A] leading-snug">
          {label}
        </span>
      </div>
    </div>
  );
}

export function DownloadView({
  launchReady = true,
  asSection = false,
  onOpenDownload,
}: DownloadViewProps) {
  const stepsRef = useRef<HTMLDivElement>(null);
  const stackStageRef = useRef<HTMLDivElement>(null);
  const stackNearViewport = useNearViewport(stackStageRef, '500px 0px');
  const highlightTimerRef = useRef<number | null>(null);
  const [highlightSteps, setHighlightSteps] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const { manifest } = useLatestApkManifest();
  const liveFileSize = manifest?.student?.sizeLabel ?? NOTEBASE_CONFIG.fileSize;
  const liveVersion = manifest?.student?.version ?? NOTEBASE_CONFIG.version;

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const handleHowToInstall = () => {
    setHighlightSteps(true);
    stepsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightSteps(false);
      highlightTimerRef.current = null;
    }, 1400);
  };

  return (
    <section className="relative overflow-x-clip pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[540px] surface-grid [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_40%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full nb-aura-drift"
        style={{
          background: 'radial-gradient(circle, var(--nb-aura-1) 0%, transparent 70%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-8">
          <div className="lg:col-span-7 flex flex-col items-start text-left">
            <ScrollReveal
              direction="down"
              distance={30}
              delay={0.03}
              enabled={launchReady}
            >
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                Android App · Free Download
              </p>
            </ScrollReveal>

            <div className="mt-2 w-full">
              <Text3D
                text="Get the NoteBase App"
                lines={['Get the', 'NoteBase App']}
                align="left"
                headingLevel={asSection ? 'h2' : 'h1'}
                launchReady={launchReady}
                scatterLetters
                scrollScrub
                stageClassName="h-[104px] sm:h-[128px] lg:h-[144px]"
              />
            </div>

            <ScrollReveal
              direction="right"
              distance={38}
              delay={0.07}
              enabled={launchReady}
              className="mt-3 max-w-lg"
            >
              <p className="text-base sm:text-lg leading-relaxed text-[#475569]">
                Download the latest version of NoteBase for Android and carry your notes,
                PYQs, lab manuals, and lectures anywhere — even offline.
              </p>
            </ScrollReveal>

            {/* 4 Key Architectural Highlight Tiles — Continuously Scroll-Scrubbed */}
            <div className="mt-7 grid grid-cols-2 sm:grid-cols-4 gap-3.5 w-full max-w-xl">
              {HIGHLIGHTS.map(({ label, icon: Icon }, idx) => (
                <HighlightTile
                  key={label}
                  label={label}
                  Icon={Icon}
                  index={idx}
                  launchReady={launchReady}
                />
              ))}
            </div>

            {/* Action Buttons */}
            <ScrollReveal
              direction="scale"
              distance={38}
              delay={0.09}
              enabled={launchReady}
              className="mt-8"
            >
              <div className="flex flex-wrap items-center gap-3 sm:gap-3.5">
                <Button3D
                  onClick={() => onOpenDownload('student')}
                  rounded="full"
                  oscillateOnEnter
                  oscillateDelay={0.24}
                  launchReady={launchReady}
                  className="px-5 py-3 sm:px-6 sm:py-3.5 text-sm sm:text-base tabular-nums"
                >
                  <Download className="h-4 w-4 sm:h-5 sm:w-5 stroke-[2.2]" />
                  Student APK
                </Button3D>

                <Button3D
                  onClick={() => onOpenDownload('coordinator')}
                  rounded="full"
                  oscillateOnEnter
                  oscillateDelay={0.34}
                  launchReady={launchReady}
                  className="px-5 py-3 sm:px-6 sm:py-3.5 text-sm sm:text-base tabular-nums"
                >
                  <Download className="h-4 w-4 sm:h-5 sm:w-5 stroke-[2.2]" />
                  Coordinator APK
                </Button3D>

                <button
                  type="button"
                  onClick={() => onOpenDownload('windows-student')}
                  className="group nb-btn-sheen inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 sm:px-6 sm:py-3.5 text-sm sm:text-base font-semibold text-[#0F172A] border border-slate-200 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.12),0_3px_0_0_#E2E8F0] transition-all duration-200 hover:border-indigo-200 hover:bg-slate-50/90 hover:-translate-y-0.5 hover:shadow-[0_14px_26px_-10px_rgba(79,70,229,0.18),0_3px_0_0_#CBD5E1] active:translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Monitor className="h-4 w-4 text-[#0F172A] transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3" />
                  Student EXE
                </button>

                <button
                  type="button"
                  onClick={() => onOpenDownload('windows-coordinator')}
                  className="group nb-btn-sheen inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 sm:px-6 sm:py-3.5 text-sm sm:text-base font-semibold text-[#0F172A] border border-slate-200 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.12),0_3px_0_0_#E2E8F0] transition-all duration-200 hover:border-indigo-200 hover:bg-slate-50/90 hover:-translate-y-0.5 hover:shadow-[0_14px_26px_-10px_rgba(79,70,229,0.18),0_3px_0_0_#CBD5E1] active:translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Monitor className="h-4 w-4 text-[#0F172A] transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3" />
                  Coordinator EXE
                </button>

                <button
                  type="button"
                  onClick={handleHowToInstall}
                  className="group nb-btn-sheen inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 sm:px-6 sm:py-3.5 text-sm sm:text-base font-semibold text-[#0F172A] border border-slate-200 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.12),0_3px_0_0_#E2E8F0] transition-all duration-200 hover:border-indigo-200 hover:bg-slate-50/90 hover:-translate-y-0.5 hover:shadow-[0_14px_26px_-10px_rgba(79,70,229,0.18),0_3px_0_0_#CBD5E1] active:translate-y-0.5 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Info className="h-4 w-4 text-[#0F172A] transition-transform duration-200 group-hover:scale-110 group-hover:rotate-12" />
                  How to Install?
                </button>
              </div>
            </ScrollReveal>

            {/* Clean unboxed spec line */}
            <ScrollReveal
              direction="up"
              distance={26}
              delay={0.11}
              enabled={launchReady}
              className="mt-4"
            >
              <div className="flex flex-wrap items-center gap-3 text-sm text-[#475569] tabular-nums">
                <span>Version: {liveVersion}</span>
                <span aria-hidden="true" className="text-slate-300">
                  |
                </span>
                <span>File Size: {liveFileSize}</span>
                <span aria-hidden="true" className="text-slate-300">
                  |
                </span>
                <span>{NOTEBASE_CONFIG.minAndroid}</span>
              </div>
            </ScrollReveal>
          </div>

          {/* Right Interactive 3D Study Book Stack & Graduation Cap with Real-Time Scroll-Scrubbing */}
          <div ref={stackStageRef} className="lg:col-span-5 flex justify-center lg:justify-end">
            {stackNearViewport ? (
              <Suspense fallback={<div className="h-[340px] sm:h-[380px] w-full" />}>
                <StudyStack3D launchReady={launchReady} scrollScrub />
              </Suspense>
            ) : (
              <div className="h-[340px] sm:h-[380px] w-full" />
            )}
          </div>
        </div>

        {/* Clean 3-Step Installation Strip — Header & Each Step Scroll-Scrub Independently */}
        <div ref={stepsRef} className="mt-12">
          <div
            className={`rounded-3xl bg-white border transition-all duration-300 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14),0_4px_0_0_#F1F5F9] overflow-hidden ${
              highlightSteps
                ? 'border-[#111827] ring-4 ring-slate-200'
                : 'border-slate-200/85'
            }`}
          >
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center">
              <div className="bg-white border-b lg:border-b-0 lg:border-r border-slate-200/80 shrink-0">
                <div className="flex items-center gap-3.5 px-6 py-5 lg:py-7 lg:pr-8 text-[#0F172A]">
                  <ScrollReveal
                    direction="scale"
                    distance={24}
                    enabled={launchReady}
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                      <Info className="h-4 w-4" />
                    </div>
                  </ScrollReveal>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#2563EB]">
                      Quick Guide
                    </p>
                    <ScatterHeadline
                      as="h2"
                      segments={[{ text: 'Installation Steps' }]}
                      intensity="compact"
                      enabled={launchReady}
                      className="font-display text-base font-bold text-[#0F172A] whitespace-nowrap"
                    />
                  </div>
                </div>
              </div>

              <div className="flex-1 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                {INSTALLATION_STEPS.map((item, idx) => (
                  <ScrollReveal
                    key={item.step}
                    direction={idx === 0 ? 'right' : idx === 2 ? 'left' : 'up'}
                    distance={34}
                    delay={idx * 0.06}
                    enabled={launchReady}
                  >
                    <div className="group flex items-center justify-between px-5 lg:px-6 py-5 transition-colors duration-200 hover:bg-slate-50/70">
                      <div className="flex items-start gap-3.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#111827] text-xs font-bold text-white tabular-nums shadow-xs transition-all duration-200 group-hover:scale-110 group-hover:bg-[#4F46E5]">
                          {item.step}
                        </span>
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-[#0F172A]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#475569] leading-relaxed">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>

                      {idx < INSTALLATION_STEPS.length - 1 && (
                        <div
                          aria-hidden="true"
                          className="hidden md:flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 ml-2 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[#4F46E5]"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </div>
                  </ScrollReveal>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Quick Student FAQ Accordion */}
        <ScrollReveal
          direction="up"
          distance={30}
          delay={0.06}
          enabled={launchReady}
          className="mt-8"
        >
          <div className="rounded-3xl bg-white border border-slate-200/85 p-6 sm:p-8 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14),0_4px_0_0_#F1F5F9]">
            <div className="flex items-center gap-3 mb-5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                <HelpCircle className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#2563EB]">
                  Quick Answers
                </p>
                <h3 className="font-display text-base font-bold text-[#0F172A]">
                  Frequently Asked Questions
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DOWNLOAD_FAQS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-2xl bg-[#FBFAFE] border border-slate-200/80 overflow-hidden transition-colors hover:border-indigo-200"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer"
                    >
                      <span className="font-display text-xs sm:text-sm font-bold text-[#0F172A]">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#4F46E5]' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <p className="px-4 pb-3.5 text-xs leading-relaxed text-[#475569]">
                            {item.a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
