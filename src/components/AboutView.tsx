import { RefObject, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Code2,
  FileText,
  FlaskConical,
  Heart,
  Layers,
  Mail,
  Phone,
  Shield,
  Target,
  Users,
  WifiOff,
  Zap,
} from 'lucide-react';
import { NOTEBASE_CONFIG } from '../config/notebaseConfig';
import { clamp01, useNearViewport, useScrollScrubRef } from '../hooks/usePartScrollProgress';
import { Logo3DMedallion } from './Logo3DMedallion';
import { ScatterHeadline } from './ScatterHeadline';
import { ScrollReveal } from './ScrollReveal';

const ORBIT_CARDS = [
  {
    label: 'Notes',
    icon: BookOpen,
    baseAngleDeg: -135,
    enterX: -390,
    enterY: -45,
    arcX: 0,
    arcY: -44,
    enterRotate: -28,
  },
  {
    label: 'PYQs',
    icon: FileText,
    baseAngleDeg: -45,
    enterX: 45,
    enterY: -360,
    arcX: 42,
    arcY: 0,
    enterRotate: 26,
  },
  {
    label: 'Lab Manual',
    icon: FlaskConical,
    baseAngleDeg: 45,
    enterX: 390,
    enterY: 45,
    arcX: 0,
    arcY: 44,
    enterRotate: 28,
  },
  {
    label: 'Lectures',
    icon: Layers,
    baseAngleDeg: 135,
    enterX: -45,
    enterY: 360,
    arcX: -42,
    arcY: 0,
    enterRotate: -26,
  },
] as const;

const BOTTOM_VALUES = [
  {
    title: 'No Login Needed',
    subtitle: 'Open and start reading notes, PYQs, and lab manuals right away',
    icon: Shield,
  },
  {
    title: 'Works Offline',
    subtitle: 'Access your opened PDFs and notes without internet',
    icon: WifiOff,
  },
  {
    title: 'Fast & Ad-Free',
    subtitle: 'Clean, lightweight experience with zero distractions',
    icon: Zap,
  },
  {
    title: 'Made by Pushpendra Gora',
    subtitle: 'Thoughtfully built for everyday student needs',
    icon: Heart,
  },
] as const;

