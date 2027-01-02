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

  return (
    <div ref={cardTriggerRef} className="h-full">
      <div
        ref={cardInnerRef}
        className="h-full opacity-0 will-change-transform"
      >
        <article className="group relative h-full flex flex-col justify-between pt-6 pb-3 border-t border-slate-200/85 transition-colors duration-300">
          {/* Crisp animated top accent rule on hover */}
          <span
            aria-hidden="true"
            style={{
              background: 'linear-gradient(90deg, var(--nb-accent), var(--nb-accent-2))',
            }}
            className="pointer-events-none absolute -top-px left-0 right-0 h-[2px] origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100"
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#2563EB] transition-all duration-300 group-hover:bg-[#0F172A] group-hover:text-white group-hover:scale-105">
                  <FeatureIcon iconKey={feature.iconKey} />
                </span>
                <span className="font-display text-[11px] font-extrabold tracking-[0.18em] text-slate-500 group-hover:text-[#2563EB] transition-colors duration-200 tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="mt-4">
              <h3 className="font-display text-[19px] font-bold tracking-[-0.02em] text-[#0F172A] group-hover:text-[#2563EB] transition-colors duration-200">
                {feature.title}
              </h3>
              <p className="mt-2.5 text-[14.5px] leading-[1.7] text-[#475569]">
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
      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0F172A] transition-colors duration-200 hover:text-[#4F46E5]"
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-[#2563EB]/70"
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
              <p className="mx-auto lg:mx-0 max-w-2xl text-base sm:text-lg text-[#475569] leading-relaxed">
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

        {/* Editorial 3x2 Feature Highlights — Clean Typography with Scroll-Scrubbed Reveal */}
        <div className="mt-10 lg:mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-10">
          {FEATURES_LIST.map((feature, index) => (
            <FeatureCardItem
              key={feature.id}
              feature={feature}
              index={index}
              launchReady={launchReady}
            />
          ))}
        </div>

        {/* Open Editorial Academic Coverage Section — Zero Card Boxes */}
        <div className="mt-14 pt-10 border-t border-slate-200/85 text-[#0F172A]">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6 pb-9">
            {PLATFORM_SPECS.map((spec, idx) => (
              <ScrollReveal
                key={spec.label}
                direction={idx % 2 === 0 ? 'right' : 'left'}
                distance={36}
                delay={idx * 0.05}
                enabled={launchReady}
                className="h-full"
              >
                <div className="group h-full border-l-2 border-slate-200/90 pl-4 transition-colors duration-200 hover:border-[#2563EB]">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    {spec.label}
                  </p>
                  <p className="mt-1 font-display text-[17px] font-bold text-[#0F172A] transition-colors duration-200 group-hover:text-[#4F46E5] tabular-nums">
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

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <ScrollReveal
              direction="right"
              distance={40}
              delay={0.05}
              enabled={launchReady}
              className="lg:col-span-4"
            >
              <h3 className="font-display text-xs font-bold text-slate-500 uppercase tracking-[0.16em]">
                1st Year Groups (Sem 1–2)
              </h3>
              <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-2.5">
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
              <h3 className="font-display text-xs font-bold text-slate-500 uppercase tracking-[0.16em]">
                2nd–4th Year Engineering Branches (Sem 3–8)
              </h3>
              <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-2.5">
                {ENGINEERING_BRANCHES.map(renderTrackChip)}
              </div>
            </ScrollReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
