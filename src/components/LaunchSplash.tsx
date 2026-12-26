import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { NOTEBASE_CONFIG } from '../config/notebaseConfig';
import { BrandLogo } from './BrandLogo';

interface LaunchSplashProps {
  onComplete: () => void;
}

const SPLASH_DURATION_MS = 950;

export function LaunchSplash({ onComplete }: LaunchSplashProps) {
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const finish = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      onCompleteRef.current();
    };

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      finish();
      return;
    }

    let cancelled = false;
    let minTimeDone = false;
    let fontsDone = typeof document === 'undefined' || !('fonts' in document);

    const tryFinish = () => {
      if (!cancelled && minTimeDone && fontsDone) {
        finish();
      }
    };

    const timer = window.setTimeout(() => {
      minTimeDone = true;
      tryFinish();
    }, SPLASH_DURATION_MS);

    // Cap font wait so slow networks never stall the splash past 1.35s
    const hardCapTimer = window.setTimeout(() => {
      fontsDone = true;
      minTimeDone = true;
      tryFinish();
    }, 1350);

    if (!fontsDone && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        fontsDone = true;
        tryFinish();
      });
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(hardCapTimer);
    };
  }, []);

  return (
    <motion.div
      key="launch-splash"
      initial={{ opacity: 1 }}
      exit={{
        opacity: 0,
        scale: 1.02,
        transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] },
      }}
      aria-hidden="true"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#FBFAFE] select-none pointer-events-none"
    >
      {/* Subtle architectural micro-dot surface + zero-cost radial studio aura */}
      <div className="pointer-events-none absolute inset-0 surface-grid opacity-80 [mask-image:radial-gradient(ellipse_60%_55%_at_50%_50%,#000_35%,transparent_100%)]" />
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1.05 }}
        exit={{ opacity: 0, scale: 1.15 }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute h-[380px] w-[380px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(224,231,255,0.85) 0%, rgba(237,233,254,0.5) 45%, transparent 72%)',
        }}
      />

      {/* Center GPU-Composited 3D Flip Logo & Brand Reveal */}
      <motion.div
        exit={{
          y: -28,
          opacity: 0,
          scale: 0.96,
          transition: { duration: 0.26, ease: [0.4, 0, 0.2, 1] },
        }}
        className="relative z-10 flex flex-col items-center text-center px-6"
      >
        <div style={{ perspective: 1000 }} className="relative flex items-center justify-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.88, rotateY: -90, rotateX: 8 }}
            animate={{ opacity: 1, scale: 1, rotateY: 0, rotateX: 0 }}
            transition={{
              duration: 0.7,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="rounded-[30px] bg-gradient-to-br from-[#1E293B] via-[#0F172A] to-[#070B14] p-3.5 shadow-[0_28px_56px_-16px_rgba(15,23,42,0.45)] ring-1 ring-white/20"
          >
            <div className="nb-preserve-light rounded-[20px] bg-white p-2 shadow-inner">
              <BrandLogo size="xl" className="ring-0 shadow-none" />
            </div>
          </motion.div>
        </div>

        {/* Soft Ground Shadow */}
        <motion.div
          initial={{ opacity: 0, scaleX: 0.5 }}
          animate={{ opacity: 0.55, scaleX: 1 }}
          transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="mt-4 h-3 w-28 rounded-full"
          style={{
            background: 'radial-gradient(ellipse, rgba(15,23,42,0.28) 0%, transparent 70%)',
          }}
        />

        {/* Masked Wordmark Slide-Up */}
        <div className="mt-3 overflow-hidden">
          <motion.h2
            initial={{ y: '115%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{ duration: 0.45, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#0F172A]"
          >
            {NOTEBASE_CONFIG.appName}
          </motion.h2>
        </div>

        {/* Masked College Subtitle Reveal */}
        <div className="mt-1.5 overflow-hidden">
          <motion.p
            initial={{ y: '115%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{ duration: 0.42, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-[#4F46E5]"
          >
            Government Engineering College Barmer
          </motion.p>
        </div>

        {/* Crisp Reveal Accent Bar */}
        <div className="mt-4 h-1 w-32 overflow-hidden rounded-full bg-slate-200/80">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.92, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            style={{
              background: 'linear-gradient(90deg, var(--nb-accent), var(--nb-accent-2))',
            }}
            className="h-full w-full origin-left rounded-full"
          />
        </div>
      </motion.div>
    </motion.div>
  );
}
