import { useRef, useState } from 'react';
import {
  BookOpen,
  CloudUpload,
  ExternalLink,
  FileText,
  Layers,
  Shield,
  WifiOff,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ENGINEERING_BRANCHES,
  FEATURES_LIST,
  FIRST_YEAR_GROUPS,
  FeatureItem,
  NOTEBASE_CONFIG,
  PLATFORM_SPECS,
} from '../config/notebaseConfig';
import { clamp01, useNearViewport, useScrollScrubRef } from '../hooks/usePartScrollProgress';
import { NoteBaseIcon3D } from './NoteBaseIcon3D';
import { ScatterHeadline } from './ScatterHeadline';
import { ScrollReveal } from './ScrollReveal';
import { Text3D } from './Text3D';
import { Tilt3DCard } from './Tilt3DCard';

interface FeaturesViewProps {
  launchReady?: boolean;
  asSection?: boolean;
}

function FeatureIcon({ iconKey }: { iconKey: FeatureItem['iconKey'] }) {
  const iconClass = 'h-5 w-5 stroke-[2]';
  switch (iconKey) {
    case 'notes':
      return <BookOpen className={iconClass} />;
    case 'pyqs':
      return <FileText className={iconClass} />;
    case 'syllabus':
      return <Layers className={iconClass} />;
    case 'resources':
      return <CloudUpload className={iconClass} />;
    case 'offline':
      return <WifiOff className={iconClass} />;
    case 'safe':
      return <Shield className={iconClass} />;
  }
}

