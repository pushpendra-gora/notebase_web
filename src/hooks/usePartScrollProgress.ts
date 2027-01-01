import { MutableRefObject, RefObject, useEffect, useRef, useState } from 'react';

export interface ScrollScatterOptions {
  /** Wider scatter travel band for tall 3D canvases */
  isStage?: boolean;
  /** Keep footer reliably arranged at the very bottom of the page */
  isFooter?: boolean;
  /** Gate entrance behind launch splash completion */
  enabled?: boolean;
  /** Optional stagger offset (0..0.22) so neighboring cards peel apart in a crisp wave */
  stagger?: number;
}

export interface ScrollScatterSample {
  /** 0 = completely scattered & gone, 1 = 100% arranged & steady */
  arrange: number;
  /** Which viewport edge is driving the scatter */
  exitSide: 'top' | 'bottom';
}

interface FrameMetrics {
  vh: number;
  navH: number;
  scrollY: number;
  docHeight: number;
}

interface FrameTask {
  /** Phase 1: Pure DOM layout read (getBoundingClientRect) — ZERO style writes */
  read: (metrics: FrameMetrics) => void;
  /** Phase 2: Pure style / WebGL writes — ZERO layout reads. Returns true while still damping */
  write: (dt: number) => boolean;
}

const subscribers = new Set<FrameTask>();
let rafId = 0;
let lastFrameTime = 0;
let listenersBound = false;
let cachedDocHeight = 0;
let docHeightDirty = true;

export function wakeScrollTasks() {
  docHeightDirty = true;
  wakeLoop();
}

function wakeLoop() {
  if (rafId || typeof window === 'undefined') return;
  lastFrameTime = performance.now();
  const step = (now: number) => {
    rafId = 0;
    const dt = Math.min(Math.max((now - lastFrameTime) / 1000, 0.001), 0.05);
    lastFrameTime = now;

    if (docHeightDirty || cachedDocHeight === 0) {
      cachedDocHeight = document.documentElement.scrollHeight || window.innerHeight || 800;
      docHeightDirty = false;
    }

    // Read viewport & document metrics ONCE per frame instead of once per subscriber
    const metrics: FrameMetrics = {
      vh: window.innerHeight || 800,
      navH: window.innerWidth < 640 ? 64 : 72,
      scrollY: window.scrollY || window.pageYOffset || 0,
      docHeight: cachedDocHeight,
    };

    // PHASE 1: Batch ALL DOM reads first (single layout calculation for entire page)
    subscribers.forEach((task) => {
      task.read(metrics);
    });

    // PHASE 2: Batch ALL DOM writes & WebGL updates after reads (zero forced reflows!)
    let anyActive = false;
    subscribers.forEach((task) => {
      if (task.write(dt)) anyActive = true;
    });

    if (anyActive && subscribers.size > 0) {
      rafId = window.requestAnimationFrame(step);
    }
  };
  rafId = window.requestAnimationFrame(step);
}

function bindGlobalListeners() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  const onResize = () => {
    docHeightDirty = true;
    wakeLoop();
  };
  window.addEventListener('scroll', wakeLoop, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
}