function AboutMedallionStage({
  launchReady,
  medallionWrapRef,
  eager = false,
}: {
  launchReady: boolean;
  medallionWrapRef: RefObject<HTMLDivElement | null>;
  eager?: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const nearViewport = useNearViewport(stageRef, '500px 0px');
  const shouldRender = eager || nearViewport;

  return (
    <div ref={stageRef} className="relative z-20 flex items-center justify-center [transform:translateZ(28px)]">
      <div
        ref={medallionWrapRef}
        className="opacity-0 will-change-transform"
      >
        {shouldRender ? (
          <Logo3DMedallion
            launchReady={launchReady}
            className="h-[132px] w-[132px] sm:h-[204px] sm:w-[204px]"
          />
        ) : (
          <div className="h-[132px] w-[132px] sm:h-[204px] sm:w-[204px]" />
        )}
      </div>
    </div>
  );
}

interface AboutViewProps {
  launchReady?: boolean;
  asSection?: boolean;
  eagerLoad?: boolean;
}

export function AboutView({ launchReady = true, asSection = false, eagerLoad = false }: AboutViewProps) {
  const orbitStageRef = useRef<HTMLDivElement>(null);
  const wheelRef = useRef<HTMLDivElement>(null);
  const tiltLayerRef = useRef<HTMLDivElement>(null);
  const outerRingWrapRef = useRef<HTMLDivElement>(null);
  const midRingWrapRef = useRef<HTMLDivElement>(null);
  const innerRingWrapRef = useRef<HTMLDivElement>(null);
  const medallionWrapRef = useRef<HTMLDivElement>(null);
  const outerTrackRef = useRef<HTMLDivElement>(null);
  const midTrackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null]);
  const scheduleOrbitRef = useRef<() => void>(() => {});

  const [isDraggingStage, setIsDraggingStage] = useState(false);

  // Continuous 0..1 scroll-scrubbed ref for the entire 3D orbit stage (zero re-renders!)
  const orbitScrollRef = useScrollScrubRef(orbitStageRef, {
    isStage: true,
    enabled: launchReady,
  });

  const orbitStateRef = useRef({
    angleDeg: 0,
    outerRingDeg: 0,
    midRingDeg: 0,
    curSpeed: 0,
    hovered: false,
    dragging: false,
    lastX: 0,
    lastY: 0,
    curTiltX: 0,
    curTiltY: 0,
    tgtTiltX: 0,
    tgtTiltY: 0,
    radius: 152,
  });

  // 60fps Zero-Re-Render Circular Orbit + Real-Time Scroll-Scrubbed Mid-Air Scattering
  useEffect(() => {
    const wheel = wheelRef.current;
    if (!wheel) return;

    const updateRadius = () => {
      const w = wheel.clientWidth || 420;
      // Match the exact radius of the outer dashed orbit ring (228px / 372px inside 296px / 430px stage)
      const ratio = w < 360 ? 0.385 : 0.433;
      orbitStateRef.current.radius = Math.round(w * ratio);
    };
    updateRadius();
    const ro = new ResizeObserver(updateRadius);
    ro.observe(wheel);

    let frameId = 0;
    let isNearViewport = true;
    let lastNow = performance.now();
    const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const scheduleNext = () => {
      if (!frameId) {
        lastNow = performance.now();
        frameId = requestAnimationFrame(tick);
      }
    };
    scheduleOrbitRef.current = scheduleNext;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = (now: number) => {
      frameId = 0;
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      const st = orbitStateRef.current;
      const globalP = prefersReducedMotion ? 1 : clamp01(orbitScrollRef.current.arrange);
      const exitSide = orbitScrollRef.current.exitSide;

      const targetSpeed =
        prefersReducedMotion || st.dragging
          ? 0
          : st.hovered
            ? 4.5
            : 17 * Math.max(globalP, 0.08);
      st.curSpeed += (targetSpeed - st.curSpeed) * (1 - Math.exp(-5.5 * dt));

      if (globalP > 0.01 && !prefersReducedMotion) {
        st.angleDeg = (st.angleDeg + st.curSpeed * dt) % 360;
        st.outerRingDeg = (st.outerRingDeg + (st.curSpeed * 0.72 + 4 * globalP) * dt) % 360;
        st.midRingDeg = (st.midRingDeg - (st.curSpeed * 0.95 + 6 * globalP) * dt) % 360;
      }

      const tiltLambda = st.dragging ? 16 : 4.5;
      const tiltAlpha = 1 - Math.exp(-tiltLambda * dt);
      st.curTiltX += (st.tgtTiltX - st.curTiltX) * tiltAlpha;
      st.curTiltY += (st.tgtTiltY - st.curTiltY) * tiltAlpha;

      if (tiltLayerRef.current) {
        tiltLayerRef.current.style.transform = `rotateX(${st.curTiltX.toFixed(2)}deg) rotateY(${st.curTiltY.toFixed(2)}deg)`;
      }
      if (outerTrackRef.current) {
        outerTrackRef.current.style.transform = `translateZ(-14px) rotate(${st.outerRingDeg.toFixed(2)}deg)`;
      }
      if (midTrackRef.current) {
        midTrackRef.current.style.transform = `translateZ(4px) rotate(${st.midRingDeg.toFixed(2)}deg)`;
      }

      // Scrub the 3 concentric rings & center 3D medallion proportionally to scroll
      const outerE = easeOutCubic(clamp01(globalP / 0.92));
      const midE = easeOutCubic(clamp01((globalP - 0.05) / 0.88));
      const innerE = easeOutCubic(clamp01((globalP - 0.1) / 0.84));
      const medE = easeOutCubic(clamp01((globalP - 0.04) / 0.9));

      if (outerRingWrapRef.current) {
        outerRingWrapRef.current.style.opacity = clamp01(globalP / 0.42).toFixed(3);
        outerRingWrapRef.current.style.transform = `scale(${(0.48 + 0.52 * outerE).toFixed(3)})`;
      }
      if (midRingWrapRef.current) {
        midRingWrapRef.current.style.opacity = clamp01((globalP - 0.04) / 0.42).toFixed(3);
        midRingWrapRef.current.style.transform = `scale(${(0.45 + 0.55 * midE).toFixed(3)})`;
      }
      if (innerRingWrapRef.current) {
        innerRingWrapRef.current.style.opacity = clamp01((globalP - 0.08) / 0.42).toFixed(3);
        innerRingWrapRef.current.style.transform = `scale(${(0.42 + 0.58 * innerE).toFixed(3)})`;
      }
      if (medallionWrapRef.current) {
        const medScatter = 1 - medE;
        const medX = -86 * medScatter;
        const medY = (exitSide === 'top' ? -155 : 155) * medScatter;
        const medScale = 0.42 + 0.58 * medE;
        medallionWrapRef.current.style.opacity = clamp01(globalP / 0.36).toFixed(3);
        medallionWrapRef.current.style.transform =
          medScatter < 0.001
            ? 'none'
            : `translate3d(${medX.toFixed(1)}px, ${medY.toFixed(1)}px, 0) scale(${medScale.toFixed(3)})`;
      }

      // Scrub all 4 orbiting cards continuously from scroll — pause scroll and they hang suspended mid-air!
      for (let i = 0; i < ORBIT_CARDS.length; i += 1) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const spec = ORBIT_CARDS[i];

        const staggerSpan = 0.27;
        const offset = (i / (ORBIT_CARDS.length - 1)) * staggerSpan;
        const raw = clamp01((globalP - offset) / (1 - staggerSpan));

        const theta = ((spec.baseAngleDeg + st.angleDeg) * Math.PI) / 180;
        const orbitX = Math.cos(theta) * st.radius;
        const orbitY = Math.sin(theta) * st.radius;
        const depthZ = 38 + Math.sin(theta) * 14;

        if (raw <= 0.002) {
          el.style.opacity = '0';
          el.style.transform = `translate3d(${(orbitX + spec.enterX).toFixed(1)}px, ${(orbitY + spec.enterY).toFixed(1)}px, ${depthZ.toFixed(1)}px) scale(0.45) rotate(${spec.enterRotate}deg)`;
          continue;
        }

        const e = easeOutQuart(raw);
        const arc = Math.sin(Math.PI * e);
        const curX = orbitX + spec.enterX * (1 - e) + spec.arcX * arc;
        const curY = orbitY + spec.enterY * (1 - e) + spec.arcY * arc;
        const curScale = 0.45 + 0.55 * e;
        const curRot = spec.enterRotate * (1 - e);
        // Stay 100% crisp through the first 64% of peel-off scatter, then smoothly dissolve
        const curOpacity = clamp01(raw / 0.36);

        el.style.opacity = curOpacity.toFixed(3);
        el.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, ${depthZ.toFixed(1)}px) scale(${curScale.toFixed(3)}) rotate(${curRot.toFixed(2)}deg)`;
      }

      // Sleep cleanly with 0% CPU when completely offscreen/hidden or settled under reduced motion
      const tiltSettled = Math.abs(st.curTiltX) < 0.05 && Math.abs(st.curTiltY) < 0.05;
      const shouldContinue = prefersReducedMotion
        ? st.dragging || !tiltSettled
        : isNearViewport || st.dragging;

      if (shouldContinue) {
        frameId = requestAnimationFrame(tick);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        isNearViewport = visible;
        if (visible) {
          scheduleNext();
        }
      },
      { rootMargin: '260px 0px' },
    );
    if (orbitStageRef.current) {
      io.observe(orbitStageRef.current);
    }

    scheduleNext();
    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      scheduleOrbitRef.current = () => {};
      ro.disconnect();
      io.disconnect();
    };
  }, [orbitScrollRef]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic or unsupported pointers
    }
    const st = orbitStateRef.current;
    st.dragging = true;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    setIsDraggingStage(true);
    scheduleOrbitRef.current();
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = orbitStateRef.current;
    if (!st.dragging) return;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    st.lastX = e.clientX;
    st.lastY = e.clientY;

    st.tgtTiltY = Math.max(-52, Math.min(52, st.tgtTiltY + dx * 0.28));
    st.tgtTiltX = Math.max(-52, Math.min(52, st.tgtTiltX - dy * 0.28));
    st.angleDeg = (st.angleDeg + dx * 0.34) % 360;
    st.outerRingDeg = (st.outerRingDeg + dx * 0.28) % 360;
    st.midRingDeg = (st.midRingDeg - dx * 0.36) % 360;
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = orbitStateRef.current;
    if (!st.dragging) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    }
    st.dragging = false;
    st.tgtTiltX = 0;
    st.tgtTiltY = 0;
    setIsDraggingStage(false);
    scheduleOrbitRef.current();
  };

  return (
    <section className="relative overflow-x-clip pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] surface-grid [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_40%,transparent_100%)]"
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
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-12 lg:gap-12">
          {/* Left Story — Every Part Scroll-Scrubs Independently */}
          <div className="lg:col-span-6 flex flex-col items-start text-left">
            <ScrollReveal
              direction="down"
              distance={30}
              delay={0.03}
              enabled={launchReady}
            >
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0F172A]">
                About NoteBase
              </p>
            </ScrollReveal>

            <ScatterHeadline
              as={asSection ? 'h2' : 'h1'}
              segments={[
                { text: 'Built for Students. ' },
                { text: 'Made for Learning.', className: 'text-[#4F46E5]' },
              ]}
              intensity="hero"
              delay={0.05}
              enabled={launchReady}
              wrapperClassName="mt-3"
              className="font-display text-4xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-[1.1] text-[#0F172A]"
            />

            <ScrollReveal
              direction="right"
              distance={36}
              delay={0.09}
              enabled={launchReady}
              className="mt-5"
            >
              <p className="text-base sm:text-lg leading-relaxed text-[#334155]">
                NoteBase is a simple, student-friendly study platform created by{' '}
                <ScatterHeadline
                  as="strong"
                  inline
                  segments={[{ text: NOTEBASE_CONFIG.creatorName }]}
                  intensity="section"
                  delay={0.14}
                  enabled={launchReady}
                  className="font-semibold text-[#0F172A]"
                />{' '}
                for engineering students of Government Engineering College Barmer (GEC
                Barmer / gecbmr). It brings handwritten notes, previous year question
                papers, lab manuals, and helpful video lectures together for every semester
                — completely free, offline-ready, and ad-free.
              </p>
            </ScrollReveal>

            {/* Unified Frosted Pillars + Creator Attribution Panel — High Contrast & Zero Clunky Boxes */}
            <div className="mt-8 w-full rounded-3xl bg-white/85 backdrop-blur-xl border border-slate-200/85 shadow-[0_18px_45px_-22px_rgba(15,23,42,0.14)] overflow-hidden divide-y divide-slate-200/80">
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
                <ScrollReveal
                  direction="right"
                  distance={38}
                  delay={0.05}
                  enabled={launchReady}
                  className="p-5 sm:p-6"
                >
                  <div className="group flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                      <Target className="h-5 w-5 stroke-[2]" />
                    </div>
                    <div>
                      <h3 className="font-display text-[15px] font-bold text-[#0F172A]">
                        Made for Engineering Students
                      </h3>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-[#334155]">
                        Organized academic resources across 4 years and 7 engineering
                        branches, covering every semester.
                      </p>
                    </div>
                  </div>
                </ScrollReveal>

                <ScrollReveal
                  direction="left"
                  distance={38}
                  delay={0.1}
                  enabled={launchReady}
                  className="p-5 sm:p-6"
                >
                  <div className="group flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                      <Users className="h-5 w-5 stroke-[2]" />
                    </div>
                    <div>
                      <h3 className="font-display text-[15px] font-bold text-[#0F172A]">
                        Free &amp; Student Friendly
                      </h3>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-[#334155]">
                        A simple learning experience without unnecessary barriers.
                      </p>
                    </div>
                  </div>
                </ScrollReveal>
              </div>

              <ScrollReveal
                direction="scale"
                distance={32}
                delay={0.07}
                enabled={launchReady}
                className="p-5 sm:p-6"
              >
                <div className="flex items-start sm:items-center gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                    <Code2 className="h-5 w-5" />
                  </span>
                  <div className="flex-1">
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-slate-500">
                      Created By
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <p className="font-display text-base font-bold text-[#0F172A]">
                        {NOTEBASE_CONFIG.creatorName}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`tel:+91${NOTEBASE_CONFIG.contactPhone}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFF6FF] border border-slate-200/80 px-2.5 py-1 text-xs font-semibold text-[#0F172A] hover:border-indigo-200 hover:text-[#4F46E5] transition-colors tabular-nums"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                          <span>{NOTEBASE_CONFIG.contactPhone}</span>
                        </a>
                        <a
                          href={`mailto:${NOTEBASE_CONFIG.contactEmail}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFF6FF] border border-slate-200/80 px-2.5 py-1 text-xs font-semibold text-[#0F172A] hover:border-indigo-200 hover:text-[#4F46E5] transition-colors break-all"
                        >
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                          <span>{NOTEBASE_CONFIG.contactEmail}</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>

          {/* Right Concentric Rings + Orbiting Study Cards + 3D NoteBase Logo — Continuously Scroll-Scrubbed */}
          <div
            ref={orbitStageRef}
            className="lg:col-span-6 flex flex-col items-center lg:items-end justify-center"
          >
            <div
              ref={wheelRef}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              className={`relative flex h-[296px] w-[296px] max-w-full sm:h-[430px] sm:w-[430px] items-center justify-center select-none touch-pan-y overflow-visible [perspective:1100px] ${
                isDraggingStage ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <div
                ref={tiltLayerRef}
                className="relative flex h-full w-full items-center justify-center overflow-visible [transform-style:preserve-3d]"
              >
                {/* Outer Concentric Orbit Track (Cards ride dead-center along this ring) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center [transform-style:preserve-3d]"
                >
                  <div
                    ref={outerRingWrapRef}
                    className="relative flex h-[228px] w-[228px] sm:h-[372px] sm:w-[372px] items-center justify-center [transform-style:preserve-3d] opacity-0 will-change-transform"
                  >
                    <div
                      ref={outerTrackRef}
                      className="relative h-full w-full rounded-full bg-[#EFF6FF]/85 ring-1 ring-blue-200/70 border border-dashed border-blue-300/70"
                    />
                  </div>
                </div>

                {/* Mid Concentric Ring (accent satellites stay cleanly inside the card track) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center [transform-style:preserve-3d]"
                >
                  <div
                    ref={midRingWrapRef}
                    className="relative flex h-[172px] w-[172px] sm:h-[274px] sm:w-[274px] items-center justify-center [transform-style:preserve-3d] opacity-0 will-change-transform"
                  >
                    <div
                      ref={midTrackRef}
                      className="relative h-full w-full rounded-full bg-[#DBEAFE]/75 ring-1 ring-blue-200/80"
                    >
                      <span className="absolute top-1/2 -right-1.5 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-[#2563EB]/85 shadow-[0_0_8px_rgba(37,99,235,0.45)]" />
                      <span className="absolute top-1/2 -left-1.5 -translate-y-1/2 h-2 w-2 rounded-full bg-[#60A5FA]/90" />
                    </div>
                  </div>
                </div>

                {/* Inner Concentric Halo Framing Center 3D Medallion */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center [transform:translateZ(16px)]"
                >
                  <div
                    ref={innerRingWrapRef}
                    className="h-[130px] w-[130px] sm:h-[196px] sm:w-[196px] rounded-full bg-[#BFDBFE]/55 ring-1 ring-blue-300/75 opacity-0 will-change-transform"
                  />
                </div>

                {/* Center Real Rotatable 3D WebGL NoteBase Logo Medallion */}
                <AboutMedallionStage launchReady={launchReady} medallionWrapRef={medallionWrapRef} eager={eagerLoad} />

                {/* 4 Clean White Orbiting Cards Precisely Centered on the Outer Orbit Ring */}
                {ORBIT_CARDS.map(({ label, icon: Icon }, idx) => (
                  <div
                    key={label}
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    onMouseEnter={() => {
                      orbitStateRef.current.hovered = true;
                    }}
                    onMouseLeave={() => {
                      orbitStateRef.current.hovered = false;
                    }}
                    className="pointer-events-auto absolute top-1/2 left-1/2 z-30 -ml-[44px] -mt-[31px] sm:-ml-[64px] sm:-mt-[41px] opacity-0 will-change-transform"
                  >
                    <div className="flex h-[62px] w-[88px] sm:h-[82px] sm:w-[128px] flex-col items-center justify-center gap-1 sm:gap-1.5 rounded-2xl bg-white px-2 sm:px-4 border border-slate-200/85 shadow-[0_18px_32px_-12px_rgba(15,23,42,0.2)] transition-transform duration-200 hover:scale-110 hover:border-blue-200 hover:shadow-[0_24px_38px_-12px_rgba(37,99,235,0.26)]">
                      <Icon className="h-4 w-4 sm:h-6 sm:w-6 text-[#2563EB] stroke-[2] shrink-0" />
                      <span className="font-display text-[11px] sm:text-sm font-bold text-[#0F172A] whitespace-nowrap leading-none">
                        {label}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom 4-Column Frosted Architectural Strip — Crisp & Clearly Readable */}
        <div className="mt-12 rounded-3xl bg-white/85 backdrop-blur-xl border border-slate-200/85 shadow-[0_18px_45px_-22px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {BOTTOM_VALUES.map(({ title, subtitle, icon: Icon }, idx) => {
              const dividerClasses = [
                'border-slate-200/80',
                idx < 3 ? 'border-b' : '',
                idx < 2 ? 'sm:border-b' : 'sm:border-b-0',
                idx % 2 === 0 ? 'sm:border-r' : 'sm:border-r-0',
                'lg:border-b-0',
                idx < 3 ? 'lg:border-r' : 'lg:border-r-0',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <ScrollReveal
                  key={title}
                  direction={
                    idx === 0 ? 'right' : idx === 3 ? 'left' : idx === 1 ? 'up' : 'scale'
                  }
                  distance={36}
                  delay={idx * 0.05}
                  enabled={launchReady}
                  className={dividerClasses}
                >
                  <div className="group h-full flex items-start gap-3.5 p-6 transition-colors duration-200 hover:bg-indigo-50/60">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] transition-all duration-300 group-hover:bg-[#0F172A] group-hover:text-white group-hover:scale-105">
                      <Icon className="h-5 w-5 stroke-[2]" />
                    </div>
                    <div>
                      <h3 className="font-display text-[15px] font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors duration-200">
                        {title}
                      </h3>
                      <p className="mt-1 text-[13px] leading-relaxed text-[#334155]">
                        {subtitle}
                      </p>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