function FeatureCardItem({
  feature,
  index,
  launchReady,
}: {
  feature: FeatureItem;
  index: number;
  launchReady: boolean;
}) {
  const cardTriggerRef = useRef<HTMLDivElement>(null);
  const cardInnerRef = useRef<HTMLDivElement>(null);
  const col = index % 3;

  useScrollScrubRef(
    cardTriggerRef,
    { enabled: launchReady, stagger: col * 0.06 },
    (p, exitSide) => {
      const inner = cardInnerRef.current;
      if (!inner) return;
      const eased = 1 - Math.pow(1 - clamp01(p), 3);
      const scatter = 1 - eased;

      if (scatter < 0.001) {
        inner.style.transform = 'none';
        inner.style.opacity = '1';
        return;
      }

      const tx = (col === 0 ? -115 : col === 2 ? 115 : 0) * scatter;
      const ty = (exitSide === 'top' ? -78 : 78) * scatter;
      const rotZ =
        (col === 0
          ? exitSide === 'top'
            ? -14
            : -10
          : col === 2
            ? exitSide === 'top'
              ? 14
              : 10
            : exitSide === 'top'
              ? -5
              : 5) * scatter;
      const rotX = (exitSide === 'top' ? -18 : 18) * scatter;
      const scale = 1 - 0.28 * scatter;
      const opacity = clamp01(p / 0.44);

      inner.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotateX(${rotX.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg)`;
      inner.style.opacity = opacity.toFixed(3);
    },
  );

  return (
    <div ref={cardTriggerRef} className="h-full">
      <div
        ref={cardInnerRef}
        className="h-full opacity-0 will-change-transform"
      >
        <Tilt3DCard
          maxTilt={9}
          className="group relative h-full flex flex-col justify-between rounded-3xl bg-white p-7 border border-slate-200/85 shadow-[0_14px_30px_-16px_rgba(15,23,42,0.14),0_4px_0_0_#F1F5F9] transition-all duration-300 hover:-translate-y-1.5 hover:border-blue-200 hover:shadow-[0_26px_44px_-16px_rgba(37,99,235,0.2),0_4px_0_0_#DBEAFE]"
        >
          {/* Subtle diagonal light sweep clipped inside its own layer so card preserve-3d stays active */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
          >
            <span className="block h-full w-full -translate-x-full bg-gradient-to-r from-transparent via-blue-50/75 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            <span
              style={{
                background: 'linear-gradient(90deg, var(--nb-accent), var(--nb-accent-2))',
              }}
              className="absolute top-0 inset-x-7 h-[2.5px] rounded-full origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100"
            />
          </span>

          <div className="relative z-10">
            <div
              style={{ transform: 'translateZ(20px)' }}
              className="flex items-center justify-between"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#2563EB] transition-all duration-300 group-hover:bg-[#0F172A] group-hover:text-white group-hover:scale-110 group-hover:-rotate-3">
                <FeatureIcon iconKey={feature.iconKey} />
              </div>
              <span className="font-display text-xs font-extrabold tracking-widest text-slate-300 group-hover:text-[#2563EB] transition-colors duration-200 tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
            </div>

            <div style={{ transform: 'translateZ(14px)' }} className="mt-6">
              <h3 className="font-display text-[18px] font-bold tracking-[-0.015em] text-[#0F172A] group-hover:text-[#2563EB] transition-colors duration-200">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                {feature.description}
              </p>
            </div>
          </div>
        </Tilt3DCard>
      </div>
    </div>
  );
}

export function FeaturesView({
  launchReady = true,
  asSection = false,
}: FeaturesViewProps) {
  const dividerRef = useRef<HTMLDivElement>(null);
  const dividerLineRef = useRef<HTMLDivElement>(null);
  const iconStageRef = useRef<HTMLDivElement>(null);
  const iconNearViewport = useNearViewport(iconStageRef, '500px 0px');
  const [selectedTrack, setSelectedTrack] = useState<string>(ENGINEERING_BRANCHES[0]);
  const isFirstYear = (FIRST_YEAR_GROUPS as readonly string[]).includes(selectedTrack);

  const renderTrackChip = (name: string) => {
    const active = selectedTrack === name;
    return (
      <button
        key={name}
        type="button"
        aria-pressed={active}
        onClick={() => setSelectedTrack(name)}
        className={`inline-flex items-center rounded-xl px-3 py-1.5 text-xs font-semibold border shadow-2xs transition-all duration-200 cursor-pointer hover:-translate-y-0.5 active:scale-[0.97] ${
          active
            ? 'bg-[#111827] text-white border-[#111827] shadow-sm'
            : 'bg-[#FBFAFE] text-[#0F172A] border-slate-200/85 hover:border-indigo-200 hover:bg-indigo-50/60 hover:text-[#4F46E5]'
        }`}
      >
        {name}
      </button>
    );
  };

  useScrollScrubRef(dividerRef, { enabled: launchReady }, (p) => {
    const line = dividerLineRef.current;
    if (!line) return;
    const eased = 1 - Math.pow(1 - clamp01(p), 3);
    line.style.transform = `scaleX(${eased.toFixed(3)})`;
    line.style.opacity = clamp01(p / 0.4).toFixed(3);
  });

  return (
    <section className="relative overflow-x-clip pt-12 pb-16 sm:pt-16 sm:pb-20 lg:pt-18 lg:pb-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] surface-grid [mask-image:radial-gradient(ellipse_75%_65%_at_50%_15%,#000_40%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full nb-aura-drift"
        style={{
          background: 'radial-gradient(circle, var(--nb-aura-1) 0%, transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full nb-aura-drift-alt"
        style={{
          background: 'radial-gradient(circle, var(--nb-aura-2) 0%, transparent 70%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
        {/* Editorial Split Header: Every Text Block & 3D Sculpted Icon Continuously Scroll-Scrubbed */}
        <div className="mx-auto flex max-w-[960px] flex-col lg:flex-row items-center justify-center gap-5 sm:gap-7 lg:gap-10 xl:gap-12">
          <div className="w-full max-w-[530px] text-center lg:text-left">
            <ScrollReveal
              direction="down"
              distance={30}
              delay={0.03}
              enabled={launchReady}
            >
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0F172A]">
                Platform Features
              </p>
            </ScrollReveal>

            <ScatterHeadline
              as={asSection ? 'h2' : 'h1'}
              segments={[
                { text: 'Everything for Your ' },
                { text: 'Academic Journey', className: 'text-[#4F46E5]' },
              ]}
              intensity="hero"
              delay={0.05}
              enabled={launchReady}
              wrapperClassName="mt-3"
              className="font-display text-3xl sm:text-4xl lg:text-[46px] font-extrabold tracking-[-0.03em] leading-[1.12] text-[#0F172A]"
            />

            <ScrollReveal
              direction="right"
              distance={36}
              delay={0.1}
              enabled={launchReady}
              className="mt-4"
            >
              <p className="mx-auto lg:mx-0 max-w-lg text-base sm:text-lg text-[#475569] leading-relaxed">
                Discover everything you need to make your academic journey easier. Access
                notes, previous year papers, lab manuals, and video lectures — all in one
                simple, organized platform.
              </p>
            </ScrollReveal>

            <ScrollReveal
              direction="scale"
              distance={22}
              delay={0.13}
              enabled={launchReady}
            >
              <div
                aria-hidden="true"
                style={{
                  background: 'linear-gradient(90deg, var(--nb-accent), var(--nb-accent-2), var(--nb-accent))',
                }}
                className="mx-auto lg:mx-0 mt-6 h-1 w-14 rounded-full"
              />
            </ScrollReveal>
          </div>

          {/* Sculpted 3D NoteBase Line Logo (18 flying pieces) + 3D "Note Base" Wordmark */}
          <div ref={iconStageRef} className="shrink-0 flex flex-col items-center justify-center">
            {iconNearViewport ? (
              <NoteBaseIcon3D
                launchReady={launchReady}
                scrollScrub
                className="h-[210px] w-[210px] sm:h-[245px] sm:w-[245px] lg:h-[280px] lg:w-[280px]"
              />
            ) : (
              <div className="h-[210px] w-[210px] sm:h-[245px] sm:w-[245px] lg:h-[280px] lg:w-[280px]" />
            )}
            <div className="-mt-3 sm:-mt-4 w-[215px] sm:w-[250px] lg:w-[280px] overflow-visible">
              <Text3D
                text="Note Base"
                align="center"
                headingLevel="h2"
                launchReady={launchReady}
                scatterLetters
                scrollScrub
                playIntroOnMount
                stageClassName="h-[34px] sm:h-[40px] lg:h-[46px]"
              />
            </div>
          </div>
        </div>

        {/* 3x2 Numbered Interactive 3D Tilt Feature Cards — Each Card Scroll-Scrubs Independently */}
        <div className="mt-8 lg:mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 [perspective:1200px]">
          {FEATURES_LIST.map((feature, index) => (
            <FeatureCardItem
              key={feature.id}
              feature={feature}
              index={index}
              launchReady={launchReady}
            />
          ))}
        </div>

        {/* Clean White Academic Coverage Showcase — Every Spec & Branch Group Scroll-Scrubs Independently */}
        <div className="mt-12 rounded-[32px] bg-white border border-slate-200/85 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.14),0_4px_0_0_#F1F5F9] p-7 sm:p-10 text-[#0F172A]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pb-8">
            {PLATFORM_SPECS.map((spec, idx) => (
              <ScrollReveal
                key={spec.label}
                direction={idx % 2 === 0 ? 'right' : 'left'}
                distance={36}
                delay={idx * 0.05}
                enabled={launchReady}
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  {spec.label}
                </p>
                <p className="mt-1.5 font-display text-[16px] font-bold text-[#0F172A] transition-colors duration-200 hover:text-[#4F46E5] tabular-nums">
                  {spec.value}
                </p>
              </ScrollReveal>
            ))}
          </div>

          {/* Scroll-Scrubbed Horizontal Divider Draw */}
          <div ref={dividerRef} aria-hidden="true">
            <div
              ref={dividerLineRef}
              className="h-px w-full origin-left opacity-0 scale-x-0 bg-gradient-to-r from-slate-200 via-indigo-200/80 to-slate-200 will-change-transform"
            />
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <ScrollReveal
              direction="right"
              distance={40}
              delay={0.05}
              enabled={launchReady}
              className="lg:col-span-4"
            >
              <h3 className="font-display text-sm font-bold text-[#0F172A] uppercase tracking-wider">
                1st Year Groups (Sem 1–2)
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {FIRST_YEAR_GROUPS.map(renderTrackChip)}
              </div>
            </ScrollReveal>

            <ScrollReveal
              direction="left"
              distance={40}
              delay={0.1}
              enabled={launchReady}
              className="lg:col-span-8"
            >
              <h3 className="font-display text-sm font-bold text-[#0F172A] uppercase tracking-wider">
                2nd–4th Year Engineering Branches (Sem 3–8)
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {ENGINEERING_BRANCHES.map(renderTrackChip)}
              </div>
            </ScrollReveal>
          </div>

          {/* Interactive Selected Branch / Group Quick Summary Bar */}
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedTrack}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="mt-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-[#FBFAFE] border border-slate-200/80 px-5 py-4"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4F46E5]">
                  {isFirstYear ? '1st Year Foundation · Sem 1–2' : 'Branch Resources · Sem 3–8'}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                  {selectedTrack} — Notes, PYQs, Lab Manuals &amp; Topic Lectures Ready
                </p>
              </div>
              <a
                href={NOTEBASE_CONFIG.webAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group nb-btn-sheen inline-flex items-center justify-center gap-1.5 self-start sm:self-auto shrink-0 rounded-xl bg-[#111827] px-4 py-2 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <span>Open in Portal</span>
                <ExternalLink className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
