interface LiveParticle {
  left: string;
  top: string;
  size: number;
  duration: string;
  delay: string;
  kind: 'dot' | 'ring' | 'diamond';
  accent: 1 | 2;
}

const LIVE_PARTICLES: readonly LiveParticle[] = [
  { left: '7%', top: '22%', size: 8, duration: '14s', delay: '0s', kind: 'dot', accent: 1 },
  { left: '16%', top: '68%', size: 12, duration: '18s', delay: '-4s', kind: 'ring', accent: 2 },
  { left: '24%', top: '38%', size: 7, duration: '16s', delay: '-7s', kind: 'diamond', accent: 1 },
  { left: '34%', top: '82%', size: 9, duration: '20s', delay: '-2s', kind: 'dot', accent: 2 },
  { left: '44%', top: '18%', size: 11, duration: '17s', delay: '-9s', kind: 'ring', accent: 1 },
  { left: '53%', top: '58%', size: 7, duration: '15s', delay: '-5s', kind: 'dot', accent: 2 },
  { left: '64%', top: '28%', size: 10, duration: '19s', delay: '-11s', kind: 'diamond', accent: 1 },
  { left: '73%', top: '76%', size: 12, duration: '21s', delay: '-3s', kind: 'ring', accent: 2 },
  { left: '84%', top: '24%', size: 8, duration: '16s', delay: '-8s', kind: 'dot', accent: 1 },
  { left: '91%', top: '62%', size: 9, duration: '18s', delay: '-12s', kind: 'diamond', accent: 2 },
  { left: '12%', top: '46%', size: 6, duration: '13s', delay: '-6s', kind: 'dot', accent: 2 },
  { left: '59%', top: '86%', size: 8, duration: '17s', delay: '-10s', kind: 'dot', accent: 1 },
  { left: '79%', top: '46%', size: 7, duration: '15s', delay: '-1s', kind: 'dot', accent: 2 },
  { left: '38%', top: '52%', size: 6, duration: '14s', delay: '-8s', kind: 'dot', accent: 1 },
];

/**
 * Scroll-independent, GPU-composited live studio backdrop spanning all sections & themes.
 */
export function LiveBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Subtle drifting architectural dot canvas */}
      <div className="nb-live-grid absolute -inset-10 surface-grid opacity-55 [mask-image:radial-gradient(ellipse_85%_75%_at_50%_40%,#000_35%,transparent_100%)]" />

      {/* Primary sweeping aurora light ribbon */}
      <div
        className="nb-live-wave-a absolute -top-44 -left-36 h-[560px] w-[560px] sm:h-[720px] sm:w-[720px] rounded-full"
        style={{
          background: 'radial-gradient(circle, var(--nb-aura-1) 0%, transparent 68%)',
        }}
      />

      {/* Secondary counter-drifting studio aura */}
      <div
        className="nb-live-wave-b absolute top-[28%] -right-40 h-[520px] w-[520px] sm:h-[680px] sm:w-[680px] rounded-full"
        style={{
          background: 'radial-gradient(circle, var(--nb-aura-2) 0%, transparent 68%)',
        }}
      />

      {/* Bottom ambient wash */}
      <div
        className="nb-live-wave-a absolute -bottom-48 left-[18%] h-[480px] w-[480px] sm:h-[620px] sm:w-[620px] rounded-full opacity-80"
        style={{
          background: 'radial-gradient(circle, var(--nb-aura-1) 0%, transparent 70%)',
        }}
      />

      {/* Slow-rotating soft conic studio halo */}
      <div
        className="nb-live-spin absolute top-1/2 left-1/2 -ml-[420px] -mt-[420px] h-[840px] w-[840px] rounded-full opacity-25 [mask-image:radial-gradient(circle,#000_18%,transparent_66%)]"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, var(--nb-aura-1) 90deg, transparent 180deg, var(--nb-aura-2) 270deg, transparent 360deg)',
        }}
      />

      {/* Floating luminous theme-synced particles */}
      {LIVE_PARTICLES.map((p, idx) => {
        const color = p.accent === 1 ? 'var(--nb-accent)' : 'var(--nb-accent-2)';
        const baseStyle = {
          left: p.left,
          top: p.top,
          width: `${p.size}px`,
          height: `${p.size}px`,
          animationDuration: p.duration,
          animationDelay: p.delay,
          ...(p.kind === 'ring'
            ? { border: `1.5px solid ${color}` }
            : { backgroundColor: color }),
        };

        return (
          <span
            key={idx}
            style={baseStyle}
            className={`nb-live-mote absolute ${
              p.kind === 'diamond' ? 'rounded-[2px] rotate-45' : 'rounded-full'
            }`}
          />
        );
      })}
    </div>
  );
}
