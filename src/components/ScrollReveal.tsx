import { ReactNode, useEffect, useRef } from 'react';
import {
  clamp01,
  computeElementScrollScatter,
  ScrollScatterSample,
  subscribeScrollTask,
} from '../hooks/usePartScrollProgress';

interface ScrollRevealProps {
  children: ReactNode;
  direction?: 'up' | 'down' | 'left' | 'right' | 'scale' | 'tilt-left' | 'tilt-right';
  /** Subtle wave offset (0..0.2) across sibling columns/cards */
  delay?: number;
  distance?: number;
  isFooter?: boolean;
  enabled?: boolean;
  immediate?: boolean;
  className?: string;
  innerClassName?: string;
  /** Retained for prop compatibility */
  duration?: number;
  exitDuration?: number;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function ScrollReveal({
  children,
  direction = 'up',
  delay = 0,
  distance = 52,
  isFooter = false,
  enabled = true,
  immediate = false,
  className = '',
  innerClassName = '',
}: ScrollRevealProps) {
  // Static outer measurement wrapper NEVER translates -> 100% jitter-free scroll scrubbing
  const triggerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  const curArrangeRef = useRef(immediate ? 1 : 0);
  const hasSettledOnceRef = useRef(immediate);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      const inner = innerRef.current;
      if (inner) {
        inner.style.transform = 'none';
        inner.style.opacity = '1';
      }
      return;
    }

    const stagger = Math.min(delay * 0.85, 0.2);

    const applyPose = (arrange: number, exitSide: 'top' | 'bottom') => {
      const inner = innerRef.current;
      if (!inner) return;

      // scatterAmount: 0 = 100% arranged, 1 = 100% scattered & vanished
      const scatter = 1 - easeOutCubic(clamp01(arrange));
      const ySign = exitSide === 'top' ? -1 : 1;

      let tx = 0;
      let ty = 0;
      let rot = 0;
      let scale = 1;

      switch (direction) {
        case 'down':
          ty = (exitSide === 'top' ? -distance * 1.45 : -distance * 0.95) * scatter;
          rot = (exitSide === 'top' ? -4 : 3) * scatter;
          scale = 1 - 0.2 * scatter;
          break;
        case 'left':
          tx = distance * 2.1 * scatter;
          ty = ySign * 46 * scatter;
          rot = (exitSide === 'top' ? 11 : -8) * scatter;
          scale = 1 - 0.24 * scatter;
          break;
        case 'right':
          tx = -distance * 2.1 * scatter;
          ty = ySign * 46 * scatter;
          rot = (exitSide === 'top' ? -11 : 8) * scatter;
          scale = 1 - 0.24 * scatter;
          break;
        case 'tilt-left':
          tx = -distance * 2.35 * scatter;
          ty = ySign * 56 * scatter;
          rot = (exitSide === 'top' ? -14 : 10) * scatter;
          scale = 1 - 0.26 * scatter;
          break;
        case 'tilt-right':
          tx = distance * 2.35 * scatter;
          ty = ySign * 56 * scatter;
          rot = (exitSide === 'top' ? 14 : -10) * scatter;
          scale = 1 - 0.26 * scatter;
          break;
        case 'scale':
          ty = ySign * 56 * scatter;
          rot = (exitSide === 'top' ? -6 : 5) * scatter;
          scale = 1 - 0.28 * scatter;
          break;
        case 'up':
        default:
          ty = ySign * distance * 1.6 * scatter;
          rot = (exitSide === 'top' ? 3.5 : -3.5) * scatter;
          scale = 1 - 0.22 * scatter;
          break;
      }

      // Keep element 100% BRIGHT through the first 55% of scattering so mid-air scatter is vividly visible,
      // then smoothly dissolve from 0.45 -> 0 as it completes scattering away!
      const opacity = clamp01(arrange / 0.45);

      if (scatter < 0.001) {
        inner.style.transform = 'none';
        inner.style.opacity = '1';
      } else if (arrange <= 0.002) {
        inner.style.opacity = '0';
      } else {
        inner.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
        inner.style.opacity = opacity.toFixed(3);
      }
    };

    let target: ScrollScatterSample = { arrange: 0, exitSide: 'bottom' };
    let hasTrigger = false;
    let hasInitialized = false;
    let lastAppliedArrange = -1;
    let lastAppliedSide: 'top' | 'bottom' = 'bottom';

    const unsub = subscribeScrollTask({
      read: (metrics) => {
        const trigger = triggerRef.current;
        if (!trigger) {
          hasTrigger = false;
          return;
        }
        hasTrigger = true;
        target = enabled
          ? computeElementScrollScatter(trigger, { isFooter, stagger }, metrics)
          : { arrange: 0, exitSide: 'bottom' };
      },
      write: (dt) => {
        if (!hasTrigger) return false;

        const prev = curArrangeRef.current;
        const lambda = !hasSettledOnceRef.current && target.arrange > prev ? 10.5 : 16.5;
        const alpha = 1 - Math.exp(-lambda * dt);
        let next = !hasInitialized && (window.scrollY || 0) <= 2
          ? target.arrange
          : prev + (target.arrange - prev) * alpha;
        hasInitialized = true;

        const moving = Math.abs(target.arrange - next) > 0.0015;
        if (!moving) {
          next = target.arrange;
          if (enabled && next >= 0.99) hasSettledOnceRef.current = true;
        }

        curArrangeRef.current = next;

        // Skip redundant DOM style mutations when offscreen/settled value hasn't changed
        if (
          Math.abs(next - lastAppliedArrange) > 0.0005 ||
          target.exitSide !== lastAppliedSide
        ) {
          lastAppliedArrange = next;
          lastAppliedSide = target.exitSide;
          applyPose(next, target.exitSide);
        }

        return moving;
      },
    });

    return unsub;
  }, [direction, delay, distance, isFooter, enabled]);

  return (
    <div ref={triggerRef} className={className}>
      <div
        ref={innerRef}
        className={`${immediate ? '' : 'opacity-0 '} ${
          innerClassName || (className.includes('h-full') ? 'h-full' : '')
        }`}
      >
        {children}
      </div>
    </div>
  );
}
