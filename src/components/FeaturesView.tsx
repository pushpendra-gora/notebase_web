import { useRef } from 'react';
import {
  BookOpen,
  CloudUpload,
  FileText,
  Layers,
  Shield,
  WifiOff,
} from 'lucide-react';
import {
  ENGINEERING_BRANCHES,
  FEATURES_LIST,
  FIRST_YEAR_GROUPS,
  FeatureItem,
  PLATFORM_SPECS,
} from '../config/notebaseConfig';
import { clamp01, useNearViewport, useScrollScrubRef } from '../hooks/usePartScrollProgress';
import { NoteBaseIcon3D } from './NoteBaseIcon3D';
import { ScatterHeadline } from './ScatterHeadline';
import { ScrollReveal } from './ScrollReveal';
import { Text3D } from './Text3D';

interface FeaturesViewProps {
  launchReady?: boolean;
  asSection?: boolean;
  eagerLoad?: boolean;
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

  const cellBorderClasses = [
    'h-full border-slate-200/80',
    index < 5 ? 'border-b' : '',
    index < 4 ? 'md:border-b' : 'md:border-b-0',
    index % 2 === 0 ? 'md:border-r' : 'md:border-r-0',
    index < 3 ? 'lg:border-b' : 'lg:border-b-0',
    index % 3 < 2 ? 'lg:border-r' : 'lg:border-r-0',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={cardTriggerRef} className={cellBorderClasses}>
      <div
        ref={cardInnerRef}
        className="h-full opacity-0 will-change-transform"
      >
        <article className="group relative h-full flex flex-col justify-between p-7 sm:p-8 transition-colors duration-200 hover:bg-indigo-50/60">
          {/* Subtle top hover accent indicator */}
          <span
            aria-hidden="true"
            style={{
              background: 'linear-gradient(90deg, var(--nb-accent), var(--nb-accent-2))',
            }}
            className="pointer-events-none absolute top-0 left-7 right-7 h-[2px] origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100"
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#2563EB] transition-all duration-300 group-hover:bg-[#0F172A] group-hover:text-white group-hover:scale-105">
                <FeatureIcon iconKey={feature.iconKey} />
              </span>
              <span className="inline-flex items-center rounded-full bg-slate-100/80 border border-slate-200/80 px-2.5 py-1 font-display text-[11px] font-extrabold tracking-[0.16em] text-slate-600 group-hover:text-[#2563EB] transition-colors duration-200 tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
            </div>

            <div className="mt-5">
              <h3 className="font-display text-[18px] font-bold tracking-[-0.015em] text-[#0F172A] group-hover:text-[#2563EB] transition-colors duration-200">
                {feature.title}
              </h3>
              <p className="mt-2 text-[14.5px] leading-[1.68] text-[#334155]">
                {feature.description}
              </p>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

export function FeaturesView({
  launchReady = true,
  asSection = false,
  eagerLoad = false,
}: FeaturesViewProps) {
  const dividerRef = useRef<HTMLDivElement>(null);
  const dividerLineRef = useRef<HTMLDivElement>(null);
  const iconStageRef = useRef<HTMLDivElement>(null);
  const iconNearViewport = useNearViewport(iconStageRef, '500px 0px');
  const showIconStage = eagerLoad || iconNearViewport;

  const renderTrackChip = (name: string) => (
    <span
      key={name}
      className="inline-flex items-center gap-2 rounded-xl bg-[#EFF6FF] border border-slate-200/80 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#0F172A] transition-colors duration-200 hover:border-indigo-200 hover:text-[#4F46E5]"
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-[#2563EB]"
      />
      <span>{name}</span>
    </span>
  );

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

      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 xl:px-12">
        {/* Editorial Split Header: Aligns 8/4 cleanly over the 3-column cards below with zero center void */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-6">
          <div className="lg:col-span-8 w-full text-center lg:text-left">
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
              <p className="mx-auto lg:mx-0 max-w-2xl text-base sm:text-lg text-[#334155] leading-relaxed">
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
          <div ref={iconStageRef} className="lg:col-span-4 shrink-0 flex flex-col items-center justify-center">
            <div className="flex flex-col items-center">
              {showIconStage ? (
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
                  eager={eagerLoad}
                  stageClassName="h-[34px] sm:h-[40px] lg:h-[46px]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Unified Frosted Architectural Feature Matrix — Crystal Clear & Card-Free */}
        <div className="mt-9 lg:mt-11 rounded-3xl bg-white/85 backdrop-blur-xl border border-slate-200/85 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.16)] overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES_LIST.map((feature, index) => (
              <FeatureCardItem
                key={feature.id}
                feature={feature}
                index={index}
                launchReady={launchReady}
              />
            ))}
          </div>
        </div>

        {/* Sleek Frosted Academic Coverage Overview — Borderless Stat Row + High-Contrast Branch Tags */}
        <div className="mt-8 rounded-3xl bg-white/85 backdrop-blur-xl border border-slate-200/85 shadow-[0_18px_45px_-22px_rgba(15,23,42,0.14)] p-7 sm:p-9 text-[#0F172A]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-y-6 lg:divide-x lg:divide-slate-200/80 pb-8">
            {PLATFORM_SPECS.map((spec, idx) => (
              <ScrollReveal
                key={spec.label}
                direction={idx % 2 === 0 ? 'right' : 'left'}
                distance={36}
                delay={idx * 0.05}
                enabled={launchReady}
                className={`h-full ${idx > 0 ? 'lg:pl-7' : ''} ${idx < PLATFORM_SPECS.length - 1 ? 'lg:pr-6' : ''}`}
              >
                <div className="group h-full">
                  <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-500">
                    {spec.label}
                  </p>
                  <p className="mt-1.5 font-display text-[16px] font-bold text-[#0F172A] transition-colors duration-200 group-hover:text-[#4F46E5] tabular-nums">
                    {spec.value}
                  </p>
                </div>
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

          <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <ScrollReveal
              direction="right"
              distance={40}
              delay={0.05}
              enabled={launchReady}
              className="lg:col-span-4"
            >
              <h3 className="font-display text-xs font-bold text-[#0F172A] uppercase tracking-[0.15em]">
                1st Year Groups (Sem 1–2)
              </h3>
              <div className="mt-3.5 flex flex-wrap gap-2.5">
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
              <h3 className="font-display text-xs font-bold text-[#0F172A] uppercase tracking-[0.15em]">
                2nd–4th Year Engineering Branches (Sem 3–8)
              </h3>
              <div className="mt-3.5 flex flex-wrap gap-2.5">
                {ENGINEERING_BRANCHES.map(renderTrackChip)}
              </div>
            </ScrollReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
