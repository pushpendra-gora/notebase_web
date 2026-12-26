import { useEffect, useRef } from 'react';
import { getActiveTheme, getThemeOption } from '../hooks/useTheme';

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

interface WaveImpulse {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  strength: number;
  life: number;
  maxLife: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [79, 70, 229];
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function resolveThemePalette() {
  const opt = getThemeOption(getActiveTheme());
  return {
    c1: hexToRgb(opt.swatch),
    c2: hexToRgb(opt.dotColor),
    isDark: opt.isDark,
  };
}

/**
 * Unique interactive studio backdrop:
 * - Sweeping theme-synced aurora light ribbons
 * - Autonomous breathing architectural precision grid (waves pass across even when idle)
 * - Magnetic Cursor Warp Lens: grid points physically bend, scale & light up into glowing crosshairs near pointer
 * - Silky tapered Liquid Aurora Ribbon smoothly trailing cursor sweeps
 * - Elastic Wave Shockwave rippling physically across the grid on click/tap
 */
export function LiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let palette = resolveThemePalette();
    const onThemeChange = () => {
      palette = resolveThemePalette();
    };
    window.addEventListener('notebase-theme-change', onThemeChange);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.25);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const trail: TrailPoint[] = [];
    const impulses: WaveImpulse[] = [];

    const pointer = {
      x: width * 0.5,
      y: height * 0.35,
      curX: width * 0.5,
      curY: height * 0.35,
      velX: 0,
      velY: 0,
      active: false,
      energy: 0,
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.velX = e.clientX - pointer.x;
      pointer.velY = e.clientY - pointer.y;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      pointer.energy = Math.min(1, pointer.energy + 0.35);

      trail.push({ x: e.clientX, y: e.clientY, age: 0 });
      if (trail.length > 26) {
        trail.shift();
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      pointer.energy = 1;

      if (impulses.length >= 4) {
        impulses.shift();
      }
      impulses.push({
        x: e.clientX,
        y: e.clientY,
        radius: 0,
        maxRadius: Math.min(width, height) * 0.55 + 140,
        strength: width < 640 ? 15 : 22,
        life: 0,
        maxLife: 48,
      });
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('resize', resize, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 16.67, 2.4);
      lastTime = now;

      if (document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      pointer.curX += (pointer.x - pointer.curX) * Math.min(1, 0.22 * dt);
      pointer.curY += (pointer.y - pointer.curY) * Math.min(1, 0.22 * dt);
      pointer.energy *= Math.pow(0.94, dt);

      const spot = spotlightRef.current;
      if (spot) {
        spot.style.transform = `translate3d(${(pointer.curX - 240).toFixed(1)}px, ${(pointer.curY - 240).toFixed(1)}px, 0)`;
        spot.style.opacity = pointer.active ? '0.95' : '0.35';
      }

      ctx.clearRect(0, 0, width, height);

      const { c1, c2, isDark } = palette;
      const tSec = now * 0.001;

      // Update wave impulses from clicks/taps
      for (let i = impulses.length - 1; i >= 0; i -= 1) {
        const imp = impulses[i];
        imp.life += dt;
        if (imp.life >= imp.maxLife) {
          impulses.splice(i, 1);
          continue;
        }
        const progress = imp.life / imp.maxLife;
        const eased = 1 - Math.pow(1 - progress, 2.4);
        imp.radius = imp.maxRadius * eased;
      }

      // 1. Draw Magnetic Warp Precision Matrix
      const spacing = width < 640 ? 48 : 44;
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const offsetX = ((width - (cols - 1) * spacing) * 0.5);
      const offsetY = ((height - (rows - 1) * spacing) * 0.5);
      const lensRadius = width < 640 ? 135 : 195;
      const lensRadiusSq = lensRadius * lensRadius;

      const baseAlpha = isDark ? 0.16 : 0.12;
      ctx.fillStyle = `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, ${baseAlpha})`;
      ctx.beginPath();

      // Store glowing active points near cursor/impulses so we batch-draw them cleanly
      const activeCrosses: Array<{ x: number; y: number; boost: number }> = [];

      for (let r = 0; r < rows; r += 1) {
        const gy = offsetY + r * spacing;
        for (let c = 0; c < cols; c += 1) {
          const gx = offsetX + c * spacing;

          // Subtle living diagonal wave even when cursor is still
          const wave = Math.sin(gx * 0.012 + gy * 0.01 - tSec * 1.45);
          let px = gx + wave * 1.6;
          let py = gy + Math.cos(gx * 0.01 - gy * 0.012 + tSec * 1.2) * 1.6;
          let boost = (wave + 1) * 0.08;

          // Magnetic cursor gravitational warp
          if (pointer.active) {
            const dx = px - pointer.curX;
            const dy = py - pointer.curY;
            const dSq = dx * dx + dy * dy;
            if (dSq > 1 && dSq < lensRadiusSq) {
              const dist = Math.sqrt(dSq);
              const factor = 1 - dist / lensRadius;
              const smooth = factor * factor;
              const push = smooth * 22;
              px += (dx / dist) * push;
              py += (dy / dist) * push;
              boost = Math.max(boost, smooth);
            }
          }

          // Physical click wave crest displacement
          for (let k = 0; k < impulses.length; k += 1) {
            const imp = impulses[k];
            const dxI = px - imp.x;
            const dyI = py - imp.y;
            const distI = Math.sqrt(dxI * dxI + dyI * dyI);
            const band = 58;
            const delta = Math.abs(distI - imp.radius);
            if (delta < band && distI > 1) {
              const crest = Math.cos((delta / band) * (Math.PI * 0.5));
              const fade = 1 - imp.life / imp.maxLife;
              const disp = crest * fade * imp.strength;
              px += (dxI / distI) * disp;
              py += (dyI / distI) * disp;
              boost = Math.max(boost, crest * fade * 0.95);
            }
          }

          if (boost > 0.18) {
            activeCrosses.push({ x: px, y: py, boost });
          } else {
            const dotR = 1.25 + boost * 1.2;
            ctx.moveTo(px + dotR, py);
            ctx.arc(px, py, dotR, 0, Math.PI * 2);
          }
        }
      }
      ctx.fill();

      // Draw luminous morphing crosshairs / glowing prisms inside cursor & click wave
      for (let i = 0; i < activeCrosses.length; i += 1) {
        const pt = activeCrosses[i];
        const alpha = Math.min(0.88, 0.18 + pt.boost * (isDark ? 0.72 : 0.6));
        const arm = 2.4 + pt.boost * 4.4;
        const mixR = Math.round(c1[0] + (c2[0] - c1[0]) * pt.boost);
        const mixG = Math.round(c1[1] + (c2[1] - c1[1]) * pt.boost);
        const mixB = Math.round(c1[2] + (c2[2] - c1[2]) * pt.boost);

        ctx.strokeStyle = `rgba(${mixR}, ${mixG}, ${mixB}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.15 + pt.boost * 0.75;
        ctx.beginPath();
        ctx.moveTo(pt.x - arm, pt.y);
        ctx.lineTo(pt.x + arm, pt.y);
        ctx.moveTo(pt.x, pt.y - arm);
        ctx.lineTo(pt.x, pt.y + arm);
        ctx.stroke();

        // Crisp glowing core dot
        ctx.fillStyle = `rgba(${mixR}, ${mixG}, ${mixB}, ${Math.min(0.95, alpha + 0.15).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.3 + pt.boost * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Age & draw silky tapered Liquid Aurora Ribbon behind cursor sweeps
      for (let i = trail.length - 1; i >= 0; i -= 1) {
        trail[i].age += dt;
        if (trail[i].age > 22) {
          trail.splice(i, 1);
        }
      }

      if (trail.length > 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length - 1; i += 1) {
          const prev = trail[i - 1];
          const curr = trail[i];
          const next = trail[i + 1];
          const mid1X = (prev.x + curr.x) * 0.5;
          const mid1Y = (prev.y + curr.y) * 0.5;
          const mid2X = (curr.x + next.x) * 0.5;
          const mid2Y = (curr.y + next.y) * 0.5;

          const headRatio = i / (trail.length - 1);
          const fade = Math.max(0, 1 - curr.age / 22);
          const alpha = headRatio * fade * (isDark ? 0.48 : 0.34);
          const mixR = Math.round(c1[0] + (c2[0] - c1[0]) * headRatio);
          const mixG = Math.round(c1[1] + (c2[1] - c1[1]) * headRatio);
          const mixB = Math.round(c1[2] + (c2[2] - c1[2]) * headRatio);

          ctx.strokeStyle = `rgba(${mixR}, ${mixG}, ${mixB}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.2 + headRatio * 5.2 * fade;
          ctx.beginPath();
          ctx.moveTo(mid1X, mid1Y);
          ctx.quadraticCurveTo(curr.x, curr.y, mid2X, mid2Y);
          ctx.stroke();
        }
      }

      // 3. Draw crisp click energy ring accent
      for (let i = 0; i < impulses.length; i += 1) {
        const imp = impulses[i];
        const progress = imp.life / imp.maxLife;
        const alpha = (1 - progress) * (isDark ? 0.46 : 0.32);
        ctx.strokeStyle = `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.8 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.arc(imp.x, imp.y, imp.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('notebase-theme-change', onThemeChange);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Sweeping theme-synced aurora ribbons */}
      <div
        className="nb-live-wave-a absolute -top-44 -left-36 h-[560px] w-[560px] sm:h-[720px] sm:w-[720px] rounded-full"
        style={{
          background: 'radial-gradient(circle, var(--nb-aura-1) 0%, transparent 68%)',
        }}
      />
      <div
        className="nb-live-wave-b absolute top-[28%] -right-40 h-[520px] w-[520px] sm:h-[680px] sm:w-[680px] rounded-full"
        style={{
          background: 'radial-gradient(circle, var(--nb-aura-2) 0%, transparent 68%)',
        }}
      />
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

      {/* Smooth cursor spotlight aura */}
      <div
        ref={spotlightRef}
        className="absolute top-0 left-0 h-[480px] w-[480px] rounded-full transition-opacity duration-300 opacity-35 will-change-transform"
        style={{
          background:
            'radial-gradient(circle, var(--nb-aura-1) 0%, var(--nb-aura-2) 34%, transparent 70%)',
        }}
      />

      {/* Interactive Magnetic Precision Matrix + Silky Liquid Ribbon + Wave Impulses */}
      <canvas ref={canvasRef} className="absolute inset-0 block" />
    </div>
  );
}
