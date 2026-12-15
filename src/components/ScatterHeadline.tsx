import { useEffect, useMemo, useRef } from 'react';
import {
  clamp01,
  computeElementScrollScatter,
  ScrollScatterSample,
  subscribeScrollTask,
} from '../hooks/usePartScrollProgress';

export interface HeadlineSegment {
  text: string;
  className?: string;
}

interface ScatterHeadlineProps {
  /** Semantic tag rendered for the headline */
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'strong';
  /** Plain string or styled segments (e.g. mixed slate + brand indigo) */
  segments: HeadlineSegment[];
  /** Typography classes applied to the heading element */
  className?: string;
  /** Spacing / alignment classes applied to the outer static measurement wrapper */
  wrapperClassName?: string;
  /** Render inline inside flowing body prose without forcing line breaks */
  inline?: boolean;
  /** Gate entrance behind launch splash completion */
  enabled?: boolean;
  /** Render immediately visible on first paint for above-the-fold hero headings */
  immediate?: boolean;
  /** Subtle stagger offset (0..0.18) relative to sibling reveals */
  delay?: number;
  /** Calibrates scatter travel distance & 3D rotation amplitude */
  intensity?: 'hero' | 'section' | 'compact';
}

interface LetterVector {
  dx: number;
  dy: number;
  arcX: number;
  arcY: number;
  rotX: number;
  rotY: number;
  rotZ: number;
}

// 8 distinct arrival directions (left, top-left, top, top-right, right, bottom-right, bottom, bottom-left)
// so neighboring characters sweep in from visibly different sides and assemble cleanly into place.
const LETTER_VECTORS: readonly LetterVector[] = [
  { dx: -108, dy: 10, arcX: 0, arcY: -26, rotX: 16, rotY: -42, rotZ: -22 },
  { dx: -68, dy: -74, arcX: -22, arcY: -12, rotX: -40, rotY: 28, rotZ: 24 },
  { dx: 12, dy: -88, arcX: 24, arcY: 0, rotX: -46, rotY: -24, rotZ: -18 },
  { dx: 76, dy: -72, arcX: 22, arcY: -14, rotX: -36, rotY: 38, rotZ: 26 },
  { dx: 112, dy: -12, arcX: 0, arcY: 26, rotX: -18, rotY: 44, rotZ: 22 },
  { dx: 72, dy: 76, arcX: -22, arcY: 14, rotX: 38, rotY: -34, rotZ: -26 },
  { dx: -14, dy: 86, arcX: -24, arcY: 0, rotX: 44, rotY: 26, rotZ: 18 },
  { dx: -74, dy: 72, arcX: 20, arcY: 16, rotX: 34, rotY: -38, rotZ: -24 },
];

const INTENSITY_SCALE: Record<'hero' | 'section' | 'compact', number> = {
  hero: 1.0,
  section: 0.78,
  compact: 0.56,
};

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

interface TokenNode {
  kind: 'word' | 'space';
  value: string;
  className?: string;
  chars?: Array<{ ch: string; letterIndex: number; vectorIndex: number }>;
}