function unbindIfEmpty() {
  if (!listenersBound || subscribers.size > 0 || typeof window === 'undefined') return;
  listenersBound = false;
  window.removeEventListener('scroll', wakeLoop);
  if (rafId) {
    window.cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

export function subscribeScrollTask(task: FrameTask): () => void {
  bindGlobalListeners();
  subscribers.add(task);
  wakeLoop();
  return () => {
    subscribers.delete(task);
    unbindIfEmpty();
  };
}

export function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

export function computeElementScrollScatter(
  el: HTMLElement,
  { isStage = false, isFooter = false, stagger = 0 }: ScrollScatterOptions = {},
  metrics?: FrameMetrics,
): ScrollScatterSample {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    return { arrange: 0, exitSide: 'bottom' };
  }

  const vh = metrics ? metrics.vh : window.innerHeight || 800;
  const navH = metrics ? metrics.navH : window.innerWidth < 640 ? 64 : 72;
  const scrollY = metrics ? metrics.scrollY : window.scrollY || window.pageYOffset || 0;
  const docHeight = metrics ? metrics.docHeight : document.documentElement.scrollHeight || vh;

  const center = rect.top + rect.height / 2;
  const docCenter = center + scrollY;

  // --- TOP SCATTER ZONE (scrolling down) ---
  const normalTopStart = isStage
    ? navH + Math.min(310, vh * 0.37)
    : navH + Math.min(255, vh * 0.31);
  const normalTopEnd = isStage ? navH - 70 : navH - 22;

  // Elements that naturally sit near the top of the document start 100% arranged at scrollY = 0
  // and begin scattering smoothly the instant the user scrolls down
  let effTopStart = normalTopStart;
  let effTopEnd = normalTopEnd;
  if (docCenter < normalTopStart + 4) {
    effTopStart = docCenter - 4;
    const minSpan = isStage ? 210 : 145;
    effTopEnd = Math.min(normalTopEnd, effTopStart - minSpan);
  }

  // --- BOTTOM ENTRY / SCATTER ZONE ---
  const normalBottomEnd = isStage
    ? vh - Math.min(240, vh * 0.3)
    : vh - Math.min(210, vh * 0.26);
  const normalBottomStart = isStage ? vh + 70 : vh + 36;

  // Elements near the bottom of the document (e.g. Footer) must reach 100% arranged at max scroll
  const distFromDocBottom = Math.max(0, docHeight - docCenter);
  const minPossibleCenter = vh - distFromDocBottom;
  let effBottomEnd = normalBottomEnd;
  let effBottomStart = normalBottomStart;

  if (isFooter || minPossibleCenter > normalBottomEnd - 6) {
    effBottomEnd = Math.max(navH + 40, minPossibleCenter + 6);
    effBottomStart = Math.max(effBottomEnd + (isStage ? 180 : 135), vh + 24);
  }

  let topFactor = clamp01((center - effTopEnd) / Math.max(1, effTopStart - effTopEnd));
  let bottomFactor = clamp01(
    (effBottomStart - center) / Math.max(1, effBottomStart - effBottomEnd),
  );

  // Guarantee exact 1.0 at extreme scroll bounds so resting top/bottom elements are always razor crisp
  if (scrollY <= 1 && docCenter <= vh - 30) {
    topFactor = 1;
    if (docCenter <= effBottomEnd + 30) bottomFactor = 1;
  }
  if (isFooter && scrollY + vh >= docHeight - 6) {
    bottomFactor = 1;
  }

  let arrange = Math.min(topFactor, bottomFactor);
  const exitSide: 'top' | 'bottom' = topFactor < bottomFactor ? 'top' : 'bottom';

  if (stagger > 0 && arrange > 0 && arrange < 1) {
    const s = Math.min(stagger, 0.22);
    arrange = clamp01((arrange - s) / (1 - s));
  }

  return { arrange, exitSide };
}

/**
 * Provides a zero-re-render, strictly read/write-batched scroll-scrubbed progress ref (0..1)
 * so scrolling across 45+ animated elements causes only 1 layout calculation per frame (zero thrashing).
 */
export function useScrollScrubRef(
  ref: RefObject<HTMLElement | null>,
  options: ScrollScatterOptions,
  onProgress?: (progress: number, exitSide: 'top' | 'bottom') => void,
): MutableRefObject<ScrollScatterSample> {
  const sampleRef = useRef<ScrollScatterSample>({
    arrange: 0,
    exitSide: 'bottom',
  });
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  const { isStage = false, isFooter = false, enabled = true, stagger = 0 } = options;
  const hasLaunchedRef = useRef(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      sampleRef.current.arrange = 1;
      sampleRef.current.exitSide = 'bottom';
      hasLaunchedRef.current = true;
      onProgressRef.current?.(1, 'bottom');
      return;
    }

    let targetSample: ScrollScatterSample = { arrange: 0, exitSide: 'bottom' };
    let hasElement = false;
    let hasNotified = false;

    const unsub = subscribeScrollTask({
      read: (metrics) => {
        const el = ref.current;
        if (!el) {
          hasElement = false;
          return;
        }
        hasElement = true;
        targetSample = enabled
          ? computeElementScrollScatter(el, { isStage, isFooter, stagger }, metrics)
          : { arrange: 0, exitSide: 'bottom' };
      },
      write: (dt) => {
        if (!hasElement) return false;

        if (enabled && targetSample.arrange > 0.98 && sampleRef.current.arrange > 0.96) {
          hasLaunchedRef.current = true;
        }

        const prev = sampleRef.current.arrange;
        const lambda = !hasLaunchedRef.current && targetSample.arrange > prev ? 9.5 : 16.5;
        const alpha = 1 - Math.exp(-lambda * dt);
        let next = !hasNotified && (window.scrollY || 0) <= 2
          ? targetSample.arrange
          : prev + (targetSample.arrange - prev) * alpha;

        const diff = Math.abs(targetSample.arrange - next);
        const stillMoving = diff > 0.0015;
        if (!stillMoving) {
          next = targetSample.arrange;
          if (enabled && next >= 0.99) hasLaunchedRef.current = true;
        }

        const changed =
          !hasNotified ||
          Math.abs(next - prev) > 0.0005 ||
          sampleRef.current.exitSide !== targetSample.exitSide;

        sampleRef.current.arrange = next;
        sampleRef.current.exitSide = targetSample.exitSide;

        if (changed && onProgressRef.current) {
          hasNotified = true;
          onProgressRef.current(next, targetSample.exitSide);
        }

        return stillMoving;
      },
    });

    wakeLoop();

    return unsub;
  }, [ref, isStage, isFooter, enabled, stagger]);

  return sampleRef;
}

export function useNearViewport(
  ref: RefObject<HTMLElement | null>,
  rootMargin = '500px 0px',
): boolean {
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (near) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          obs.disconnect();
        }
      },
      { rootMargin },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [near, ref, rootMargin]);

  return near;
}
