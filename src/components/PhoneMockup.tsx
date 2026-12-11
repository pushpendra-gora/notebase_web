import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ExternalLink, FileText, Play, Search, Sparkles, Video, Wifi } from 'lucide-react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { NOTEBASE_CONFIG } from '../config/notebaseConfig';
import { clamp01, useScrollScrubRef } from '../hooks/usePartScrollProgress';

const Logo3DShowcase = lazy(() =>
  import('./Logo3DShowcase').then((mod) => ({ default: mod.Logo3DShowcase })),
);

interface PhoneMockupProps {
  showSparks?: boolean;
  launchReady?: boolean;
  scrollScrub?: boolean;
}

const DEFAULT_ROT_Y = -14;
const DEFAULT_ROT_X = 7;
const DRAG_THRESHOLD_PX = 5;

// Solid rounded titanium mid-layers bridging front (+10px) and back (-10px) with half the GPU composite layers
const CHASSIS_SLICES = [9, 7, 5, 3, 1, -1, -3, -5, -7, -9];

function formatDeviceTime(date: Date): string {
  const hours = date.getHours() % 12 || 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function PhoneMockup({
  showSparks = false,
  launchReady = true,
  scrollScrub = false,
}: PhoneMockupProps) {
  const [liveRequested, setLiveRequested] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [show3DLogo, setShow3DLogo] = useState(false);
  const [deviceTime, setDeviceTime] = useState(() => formatDeviceTime(new Date()));

  const wrapperRef = useRef<HTMLDivElement>(null);
  const scrubWrapRef = useRef<HTMLDivElement>(null);

  // Subtle scroll-linked floating parallax as user scrolls past the hero
  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ['start end', 'end start'],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], [16, -24]);

  // Keep phone status bar synced with the user's live local device clock
  useEffect(() => {
    const syncClock = () => setDeviceTime(formatDeviceTime(new Date()));
    syncClock();
    const timer = window.setInterval(syncClock, 5000);
    return () => window.clearInterval(timer);
  }, []);

  // Show a helpful direct-open fallback if the embedded live portal is unreachable after 10s
  useEffect(() => {
    if (!liveRequested || loaded) {
      setLoadTimedOut(false);
      return;
    }
    const timer = window.setTimeout(() => setLoadTimedOut(true), 10000);
    return () => window.clearTimeout(timer);
  }, [liveRequested, loaded]);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const iframeCleanupRef = useRef<(() => void) | null>(null);
  const returnAnimsRef = useRef<Array<{ stop: () => void }>>([]);
  const spinAnimsRef = useRef<Array<{ stop: () => void }>>([]);
  const wasOnScreenRef = useRef(false);

  const dragStateRef = useRef<{
    active: boolean;
    dragging: boolean;
    startScreenX: number;
    startScreenY: number;
    startRotY: number;
    startRotX: number;
  }>({
    active: false,
    dragging: false,
    startScreenX: 0,
    startScreenY: 0,
    startRotY: DEFAULT_ROT_Y,
    startRotX: DEFAULT_ROT_X,
  });

  // Base pose + interactive drag rotation
  const targetRotY = useMotionValue(DEFAULT_ROT_Y);
  const targetRotX = useMotionValue(DEFAULT_ROT_X);

  const smoothRotY = useSpring(targetRotY, { stiffness: 155, damping: 22, mass: 0.85 });
  const smoothRotX = useSpring(targetRotX, { stiffness: 155, damping: 22, mass: 0.85 });

  // Dedicated full 360° entrance spin offset played every time the phone appears on screen
  const spinRotY = useMotionValue(-360);
  const spinRotX = useMotionValue(16);

  const combinedRotY = useTransform([smoothRotY, spinRotY], (values: number[]) => values[0] + values[1]);
  const combinedRotX = useTransform([smoothRotX, spinRotX], (values: number[]) => values[0] + values[1]);

  // Dynamic specular reflection & ground shadow tied to wrapped 3D rotation
  const wrappedRotY = useTransform(combinedRotY, (deg) => {
    const wrapped = ((((deg + 180) % 360) + 360) % 360) - 180;
    return wrapped;
  });
  const sheenX = useTransform(wrappedRotY, [-90, 90], ['130%', '-30%']);
  const shadowShiftX = useTransform(wrappedRotY, [-90, 90], [32, -32]);

  const stopReturnAnims = useCallback(() => {
    returnAnimsRef.current.forEach((anim) => anim.stop());
    returnAnimsRef.current = [];
  }, []);

  const stopSpinAnims = useCallback(() => {
    spinAnimsRef.current.forEach((anim) => anim.stop());
    spinAnimsRef.current = [];
  }, []);

  const triggerFull360Spin = useCallback(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    stopSpinAnims();
    if (prefersReduced) {
      spinRotY.set(0);
      spinRotX.set(0);
      return;
    }
    spinRotY.set(-360);
    spinRotX.set(16);
    spinAnimsRef.current = [
      animate(spinRotY, 0, {
        duration: 2.4,
        ease: [0.22, 1, 0.36, 1],
      }),
      animate(spinRotX, [16, -10, 0], {
        duration: 2.4,
        times: [0, 0.52, 1],
        ease: 'easeInOut',
      }),
    ];
  }, [spinRotX, spinRotY, stopSpinAnims]);

  const smoothReturnHome = useCallback(
    (duration = 1.45) => {
      stopReturnAnims();
      returnAnimsRef.current = [
        animate(targetRotY, DEFAULT_ROT_Y, {
          duration,
          ease: [0.22, 1, 0.36, 1],
        }),
        animate(targetRotX, DEFAULT_ROT_X, {
          duration,
          ease: [0.22, 1, 0.36, 1],
        }),
      ];
    },
    [stopReturnAnims, targetRotX, targetRotY]
  );

  // Continuous scroll-scrubbing for 3D Phone + full 360° spin on every screen entry
  useScrollScrubRef(
    wrapperRef,
    { isStage: true, enabled: scrollScrub && launchReady },
    (p, exitSide) => {
      if (!scrollScrub) return;
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        if (scrubWrapRef.current) {
          scrubWrapRef.current.style.transform = 'none';
          scrubWrapRef.current.style.opacity = '1';
        }
        spinRotY.set(0);
        spinRotX.set(0);
        return;
      }

      const eased = 1 - Math.pow(1 - clamp01(p), 3);
      const scatter = 1 - eased;

      if (scrubWrapRef.current) {
        const tx = 110 * scatter;
        const ty = (exitSide === 'top' ? -72 : 72) * scatter;
        const scale = 1 - 0.24 * scatter;
        const rot = (exitSide === 'top' ? 9 : -7) * scatter;
        scrubWrapRef.current.style.transform =
          scatter < 0.001
            ? 'none'
            : `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
        // Stay 100% solid through the first 62% of scatter so the 3D phone visibly tilts & glides away on screen
        scrubWrapRef.current.style.opacity = clamp01(p / 0.38).toFixed(3);
      }

      // Whenever the phone enters the viewport (initial launch or scrolling back onto screen), perform a full 360° spin first
      if (p >= 0.26 && !wasOnScreenRef.current) {
        wasOnScreenRef.current = true;
        if (!dragStateRef.current.active) {
          triggerFull360Spin();
        }
      } else if (p <= 0.14 && wasOnScreenRef.current) {
        wasOnScreenRef.current = false;
      }

      if (!dragStateRef.current.active) {
        stopReturnAnims();
        targetRotY.set(DEFAULT_ROT_Y + (-42 - DEFAULT_ROT_Y) * scatter);
        targetRotX.set(DEFAULT_ROT_X + (18 - DEFAULT_ROT_X) * scatter);
      }
    },
  );

  // Synchronized bidirectional 3D placement sweep when NOT in scrollScrub mode
  useEffect(() => {
    if (scrollScrub) return;
    if (launchReady) {
      const t = window.setTimeout(() => {
        triggerFull360Spin();
        smoothReturnHome(1.35);
      }, 90);
      return () => {
        window.clearTimeout(t);
        stopReturnAnims();
        stopSpinAnims();
      };
    }
    stopReturnAnims();
    stopSpinAnims();
    returnAnimsRef.current = [
      animate(targetRotY, -62, {
        duration: 0.62,
        ease: [0.22, 1, 0.36, 1],
      }),
      animate(targetRotX, 22, {
        duration: 0.62,
        ease: [0.22, 1, 0.36, 1],
      }),
    ];
    return () => {
      stopReturnAnims();
      stopSpinAnims();
    };
  }, [launchReady, scrollScrub, smoothReturnHome, stopReturnAnims, stopSpinAnims, targetRotX, targetRotY, triggerFull360Spin]);

  useEffect(() => {
    return () => {
      stopReturnAnims();
      stopSpinAnims();
    };
  }, [stopReturnAnims, stopSpinAnims]);

  const startPress = useCallback(
    (screenX: number, screenY: number, immediateDrag: boolean) => {
      stopReturnAnims();
      stopSpinAnims();
      // Seamlessly fold any in-progress 360° spin offset into the drag baseline so grabbing mid-spin never snaps
      const remainingSpinY = spinRotY.get();
      const remainingSpinX = spinRotX.get();
      if (Math.abs(remainingSpinY) > 0.01 || Math.abs(remainingSpinX) > 0.01) {
        const nextY = targetRotY.get() + remainingSpinY;
        const nextX = targetRotX.get() + remainingSpinX;
        spinRotY.set(0);
        spinRotX.set(0);
        targetRotY.set(nextY);
        targetRotX.set(nextX);
      }
      dragStateRef.current = {
        active: true,
        dragging: immediateDrag,
        startScreenX: screenX,
        startScreenY: screenY,
        startRotY: targetRotY.get(),
        startRotX: targetRotX.get(),
      };
      if (immediateDrag) {
        setIsDragging(true);
      }
    },
    [spinRotX, spinRotY, stopReturnAnims, stopSpinAnims, targetRotX, targetRotY]
  );

  const movePress = useCallback(
    (screenX: number, screenY: number) => {
      const state = dragStateRef.current;
      if (!state.active) return;

      const dx = screenX - state.startScreenX;
      const dy = screenY - state.startScreenY;

      if (!state.dragging) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        state.dragging = true;
        setIsDragging(true);
      }

      targetRotY.set(state.startRotY + dx * 0.65);
      const nextX = Math.max(-65, Math.min(65, state.startRotX - dy * 0.45));
      targetRotX.set(nextX);
    },
    [targetRotX, targetRotY]
  );

  const endPress = useCallback(() => {
    if (!dragStateRef.current.active) return;
    const wasDragging = dragStateRef.current.dragging;
    dragStateRef.current.active = false;
    dragStateRef.current.dragging = false;
    setIsDragging(false);
    if (wasDragging) {
      smoothReturnHome(1.45);
    }
  }, [smoothReturnHome]);

  // Global listeners so dragging smoothly continues anywhere on screen
  useEffect(() => {
    const onWinMove = (e: PointerEvent) =>
      movePress(e.screenX || e.clientX, e.screenY || e.clientY);
    const onWinUp = () => endPress();

    window.addEventListener('pointermove', onWinMove);
    window.addEventListener('pointerup', onWinUp);
    window.addEventListener('pointercancel', onWinUp);
    window.addEventListener('blur', onWinUp);

    return () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinUp);
      window.removeEventListener('blur', onWinUp);
    };
  }, [endPress, movePress]);

  // Attach same-origin drag & Search click listeners inside the live NoteBase iframe
  const attachIframeListeners = useCallback(() => {
    iframeCleanupRef.current?.();
    iframeCleanupRef.current = null;

    const win = iframeRef.current?.contentWindow;
    const doc = iframeRef.current?.contentDocument;
    if (!win || !doc) return;

    const onFrameDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      startPress(e.screenX, e.screenY, false);
    };
    const onFrameMove = (e: PointerEvent) => {
      if (!dragStateRef.current.active) return;
      movePress(e.screenX, e.screenY);
    };
    const onFrameUp = () => {
      endPress();
    };
    const onFrameClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (btn && btn.textContent?.trim().toLowerCase() === 'search') {
        e.preventDefault();
        e.stopPropagation();
        setShow3DLogo(true);
      }
    };

    try {
      win.addEventListener('pointerdown', onFrameDown, { passive: true });
      win.addEventListener('pointermove', onFrameMove, { passive: true });
      win.addEventListener('pointerup', onFrameUp, { passive: true });
      win.addEventListener('pointercancel', onFrameUp, { passive: true });
      doc.addEventListener('click', onFrameClick, true);

      iframeCleanupRef.current = () => {
        try {
          win.removeEventListener('pointerdown', onFrameDown);
          win.removeEventListener('pointermove', onFrameMove);
          win.removeEventListener('pointerup', onFrameUp);
          win.removeEventListener('pointercancel', onFrameUp);
          doc.removeEventListener('click', onFrameClick, true);
        } catch {
          // Ignore if iframe already detached
        }
      };
    } catch {
      // Ignore if cross-origin
    }
  }, [endPress, movePress, startPress]);

  useEffect(() => {
    return () => {
      iframeCleanupRef.current?.();
    };
  }, []);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    startPress(e.screenX || e.clientX, e.screenY || e.clientY, true);
  };

  return (
    <div ref={wrapperRef} className="relative flex flex-col items-center justify-center py-2">
      <motion.div style={{ y: parallaxY }}>
        <div
          ref={scrubWrapRef}
          className={`relative flex flex-col items-center justify-center will-change-transform ${
            scrollScrub ? 'opacity-0' : ''
          }`}
        >
        <motion.div
          initial={scrollScrub ? false : { opacity: 0, x: 46, y: 44, scale: 0.86 }}
          animate={
            scrollScrub || launchReady
              ? { opacity: 1, x: 0, y: 0, scale: 1 }
              : { opacity: 0, x: 46, y: 44, scale: 0.86 }
          }
          transition={{
            duration: launchReady ? 0.9 : 0.58,
            delay: launchReady ? 0.12 : 0,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="relative flex flex-col items-center justify-center"
        >
      {/* Direct Press & Drag 3D Perspective Stage */}
      <div
        onPointerDown={handleStagePointerDown}
        onDoubleClick={() => smoothReturnHome(1.2)}
        className={`relative flex items-center justify-center py-3 sm:py-6 px-2 sm:px-6 select-none touch-none [perspective:1400px] ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Ambient Lavender 3D Halo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div className="w-[274px] h-[350px] sm:w-[392px] sm:h-[476px] rounded-[48%] bg-gradient-to-tr from-[#E6DCFF] via-[#F2EDFF] to-[#E2D6FF] opacity-80 -rotate-12 blur-[2px]" />
        </div>

        {/* Dynamic Ground Shadow */}
        <motion.div
          aria-hidden="true"
          style={{ x: shadowShiftX }}
          className="pointer-events-none absolute bottom-1 h-8 w-[196px] sm:w-[250px] rounded-full bg-slate-900/20 blur-xl"
        />

        {/* True Solid 3D Extruded Phone Body */}
        <motion.div
          style={{
            rotateY: combinedRotY,
            rotateX: combinedRotX,
            transformStyle: 'preserve-3d',
          }}
          className="relative z-10 w-[264px] h-[512px] sm:w-[326px] sm:h-[630px]"
        >
          {showSparks && (
            <svg
              aria-hidden="true"
              viewBox="0 0 60 60"
              style={{ transform: 'translateZ(26px)' }}
              className="pointer-events-none hidden sm:block absolute -left-10 top-10 w-10 h-10 sm:w-11 sm:h-11 text-[#2563EB] -rotate-6"
              fill="none"
            >
              <path d="M32 10L44 24" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M16 26L34 33" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M14 45L32 42" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
            </svg>
          )}

          {/* ======================== WATERTIGHT 3D TITANIUM CHASSIS LAYERS ======================== */}
          {CHASSIS_SLICES.map((z) => (
            <div
              key={z}
              aria-hidden="true"
              style={{ transform: `translateZ(${z}px)` }}
              className={`pointer-events-none absolute inset-0 rounded-[46px] border ${
                Math.abs(z) >= 6
                  ? 'bg-[#B5BAC6] border-[#D4D8E2]'
                  : 'bg-[#8F96A4] border-[#A9AFBC]'
              }`}
            />
          ))}

          {/* Physical Side Hardware Buttons on Right Titanium Rail */}
          <div
            aria-hidden="true"
            style={{
              width: '18px',
              height: '58px',
              top: '132px',
              right: '-9px',
              transform: 'rotateY(90deg)',
            }}
            className="pointer-events-none absolute flex items-center justify-center"
          >
            <span className="h-14 w-2 rounded-full bg-[#686E7D] shadow-xs" />
          </div>
          <div
            aria-hidden="true"
            style={{
              width: '18px',
              height: '38px',
              top: '206px',
              right: '-9px',
              transform: 'rotateY(90deg)',
            }}
            className="pointer-events-none absolute flex items-center justify-center"
          >
            <span className="h-9 w-2 rounded-full bg-[#686E7D] shadow-xs" />
          </div>

          {/* ======================== FRONT FACE (+10px Z) ======================== */}
          <div
            style={{
              transform: 'translateZ(10px)',
              backfaceVisibility: 'hidden',
            }}
            className="absolute inset-0 rounded-[46px] bg-gradient-to-b from-[#E5E7EB] via-[#B4B9C4] to-[#8C92A0] p-[3.5px] shadow-[0_24px_50px_-16px_rgba(15,23,42,0.28)]"
          >
            {/* Matte Obsidian Bezel */}
            <div className="relative h-full w-full rounded-[42.5px] bg-[#11131A] p-[7.5px]">
              {/* Phone Screen Container */}
              <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[35px] bg-[#f3effb]">
                {/* Top Android Status Bar */}
                <div className="relative z-20 flex items-center justify-between px-5 pt-2.5 pb-1.5 bg-[#f3effb] text-[11px] font-semibold text-slate-800 tabular-nums select-none shrink-0">
                  <span>{deviceTime}</span>
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 top-2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-[#0F1117]"
                  />
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-end gap-[1.5px] h-2.5">
                      <span className="w-[2px] h-1 bg-slate-800 rounded-full" />
                      <span className="w-[2px] h-1.5 bg-slate-800 rounded-full" />
                      <span className="w-[2px] h-2 bg-slate-800 rounded-full" />
                      <span className="w-[2px] h-2.5 bg-slate-800 rounded-full" />
                    </div>
                    <Wifi className="w-3 h-3 stroke-[2.3]" />
                    <div className="w-4 h-2.5 rounded-[3px] border border-slate-800 p-[1px]">
                      <div className="h-full w-full rounded-[1px] bg-slate-800" />
                    </div>
                  </div>
                </div>

                {/* Lightweight Preview Card by Default (Zero Proxy Bandwidth); Live Portal Loads Only on Click */}
                <div className="relative flex-1 w-full overflow-hidden bg-[#f3effb]">
                  {!liveRequested ? (
                    <div className="flex h-full w-full flex-col justify-between p-4 text-left select-none">
                      <div>
                        {/* App Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <img
                              src={NOTEBASE_CONFIG.logoPath}
                              alt="NoteBase"
                              className="h-7 w-7 rounded-lg object-contain bg-white p-0.5 shadow-xs"
                            />
                            <div>
                              <p className="text-xs font-extrabold tracking-tight text-[#0F172A] leading-none">
                                NoteBase
                              </p>
                              <p className="text-[9px] font-medium text-slate-500 mt-0.5">
                                GEC Barmer Companion
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => setShow3DLogo(true)}
                            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-700 border border-slate-200/80 shadow-2xs hover:bg-slate-50 cursor-pointer"
                          >
                            <Search className="h-2.5 w-2.5" />
                            <span>Search</span>
                          </button>
                        </div>

                        {/* Quick 4-Step Finder Preview */}
                        <div className="mt-3.5 rounded-2xl bg-white p-3 border border-slate-200/80 shadow-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Quick Finder
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-semibold text-emerald-700">
                              <Sparkles className="h-2.5 w-2.5" />
                              Free · No Login
                            </span>
                          </div>
                          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                            {[
                              { label: 'Year', value: '1st – 4th Year' },
                              { label: 'Branch', value: '7 Branches' },
                              { label: 'Semester', value: 'Sem 1 – 8' },
                              { label: 'Mode', value: 'Offline Ready' },
                            ].map((item) => (
                              <div
                                key={item.label}
                                className="rounded-xl bg-[#F8FAFC] px-2.5 py-1.5 border border-slate-200/70"
                              >
                                <p className="text-[8px] font-semibold uppercase tracking-wide text-slate-400">
                                  {item.label}
                                </p>
                                <p className="text-[10px] font-bold text-[#0F172A] truncate">
                                  {item.value}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Resource Tiles */}
                        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                          {[
                            { title: 'Notes', Icon: BookOpen },
                            { title: 'PYQs', Icon: FileText },
                            { title: 'Lectures', Icon: Video },
                          ].map(({ title, Icon }) => (
                            <div
                              key={title}
                              className="flex flex-col items-center justify-center gap-1 rounded-xl bg-white py-2.5 border border-slate-200/70 shadow-2xs"
                            >
                              <Icon className="h-3.5 w-3.5 text-[#111827]" />
                              <span className="text-[10px] font-semibold text-slate-700">
                                {title}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* On-demand Live Preview & Direct Portal Actions */}
                      <div className="flex flex-col gap-1.5 pt-2">
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => setLiveRequested(true)}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#111827] px-3 py-2 text-[11px] font-semibold text-white shadow-xs hover:bg-[#1E293B] transition-colors cursor-pointer"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>Load Live App Preview</span>
                        </button>
                        <a
                          href={NOTEBASE_CONFIG.webAppUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onPointerDown={(e) => e.stopPropagation()}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-[10px] font-semibold text-slate-700 border border-slate-200/80 hover:bg-slate-50 transition-colors"
                        >
                          <span>Open Full Web Portal</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <>
                      {!loaded && (
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#f3effb] px-6 text-center">
                          <img
                            src={NOTEBASE_CONFIG.logoPath}
                            alt="NoteBase"
                            referrerPolicy="no-referrer"
                            className={`h-12 w-12 object-contain rounded-xl ${
                              loadTimedOut ? '' : 'animate-pulse'
                            }`}
                          />
                          <span className="text-xs font-medium text-slate-500">
                            {loadTimedOut
                              ? 'Preview taking longer than expected.'
                              : 'Loading NoteBase…'}
                          </span>
                          {loadTimedOut && (
                            <a
                              href={NOTEBASE_CONFIG.webAppUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onPointerDown={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-xs hover:bg-[#1E293B] transition-colors"
                            >
                              <span>Open NoteBase</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      )}

                      <iframe
                        ref={iframeRef}
                        src="/live-notebase"
                        title="NoteBase Live App"
                        onLoad={() => {
                          setLoaded(true);
                          setLoadTimedOut(false);
                          attachIframeListeners();
                        }}
                        allow="fullscreen; clipboard-write"
                        className={`origin-top-left border-0 w-[380px] h-[700px] sm:h-[705px] scale-[0.637] sm:scale-[0.8] ${
                          isDragging ? 'pointer-events-none' : 'pointer-events-auto'
                        }`}
                      />
                    </>
                  )}

                  {/* Subtle Specular Glass Reflection Across Screen */}
                  <motion.div
                    aria-hidden="true"
                    style={{ left: sheenX }}
                    className="pointer-events-none absolute top-0 -bottom-10 w-24 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                  />

                  {/* Interactive 3D NoteBase Logo Showcase triggered on Search touch */}
                  <AnimatePresence>
                    {show3DLogo && (
                      <Suspense fallback={null}>
                        <Logo3DShowcase onBack={() => setShow3DLogo(false)} />
                      </Suspense>
                    )}
                  </AnimatePresence>
                </div>

                {/* Bottom Gesture Indicator */}
                <div className="relative z-20 flex justify-center bg-[#f3effb] pb-2 pt-1 shrink-0 select-none">
                  <span className="h-1 w-24 rounded-full bg-slate-900/20" />
                </div>
              </div>
            </div>
          </div>

          {/* ======================== GOOGLE PIXEL BACK PLATE (-10px Z) ======================== */}
          <div
            style={{
              transform: 'rotateY(180deg) translateZ(10px)',
              backfaceVisibility: 'hidden',
            }}
            className="absolute inset-0 rounded-[46px] bg-gradient-to-b from-[#D6DAE4] via-[#A9B0BE] to-[#878E9D] p-[3.5px] shadow-2xl"
          >
            <div className="relative flex h-full w-full flex-col items-center justify-center rounded-[42.5px] bg-gradient-to-br from-[#20242E] via-[#171A22] to-[#111319] border border-white/10 overflow-hidden">
              {/* Subtle Matte Frosted Back Glass Light Sweep */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_18%,rgba(255,255,255,0.08),transparent_55%)]"
              />

              {/* Signature Google Pixel Horizontal Floating Camera Bar */}
              <div className="absolute left-4 right-4 top-11 rounded-full bg-gradient-to-b from-[#DCE0EA] via-[#A6ADB9] to-[#6E7483] p-[3px] shadow-[0_14px_28px_-6px_rgba(0,0,0,0.7),0_2px_4px_rgba(255,255,255,0.18)]">
                <div className="flex items-center justify-between rounded-full bg-gradient-to-b from-[#11131A] to-[#07090D] px-3.5 py-2.5 sm:px-4 sm:py-3 ring-1 ring-white/10">
                  {/* Left Pill Optical Lens Array (Wide + Ultrawide + Periscope Telephoto) */}
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    {/* Main Wide Lens */}
                    <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#06080D] ring-[1.5px] ring-slate-600/70 shadow-inner">
                      <div className="flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-tr from-[#0F172A] via-[#1E293B] to-[#38BDF8]/45">
                        <span className="h-1.5 w-1.5 rounded-full bg-sky-200/50 -translate-x-0.5 -translate-y-0.5" />
                      </div>
                    </div>

                    {/* Ultrawide Lens */}
                    <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[#06080D] ring-[1.5px] ring-slate-600/65 shadow-inner">
                      <div className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-gradient-to-tr from-[#0F172A] via-[#312E81]/60 to-[#818CF8]/45">
                        <span className="h-1 w-1 rounded-full bg-indigo-200/50" />
                      </div>
                    </div>

                    {/* Pixel Pro Periscope Telephoto Lens (Rounded-Square Optical Window) */}
                    <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#06080D] ring-[1.5px] ring-slate-600/70 shadow-inner">
                      <div className="flex h-4 w-4 items-center justify-center rounded-[4px] bg-gradient-to-tr from-[#090C14] via-[#1E293B] to-[#6366F1]/45 ring-1 ring-white/10">
                        <span className="h-1.5 w-1.5 rounded-full bg-sky-100/40" />
                      </div>
                    </div>
                  </div>

                  {/* Right Stack: Dual-Tone LED Flash + Temperature Sensor */}
                  <div className="flex flex-col items-center justify-center gap-1.5 pr-1">
                    <span className="h-3 w-3 rounded-full bg-gradient-to-br from-[#FEF3C7] via-[#FDE68A] to-[#D97706]/80 ring-1 ring-white/35 shadow-xs" />
                    <span className="h-2 w-2 rounded-full bg-[#1E222D] ring-1 ring-slate-500/70" />
                  </div>
                </div>
              </div>

              {/* Embossed Center NoteBase Logo & Attribution on Pixel Back Glass */}
              <div className="relative z-10 mt-14 flex flex-col items-center gap-2 text-center px-6">
                <div className="h-16 w-16 rounded-2xl bg-white/95 p-1.5 shadow-[0_12px_28px_-6px_rgba(0,0,0,0.55)]">
                  <img
                    src={NOTEBASE_CONFIG.logoPath}
                    alt="NoteBase"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
                <span className="font-display text-sm font-bold tracking-wider text-white/85 mt-0.5">
                  NoteBase
                </span>
                <span className="text-[11px] font-medium tracking-wide text-white/55">
                  Designed by {NOTEBASE_CONFIG.creatorName}
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
        </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
