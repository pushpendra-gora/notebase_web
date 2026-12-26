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

interface FloatingPrism {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  speed: number;
  accent: 0 | 1;
  kind: 'bokeh' | 'ring' | 'diamond';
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
 * Interactive & autonomous live studio background:
 * - Self-animating sweeping aurora mesh + rotating conic studio halo
 * - Autonomous floating soft bokeh orbs, hollow rings & prisms
 * - Living diagonal wave crests sweeping across the precision grid even when idle or on mobile
 * - Desktop mouse-only Magnetic Warp Grid + Silky Liquid Ribbon (disabled on touch so mobile scroll stays 100% clean)
 * - Quick tap/click ripple shockwave across the grid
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

    const hasFinePointer =
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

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

    // Autonomous drifting bokeh orbs, hollow rings & diamonds visible on all devices
    const prismCount = width < 640 ? 12 : 18;
    const prismKinds: Array<'bokeh' | 'ring' | 'diamond'> = [
      'bokeh',
      'ring',
      'bokeh',
      'diamond',
    ];
    const prisms: FloatingPrism[] = Array.from({ length: prismCount }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.36,
      vy: -0.18 - Math.random() * 0.28,
      radius:
        prismKinds[idx % prismKinds.length] === 'bokeh'
          ? 24 + (idx % 4) * 14
          : 5 + (idx % 3) * 3.5,
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 0.8,
      accent: idx % 2 === 0 ? 0 : 1,
      kind: prismKinds[idx % prismKinds.length],
    }));

    const trail: TrailPoint[] = [];
    const impulses: WaveImpulse[] = [];

    const pointer = {
      x: width * 0.5,
      y: height * 0.35,
      curX: width * 0.5,
      curY: height * 0.35,
      active: false,
      downX: 0,
      downY: 0,
      downIsTouch: false,
    };

    // Only track continuous cursor trails/lens for actual mouse/pen pointers (never touch scroll!)
    const onPointerMove = (e: PointerEvent) => {
      if (!hasFinePointer || e.pointerType === 'touch') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;

      trail.push({ x: e.clientX, y: e.clientY, age: 0 });
      if (trail.length > 22) {
        trail.shift();
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const triggerImpulse = (x: number, y: number) => {
      if (impulses.length >= 4) {
        impulses.shift();
      }
      impulses.push({
        x,
        y,
        radius: 0,
        maxRadius: Math.min(width, height) * 0.52 + 120,
        strength: width < 640 ? 13 : 20,
        life: 0,
        maxLife: 48,
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      pointer.downX = e.clientX;
      pointer.downY = e.clientY;
      pointer.downIsTouch = e.pointerType === 'touch';

      if (!pointer.downIsTouch && hasFinePointer) {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = true;
        triggerImpulse(e.clientX, e.clientY);
      }
    };

    // On mobile touch, only emit a clean tap ripple if it was an actual tap (not a scroll swipe)
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      const dx = e.clientX - pointer.downX;
      const dy = e.clientY - pointer.downY;
      if (dx * dx + dy * dy < 64) {
        triggerImpulse(e.clientX, e.clientY);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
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

      if (hasFinePointer) {
        pointer.curX += (pointer.x - pointer.curX) * Math.min(1, 0.2 * dt);
        pointer.curY += (pointer.y - pointer.curY) * Math.min(1, 0.2 * dt);
      }

      const spot = spotlightRef.current;
      if (spot) {
        if (hasFinePointer && pointer.active) {
          spot.style.transform = `translate3d(${(pointer.curX - 240).toFixed(1)}px, ${(pointer.curY - 240).toFixed(1)}px, 0)`;
          spot.style.opacity = '0.9';
        } else {
          spot.style.opacity = '0';
        }
      }

      ctx.clearRect(0, 0, width, height);

      const { c1, c2, isDark } = palette;
      const tSec = now * 0.001;

      // 1. Autonomous floating soft bokeh orbs, hollow rings & rotating prisms
      for (let i = 0; i < prisms.length; i += 1) {
        const p = prisms[i];
        p.x += (p.vx + Math.sin(tSec * 0.6 + p.phase) * 0.14) * dt;
        p.y += p.vy * dt;

        const pad = p.kind === 'bokeh' ? p.radius + 16 : 24;
        if (p.y < -pad) p.y = height + pad;
        if (p.x < -pad) p.x = width + pad;
        else if (p.x > width + pad) p.x = -pad;

        const pulse = 0.5 + 0.5 * Math.sin(tSec * p.speed + p.phase);
        const rgb = p.accent === 0 ? c1 : c2;

        if (p.kind === 'bokeh') {
          const alpha = (isDark ? 0.14 : 0.11) * (0.65 + 0.35 * pulse);
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius);
          grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'ring') {
          const alpha = (isDark ? 0.28 : 0.2) * (0.5 + 0.5 * pulse);
          ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * (0.9 + 0.18 * pulse), 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const alpha = (isDark ? 0.26 : 0.18) * (0.5 + 0.5 * pulse);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(tSec * 0.45 + p.phase);
          ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.2;
          const side = p.radius * 1.45;
          ctx.strokeRect(-side / 2, -side / 2, side, side);
          ctx.restore();
        }
      }

      // Update tap/click wave impulses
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

      // 2. Autonomous Living Wave Precision Grid + Desktop Mouse Magnetic Lens
      const spacing = width < 640 ? 48 : 44;
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const offsetX = (width - (cols - 1) * spacing) * 0.5;
      const offsetY = (height - (rows - 1) * spacing) * 0.5;
      const lensRadius = 185;
      const lensRadiusSq = lensRadius * lensRadius;

      // Travelling autonomous aurora wave band sweeping across the viewport
      const sweepSpan = width + height;
      const wavePos = ((tSec * 115) % (sweepSpan * 1.35)) - sweepSpan * 0.15;

      const baseAlpha = isDark ? 0.17 : 0.13;
      ctx.fillStyle = `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, ${baseAlpha})`;
      ctx.beginPath();

      const activeCrosses: Array<{ x: number; y: number; boost: number }> = [];

      for (let r = 0; r < rows; r += 1) {
        const gy = offsetY + r * spacing;
        for (let c = 0; c < cols; c += 1) {
          const gx = offsetX + c * spacing;

          // Smooth ambient ocean wave motion across the grid
          const wave = Math.sin(gx * 0.011 + gy * 0.01 - tSec * 1.55);
          const wave2 = Math.cos(gx * 0.009 - gy * 0.012 + tSec * 1.25);
          let px = gx + wave * 2.4;
          let py = gy + wave2 * 2.4;

          // Travelling diagonal aurora sweep band that lights up grid nodes on its own
          const diagDist = Math.abs(gx + gy * 0.72 - wavePos);
          const sweepBoost = diagDist < 120 ? Math.pow(1 - diagDist / 120, 2) * 0.65 : 0;
          let boost = Math.max((wave + 1) * 0.1, sweepBoost);

          // Desktop-only magnetic cursor lens
          if (hasFinePointer && pointer.active) {
            const dx = px - pointer.curX;
            const dy = py - pointer.curY;
            const dSq = dx * dx + dy * dy;
            if (dSq > 1 && dSq < lensRadiusSq) {
              const dist = Math.sqrt(dSq);
              const factor = 1 - dist / lensRadius;
              const smooth = factor * factor;
              const push = smooth * 20;
              px += (dx / dist) * push;
              py += (dy / dist) * push;
              boost = Math.max(boost, smooth);
            }
          }

          // Click/tap wave crest displacement
          for (let k = 0; k < impulses.length; k += 1) {
            const imp = impulses[k];
            const dxI = px - imp.x;
            const dyI = py - imp.y;
            const distI = Math.sqrt(dxI * dxI + dyI * dyI);
            const band = 56;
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

          if (boost > 0.24) {
            activeCrosses.push({ x: px, y: py, boost });
          } else {
            const dotR = 1.25 + boost * 1.4;
            ctx.moveTo(px + dotR, py);
            ctx.arc(px, py, dotR, 0, Math.PI * 2);
          }
        }
      }
      ctx.fill();

      // Draw glowing crosshairs & core dots along travelling wave / mouse lens / tap ripple
      for (let i = 0; i < activeCrosses.length; i += 1) {
        const pt = activeCrosses[i];
        const alpha = Math.min(0.85, 0.16 + pt.boost * (isDark ? 0.68 : 0.56));
        const arm = 2.2 + pt.boost * 4.2;
        const mixR = Math.round(c1[0] + (c2[0] - c1[0]) * pt.boost);
        const mixG = Math.round(c1[1] + (c2[1] - c1[1]) * pt.boost);
        const mixB = Math.round(c1[2] + (c2[2] - c1[2]) * pt.boost);

        ctx.strokeStyle = `rgba(${mixR}, ${mixG}, ${mixB}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.1 + pt.boost * 0.7;
        ctx.beginPath();
        ctx.moveTo(pt.x - arm, pt.y);
        ctx.lineTo(pt.x + arm, pt.y);
        ctx.moveTo(pt.x, pt.y - arm);
        ctx.lineTo(pt.x, pt.y + arm);
        ctx.stroke();

        ctx.fillStyle = `rgba(${mixR}, ${mixG}, ${mixB}, ${Math.min(0.92, alpha + 0.14).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.25 + pt.boost * 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Desktop mouse-only Liquid Aurora Ribbon
      if (hasFinePointer) {
        for (let i = trail.length - 1; i >= 0; i -= 1) {
          trail[i].age += dt;
          if (trail[i].age > 20) {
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
            const fade = Math.max(0, 1 - curr.age / 20);
            const alpha = headRatio * fade * (isDark ? 0.44 : 0.3);
            const mixR = Math.round(c1[0] + (c2[0] - c1[0]) * headRatio);
            const mixG = Math.round(c1[1] + (c2[1] - c1[1]) * headRatio);
            const mixB = Math.round(c1[2] + (c2[2] - c1[2]) * headRatio);

            ctx.strokeStyle = `rgba(${mixR}, ${mixG}, ${mixB}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.1 + headRatio * 4.5 * fade;
            ctx.beginPath();
            ctx.moveTo(mid1X, mid1Y);
            ctx.quadraticCurveTo(curr.x, curr.y, mid2X, mid2Y);
            ctx.stroke();
          }
        }
      }

      // 4. Crisp tap/click ripple ring
      for (let i = 0; i < impulses.length; i += 1) {
        const imp = impulses[i];
        const progress = imp.life / imp.maxLife;
        const alpha = (1 - progress) * (isDark ? 0.45 : 0.32);
        ctx.strokeStyle = `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6 * (1 - progress * 0.5);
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
      window.removeEventListener('pointerup', onPointerUp);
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
        className="nb-live-wave-a absolute -bottom-48 left-[18%] h-[480px] w-[480px] sm:h-[620px] sm:w-[620px] rounded-full opacity-85"
        style={{
          background: 'radial-gradient(circle, var(--nb-aura-1) 0%, transparent 70%)',
        }}
      />

      {/* Slow-rotating soft conic studio halo */}
      <div
        className="nb-live-spin absolute top-1/2 left-1/2 -ml-[420px] -mt-[420px] h-[840px] w-[840px] rounded-full opacity-35 [mask-image:radial-gradient(circle,#000_18%,transparent_66%)]"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, var(--nb-aura-1) 90deg, transparent 180deg, var(--nb-aura-2) 270deg, transparent 360deg)',
        }}
      />

      {/* Desktop-only cursor spotlight aura */}
      <div
        ref={spotlightRef}
        className="hidden md:block absolute top-0 left-0 h-[480px] w-[480px] rounded-full transition-opacity duration-300 opacity-0 will-change-transform"
        style={{
          background:
            'radial-gradient(circle, var(--nb-aura-1) 0%, var(--nb-aura-2) 34%, transparent 70%)',
        }}
      />

      {/* Interactive & Autonomous Canvas Backdrop */}
      <canvas ref={canvasRef} className="absolute inset-0 block" />
    </div>
  );
}