export function ScatterHeadline({
  as = 'h2',
  segments,
  className = '',
  wrapperClassName = '',
  inline = false,
  enabled = true,
  immediate = false,
  delay = 0,
  intensity = 'hero',
}: ScatterHeadlineProps) {
  const HeadingTag = as;
  const triggerRef = useRef<HTMLElement | null>(null);
  const letterRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const curArrangeRef = useRef(immediate ? 1 : 0);
  const hasSettledOnceRef = useRef(immediate);

  const segmentsKey = segments
    .map((seg) => `${seg.text}\u0000${seg.className ?? ''}`)
    .join('\u0001');

  const { fullText, tokens, totalLetters } = useMemo(() => {
    const parsedSegments: HeadlineSegment[] = segmentsKey
      .split('\u0001')
      .map((entry) => {
        const [textPart, classPart] = entry.split('\u0000');
        return {
          text: textPart ?? '',
          className: classPart || undefined,
        };
      });

    const builtTokens: TokenNode[] = [];
    let letterIndex = 0;
    let wordIndex = 0;
    let combined = '';

    for (const seg of parsedSegments) {
      combined += seg.text;
      const parts = seg.text.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          builtTokens.push({ kind: 'space', value: part });
        } else {
          const chars = Array.from(part).map((ch) => {
            // Prime stride guarantees adjacent letters always fly in from contrasting sides
            const vectorIndex = (letterIndex * 3 + wordIndex * 2) % LETTER_VECTORS.length;
            const entry = { ch, letterIndex, vectorIndex };
            letterIndex += 1;
            return entry;
          });
          builtTokens.push({
            kind: 'word',
            value: part,
            className: seg.className,
            chars,
          });
          wordIndex += 1;
        }
      }
    }

    return {
      fullText: combined,
      tokens: builtTokens,
      totalLetters: letterIndex,
    };
  }, [segmentsKey]);

  // Keep refs array length synchronized with total letters
  letterRefs.current.length = totalLetters;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      for (let i = 0; i < totalLetters; i += 1) {
        const el = letterRefs.current[i];
        if (el) {
          el.style.transform = 'none';
          el.style.opacity = '1';
        }
      }
      return;
    }

    const baseAmp = INTENSITY_SCALE[intensity];
    const stagger = Math.min(delay * 0.85, 0.18);
    // Spread per-letter flight across a graceful cascade while keeping every letter synchronized to scroll
    const letterStaggerSpan = totalLetters > 1 ? Math.min(0.36, 0.16 + totalLetters * 0.007) : 0;

    // Precompute vector indices once per mount
    const vectorIndices: number[] = [];
    for (const tok of tokens) {
      if (tok.kind === 'word' && tok.chars) {
        for (const c of tok.chars) {
          vectorIndices.push(c.vectorIndex);
        }
      }
    }

    const applyPose = (arrange: number, exitSide: 'top' | 'bottom', viewportScale: number) => {
      const clamped = clamp01(arrange);
      const amp = baseAmp * viewportScale;
      const yBias = exitSide === 'top' ? -18 * amp : 18 * amp;

      for (let i = 0; i < totalLetters; i += 1) {
        const el = letterRefs.current[i];
        if (!el) continue;

        const offset = totalLetters > 1 ? (i / (totalLetters - 1)) * letterStaggerSpan : 0;
        const rawT = clamp01((clamped - offset) / Math.max(0.001, 1 - letterStaggerSpan));

        if (rawT >= 0.998) {
          el.style.transform = 'none';
          el.style.opacity = '1';
          continue;
        }

        const vec = LETTER_VECTORS[vectorIndices[i] ?? (i % LETTER_VECTORS.length)];

        if (rawT <= 0.002) {
          const sx = vec.dx * amp;
          const sy = vec.dy * amp + yBias;
          el.style.opacity = '0';
          el.style.transform = `perspective(900px) translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) rotateX(${(vec.rotX * amp).toFixed(1)}deg) rotateY(${(vec.rotY * amp).toFixed(1)}deg) rotateZ(${(vec.rotZ * amp).toFixed(1)}deg) scale(0.46)`;
          continue;
        }

        const eased = easeOutQuart(rawT);
        const inv = 1 - eased;
        const arc = Math.sin(Math.PI * eased);

        const tx = vec.dx * amp * inv + vec.arcX * amp * arc;
        const ty = (vec.dy * amp + yBias) * inv + vec.arcY * amp * arc;
        const rotX = vec.rotX * amp * inv;
        const rotY = vec.rotY * amp * inv;
        const rotZ = vec.rotZ * amp * inv;
        const scale = 0.46 + 0.54 * eased;
        // Stay bright & vivid through the first 64% of flight so mid-air convergence is crystal clear
        const opacity = clamp01(rawT / 0.36);

        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `perspective(900px) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      }
    };

    let target: ScrollScatterSample = { arrange: 0, exitSide: 'bottom' };
    let hasTrigger = false;
    let lastAppliedArrange = -1;
    let lastAppliedSide: 'top' | 'bottom' = 'bottom';
    let viewportScale = 1;

    const unsub = subscribeScrollTask({
      read: (metrics) => {
        const trigger = triggerRef.current;
        if (!trigger) {
          hasTrigger = false;
          return;
        }
        hasTrigger = true;
        viewportScale = window.innerWidth < 640 ? 0.58 : 1;
        target = enabled
          ? computeElementScrollScatter(trigger, { stagger }, metrics)
          : { arrange: 0, exitSide: 'bottom' };
      },
      write: (dt) => {
        if (!hasTrigger) return false;

        const prev = curArrangeRef.current;
        const lambda = !hasSettledOnceRef.current && target.arrange > prev ? 9.5 : 16.0;
        const alpha = 1 - Math.exp(-lambda * dt);
        let next = prev + (target.arrange - prev) * alpha;

        const moving = Math.abs(target.arrange - next) > 0.0015;
        if (!moving) {
          next = target.arrange;
          if (enabled && next >= 0.99) hasSettledOnceRef.current = true;
        }

        curArrangeRef.current = next;

        if (
          Math.abs(next - lastAppliedArrange) > 0.0004 ||
          target.exitSide !== lastAppliedSide
        ) {
          lastAppliedArrange = next;
          lastAppliedSide = target.exitSide;
          applyPose(next, target.exitSide, viewportScale);
        }

        return moving;
      },
    });

    return unsub;
  }, [tokens, totalLetters, enabled, delay, intensity]);

  const innerContent = (
    <>
      <span className="sr-only">{fullText}</span>
      <span aria-hidden="true">
        {tokens.map((tok, tokIdx) => {
          if (tok.kind === 'space') {
            return <span key={`sp-${tokIdx}`}>{tok.value}</span>;
          }
          return (
            <span
              key={`wd-${tokIdx}`}
              className={`inline-block whitespace-nowrap ${tok.className ?? ''}`}
            >
              {tok.chars!.map((c) => (
                <span
                  key={c.letterIndex}
                  ref={(el) => {
                    letterRefs.current[c.letterIndex] = el;
                  }}
                  className={`inline-block ${immediate ? '' : 'opacity-0'}`}
                >
                  {c.ch}
                </span>
              ))}
            </span>
          );
        })}
      </span>
    </>
  );

  if (inline) {
    return (
      <span
        ref={(el) => {
          triggerRef.current = el;
        }}
        className={`inline overflow-visible ${wrapperClassName}`}
      >
        <HeadingTag className={`inline ${className}`}>{innerContent}</HeadingTag>
      </span>
    );
  }

  return (
    <div
      ref={(el) => {
        triggerRef.current = el;
      }}
      className={`overflow-visible ${wrapperClassName}`}
    >
      <HeadingTag className={`text-balance ${className}`}>{innerContent}</HeadingTag>
    </div>
  );
}
