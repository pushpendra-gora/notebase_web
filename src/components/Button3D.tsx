import { ReactNode, useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useSpring } from 'motion/react';

interface Button3DProps {
  onClick: () => void;
  children: ReactNode;
  rounded?: '2xl' | 'full';
  className?: string;
  /** Spin the extruded 3D button body across multi-waypoint launch flight */
  launchSpin?: boolean;
  /** Trigger a smooth damped 3D oscillation whenever the button enters the viewport, then settle stable */
  oscillateOnEnter?: boolean;
  /** Optional delay (seconds) before oscillation begins */
  oscillateDelay?: number;
  launchReady?: boolean;
  /** Label shown on the 3D button's reverse face when flipped */
  backLabel?: string;
  /** Stretch to full container width on small mobile screens */
  fullWidthMobile?: boolean;
}

const DRAG_THRESHOLD_PX = 12;
const EXTRUSION_SLICES = [6, 3, 0, -3, -6];

export function Button3D({
  onClick,
  children,
  rounded = '2xl',
  className = '',
  launchSpin = false,
  oscillateOnEnter = false,
  oscillateDelay = 0.08,
  launchReady = true,
  backLabel = 'NoteBase APK',
  fullWidthMobile = false,
}: Button3DProps) {
  const wrapRef = useRef<HTMLButtonElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef(0);

  const targetRotX = useMotionValue(launchSpin ? 46 : 0);
  const targetRotY = useMotionValue(launchSpin ? -1080 : 0);
  const targetRotZ = useMotionValue(launchSpin ? -28 : 0);
  const targetLift = useMotionValue(0);

  const smoothRotX = useSpring(targetRotX, { stiffness: 190, damping: 18, mass: 0.72 });
  const smoothRotY = useSpring(targetRotY, { stiffness: 190, damping: 18, mass: 0.72 });
  const smoothRotZ = useSpring(targetRotZ, { stiffness: 190, damping: 18, mass: 0.72 });
  const smoothLift = useSpring(targetLift, { stiffness: 220, damping: 22 });

  const stateRef = useRef<{
    active: boolean;
    dragged: boolean;
    startX: number;
    startY: number;
    prevX: number;
    prevY: number;
    startTime: number;
  }>({
    active: false,
    dragged: false,
    startX: 0,
    startY: 0,
    prevX: 0,
    prevY: 0,
    startTime: 0,
  });

  const returnAnimsRef = useRef<Array<{ stop: () => void }>>([]);
  const wasVisibleRef = useRef(false);

  const stopReturnAnims = () => {
    returnAnimsRef.current.forEach((anim) => anim.stop());
    returnAnimsRef.current = [];
  };

  useEffect(() => {
    if (!launchSpin || !launchReady) return;
    stopReturnAnims();
    targetRotX.set(46);
    targetRotY.set(-1080);
    targetRotZ.set(-28);

    const tourTimes = [0, 0.18, 0.36, 0.54, 0.72, 0.87, 1];
    returnAnimsRef.current = [
      animate(targetRotY, [-1080, -860, -640, -430, -230, -75, 0], {
        duration: 3.1,
        delay: 0.12,
        times: tourTimes,
        ease: 'easeInOut',
      }),
      animate(targetRotX, [46, -34, 30, -32, 24, -14, 0], {
        duration: 3.1,
        delay: 0.12,
        times: tourTimes,
        ease: 'easeInOut',
      }),
      animate(targetRotZ, [-28, 22, -24, 20, -16, 10, 0], {
        duration: 3.1,
        delay: 0.12,
        times: tourTimes,
        ease: 'easeInOut',
      }),
    ];

    return () => stopReturnAnims();
  }, [launchSpin, launchReady, targetRotX, targetRotY, targetRotZ]);

  useEffect(() => {
    if (!oscillateOnEnter || !launchReady) {
      wasVisibleRef.current = false;
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const el = wrapRef.current;
    if (!el) return;

    const triggerDampedOscillation = () => {
      if (stateRef.current.active) return;
      stopReturnAnims();
      const oscTimes = [0, 0.2, 0.42, 0.65, 0.84, 1];
      returnAnimsRef.current = [
        animate(targetRotY, [0, -16, 12, -7, 2.5, 0], {
          duration: 0.95,
          delay: oscillateDelay,
          times: oscTimes,
          ease: 'easeInOut',
        }),
        animate(targetRotZ, [0, -4.2, 3.2, -1.8, 0.7, 0], {
          duration: 0.95,
          delay: oscillateDelay,
          times: oscTimes,
          ease: 'easeInOut',
        }),
        animate(targetLift, [0, -4.5, 1.8, -2, 0.6, 0], {
          duration: 0.95,
          delay: oscillateDelay,
          times: oscTimes,
          ease: 'easeInOut',
        }),
      ];
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible && !wasVisibleRef.current) {
          wasVisibleRef.current = true;
          triggerDampedOscillation();
        } else if (!isVisible) {
          wasVisibleRef.current = false;
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      stopReturnAnims();
    };
  }, [oscillateOnEnter, oscillateDelay, launchReady, targetLift, targetRotX, targetRotY, targetRotZ]);

  useEffect(() => {
    return () => {
      stopReturnAnims();
      window.clearTimeout(suppressTimerRef.current);
    };
  }, []);

  const radiusClass = rounded === 'full' ? 'rounded-full' : 'rounded-2xl';

  const handleMouseEnter = () => {
    if (stateRef.current.active) return;
    stopReturnAnims();
    targetLift.set(-2);
    targetRotX.set(7);
    targetRotY.set(-6);
    targetRotZ.set(0);
  };

  const handleMouseLeave = () => {
    if (stateRef.current.active) return;
    targetLift.set(0);
    stopReturnAnims();
    returnAnimsRef.current = [
      animate(targetRotX, 0, { duration: 0.65, ease: [0.22, 1, 0.36, 1] }),
      animate(targetRotY, 0, { duration: 0.65, ease: [0.22, 1, 0.36, 1] }),
      animate(targetRotZ, 0, { duration: 0.65, ease: [0.22, 1, 0.36, 1] }),
    ];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stopReturnAnims();
    suppressClickRef.current = false;
    targetLift.set(2);
    stateRef.current = {
      active: true,
      dragged: false,
      startX: e.clientX,
      startY: e.clientY,
      prevX: e.clientX,
      prevY: e.clientY,
      startTime: performance.now(),
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = stateRef.current;
    if (!st.active) return;

    const totalDist = Math.hypot(e.clientX - st.startX, e.clientY - st.startY);
    if (!st.dragged && totalDist >= DRAG_THRESHOLD_PX) {
      st.dragged = true;
      setIsDragging(true);
      targetLift.set(0);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer capture errors
      }
    }

    if (!st.dragged) return;

    const dx = e.clientX - st.prevX;
    const dy = e.clientY - st.prevY;

    const rect = wrapRef.current?.getBoundingClientRect();
    if (rect) {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rx = (e.clientX - cx) / (rect.width / 2);
      const ry = (e.clientY - cy) / (rect.height / 2);
      const cross = rx * dy - ry * dx;
      targetRotZ.set(targetRotZ.get() + cross * 0.28);
    }

    targetRotY.set(targetRotY.get() + dx * 0.9);
    targetRotX.set(targetRotX.get() - dy * 0.9);

    st.prevX = e.clientX;
    st.prevY = e.clientY;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = stateRef.current;
    if (!st.active) return;

    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    }

    const totalDist = Math.hypot(e.clientX - st.startX, e.clientY - st.startY);
    const elapsedMs = performance.now() - st.startTime;
    const wasDragged = st.dragged && !(elapsedMs < 240 && totalDist < 18);
    st.active = false;
    st.dragged = false;
    setIsDragging(false);
    targetLift.set(0);

    if (wasDragged) {
      suppressClickRef.current = true;
      window.clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 150);
    }

    // Slowly & smoothly glide back to resting pose on release
    stopReturnAnims();
    returnAnimsRef.current = [
      animate(targetRotX, 0, { duration: 1.35, ease: [0.22, 1, 0.36, 1] }),
      animate(targetRotY, 0, { duration: 1.35, ease: [0.22, 1, 0.36, 1] }),
      animate(targetRotZ, 0, { duration: 1.35, ease: [0.22, 1, 0.36, 1] }),
    ];
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = stateRef.current;
    if (!st.active) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    }
    st.active = false;
    st.dragged = false;
    setIsDragging(false);
    targetLift.set(0);
    stopReturnAnims();
    returnAnimsRef.current = [
      animate(targetRotX, 0, { duration: 0.85, ease: [0.22, 1, 0.36, 1] }),
      animate(targetRotY, 0, { duration: 0.85, ease: [0.22, 1, 0.36, 1] }),
      animate(targetRotZ, 0, { duration: 0.85, ease: [0.22, 1, 0.36, 1] }),
    ];
  };

  const handleNativeClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    onClick();
  };

  return (
    <button
      ref={wrapRef}
      type="button"
      onClick={handleNativeClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      className={`relative ${
        fullWidthMobile ? 'block w-full sm:inline-block sm:w-auto' : 'inline-block'
      } appearance-none bg-transparent p-0 border-0 text-left select-none touch-manipulation [perspective:1000px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] focus-visible:ring-offset-2 ${radiusClass} ${
        isDragging ? 'cursor-grabbing' : 'cursor-pointer'
      }`}
    >
      <motion.div
        style={{
          y: smoothLift,
          rotateX: smoothRotX,
          rotateY: smoothRotY,
          rotateZ: smoothRotZ,
          transformStyle: 'preserve-3d',
        }}
        className={`relative ${
          fullWidthMobile ? 'block w-full sm:inline-block sm:w-auto' : 'inline-block'
        }`}
      >
        {/* Dynamic Ground Shadow */}
        <span
          aria-hidden="true"
          style={{ transform: 'translateZ(-14px) translateY(8px)' }}
          className={`pointer-events-none absolute inset-0 bg-slate-900/20 shadow-[0_8px_18px_rgba(15,23,42,0.22)] ${radiusClass}`}
        />

        {/* Dense Solid 3D Extruded Depth Slices (watertight rounded edges) */}
        {EXTRUSION_SLICES.map((z) => (
          <span
            key={z}
            aria-hidden="true"
            style={{ transform: `translateZ(${z}px)` }}
            className={`nb-btn3d-side pointer-events-none absolute inset-0 border ${
              z > 0
                ? 'bg-[#1F2937] border-slate-600/50'
                : 'bg-[#090D16] border-slate-800/70'
            } ${radiusClass}`}
          />
        ))}

        {/* Finished Back Face (-7px Z) */}
        <span
          aria-hidden="true"
          style={{
            transform: 'rotateY(180deg) translateZ(7px)',
            backfaceVisibility: 'hidden',
          }}
          className={`nb-btn3d-side pointer-events-none absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#1F2937] to-[#0F172A] border border-white/15 text-xs font-bold tracking-wider text-white/85 ${radiusClass}`}
        >
          {backLabel}
        </span>

        {/* Crisp Anodized Obsidian Front Face (+7px Z) */}
        <span
          style={{
            transform: 'translateZ(7px)',
            backfaceVisibility: 'hidden',
          }}
          className={`nb-btn3d-face group relative overflow-hidden inline-flex ${
            fullWidthMobile ? 'w-full sm:w-auto' : ''
          } items-center justify-center gap-2.5 bg-gradient-to-b from-[#232A3B] via-[#111827] to-[#080C15] border border-white/20 text-base font-semibold tracking-[-0.01em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_14px_28px_-10px_rgba(15,23,42,0.5)] whitespace-nowrap shrink-0 ${radiusClass} ${className}`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 group-hover:translate-x-full"
          />
          {children}
        </span>
      </motion.div>
    </button>
  );
}
