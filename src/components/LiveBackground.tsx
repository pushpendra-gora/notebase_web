import { useEffect, useRef } from 'react';
import { getActiveTheme, getThemeOption } from '../hooks/useTheme';

interface ShootingComet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  accent: 0 | 1;
}

interface TapHalo {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  accent: 0 | 1;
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
 * Dynamic live studio wallpaper:
 * - 3 layered flowing Liquid Silk Aurora Waves with luminous crests (react smoothly to desktop pointer swell)
 * - Counter-rotating subtle geometric Orbital Rings with gliding satellite glints
 * - Periodic diagonal Shooting Light Comets that sweep softly across the canvas
 * - Clean tap/click prism pulse on both mobile and desktop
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

    const comets: ShootingComet[] = [];
    const halos: TapHalo[] = [];

    const pointer = {
      x: width * 0.5,
      y: height * 0.45,
      curX: width * 0.5,
      curY: height * 0.45,
      active: false,
      downX: 0,
      downY: 0,
    };

    const spawnComet = () => {
      if (comets.length >= 3) return;
      const fromLeft = Math.random() > 0.35;
      const startX = fromLeft ? Math.random() * width * 0.65 : width * (0.35 + Math.random() * 0.65);
      const startY = Math.random() * height * 0.45;
      const angle = (fromLeft ? 0.42 : Math.PI - 0.42) + (Math.random() - 0.5) * 0.22;
      const speed = width < 640 ? 4.2 : 5.6;
      comets.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: width < 640 ? 70 : 110,
        life: 0,
        maxLife: 46 + Math.random() * 20,
        accent: Math.random() > 0.5 ? 0 : 1,
      });
    };

    // Start with one graceful comet shortly after load
    let nextCometAt = performance.now() + 700;

    const triggerHalo = (x: number, y: number) => {
      if (halos.length >= 4) halos.shift();
      halos.push({
        x,
        y,
        radius: 6,
        maxRadius: width < 640 ? 90 : 130,
        life: 0,
        maxLife: 42,
        accent: halos.length % 2 === 0 ? 0 : 1,
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!hasFinePointer || e.pointerType === 'touch') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointer.downX = e.clientX;
      pointer.downY = e.clientY;
      if (e.pointerType !== 'touch' && hasFinePointer) {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = true;
        triggerHalo(e.clientX, e.clientY);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      const dx = e.clientX - pointer.downX;
      const dy = e.clientY - pointer.downY;
      if (dx * dx + dy * dy < 64) {
        triggerHalo(e.clientX, e.clientY);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('resize', resize, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const waveSpecs = [
      { baseYRatio: 0.34, amp: 34, freq: 0.0042, speed: 0.85, phase: 0, accent: 0 as const, fillAlpha: 0.065, strokeAlpha: 0.22 },
      { baseYRatio: 0.56, amp: 44, freq: 0.0034, speed: -0.68, phase: 2.1, accent: 1 as const, fillAlpha: 0.075, strokeAlpha: 0.26 },
      { baseYRatio: 0.78, amp: 30, freq: 0.0048, speed: 0.62, phase: 4.3, accent: 0 as const, fillAlpha: 0.06, strokeAlpha: 0.2 },
    ];

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 16.67, 2.4);
      lastTime = now;

      if (document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (hasFinePointer) {
        pointer.curX += (pointer.x - pointer.curX) * Math.min(1, 0.14 * dt);
        pointer.curY += (pointer.y - pointer.curY) * Math.min(1, 0.14 * dt);
      }

      const spot = spotlightRef.current;
      if (spot) {
        if (hasFinePointer && pointer.active) {
          spot.style.transform = `translate3d(${(pointer.curX - 230).toFixed(1)}px, ${(pointer.curY - 230).toFixed(1)}px, 0)`;
          spot.style.opacity = '0.85';
        } else {
          spot.style.opacity = '0';
        }
      }

      ctx.clearRect(0, 0, width, height);

      const { c1, c2, isDark } = palette;
      const tSec = now * 0.001;

      // 1. Subtle rotating architectural orbital rings + gliding satellite glints
      const cx = width * 0.5;
      const cy = height * 0.48;
      const baseOrbitR = Math.min(width, height) * (width < 640 ? 0.42 : 0.38);

      for (let ringIdx = 0; ringIdx < 2; ringIdx += 1) {
        const rx = baseOrbitR * (ringIdx === 0 ? 1.0 : 1.38);
        const ry = rx * (ringIdx === 0 ? 0.54 : 0.46);
        const tilt = (ringIdx === 0 ? -0.24 : 0.22) + Math.sin(tSec * 0.2 + ringIdx) * 0.06;
        const rgb = ringIdx === 0 ? c1 : c2;
        const ringAlpha = isDark ? 0.18 : 0.14;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tilt);

        ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${ringAlpha})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Gliding orbital satellite light along the arc
        const satAngle = tSec * (ringIdx === 0 ? 0.42 : -0.31) + ringIdx * 2.4;
        const sx = Math.cos(satAngle) * rx;
        const sy = Math.sin(satAngle) * ry;

        const satGlow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 14);
        satGlow.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${isDark ? 0.72 : 0.58})`);
        satGlow.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
        ctx.fillStyle = satGlow;
        ctx.beginPath();
        ctx.arc(sx, sy, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${isDark ? 0.95 : 0.85})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // 2. Flowing Layered Liquid Silk Waves (with smooth desktop cursor wave swell)
      const segments = width < 640 ? 16 : 24;
      const stepX = width / segments;

      for (let wIdx = 0; wIdx < waveSpecs.length; wIdx += 1) {
        const w = waveSpecs[wIdx];
        const rgb = w.accent === 0 ? c1 : c2;
        const baseY = height * w.baseYRatio;
        const ampScale = width < 640 ? 0.7 : 1;

        const pts: Array<{ x: number; y: number }> = [];
        for (let s = 0; s <= segments; s += 1) {
          const x = s * stepX;
          const primary = Math.sin(x * w.freq + tSec * w.speed + w.phase);
          const harmonic = Math.cos(x * w.freq * 1.85 - tSec * (w.speed * 0.7) + w.phase);
          let y = baseY + (primary * w.amp + harmonic * w.amp * 0.35) * ampScale;

          if (hasFinePointer && pointer.active) {
            const dx = x - pointer.curX;
            const dy = y - pointer.curY;
            const distSq = dx * dx + dy * dy;
            const swellRadiusSq = 210 * 210;
            if (distSq < swellRadiusSq) {
              const factor = 1 - Math.sqrt(distSq) / 210;
              const swell = factor * factor * 34;
              y += dy >= 0 ? swell : -swell;
            }
          }
          pts.push({ x, y });
        }

        // Smooth translucent silk fill fading down
        const fillGrad = ctx.createLinearGradient(0, baseY - w.amp, 0, height);
        const topAlpha = w.fillAlpha * (isDark ? 1.55 : 1.0);
        fillGrad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${topAlpha.toFixed(3)})`);
        fillGrad.addColorStop(0.55, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(topAlpha * 0.35).toFixed(3)})`);
        fillGrad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);

        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i += 1) {
          const prev = pts[i - 1];
          const curr = pts[i];
          const mx = (prev.x + curr.x) * 0.5;
          const my = (prev.y + curr.y) * 0.5;
          ctx.quadraticCurveTo(prev.x, prev.y, mx, my);
        }
        ctx.lineTo(width, pts[pts.length - 1].y);

        // Stroke glowing silk crest first
        ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(w.strokeAlpha * (isDark ? 1.25 : 1)).toFixed(3)})`;
        ctx.lineWidth = 1.45;
        ctx.stroke();

        // Close & fill wave ribbon underneath
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fillStyle = fillGrad;
        ctx.fill();
      }

      // 3. Periodic Shooting Starlight Comets
      if (now >= nextCometAt) {
        spawnComet();
        nextCometAt = now + 1800 + Math.random() * 1400;
      }

      for (let i = comets.length - 1; i >= 0; i -= 1) {
        const cm = comets[i];
        cm.life += dt;
        if (cm.life >= cm.maxLife) {
          comets.splice(i, 1);
          continue;
        }
        cm.x += cm.vx * dt;
        cm.y += cm.vy * dt;

        const progress = cm.life / cm.maxLife;
        const alpha = Math.sin(progress * Math.PI) * (isDark ? 0.82 : 0.6);
        const rgb = cm.accent === 0 ? c1 : c2;
        const speedMag = Math.hypot(cm.vx, cm.vy) || 1;
        const tailX = cm.x - (cm.vx / speedMag) * cm.length;
        const tailY = cm.y - (cm.vy / speedMag) * cm.length;

        const grad = ctx.createLinearGradient(tailX, tailY, cm.x, cm.y);
        grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
        grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(cm.x, cm.y);
        ctx.stroke();

        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.min(0.95, alpha + 0.18).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cm.x, cm.y, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Crisp tap/click expanding prism halos
      for (let i = halos.length - 1; i >= 0; i -= 1) {
        const h = halos[i];
        h.life += dt;
        if (h.life >= h.maxLife) {
          halos.splice(i, 1);
          continue;
        }
        const progress = h.life / h.maxLife;
        const eased = 1 - Math.pow(1 - progress, 2.6);
        const r = h.radius + (h.maxRadius - h.radius) * eased;
        const alpha = (1 - progress) * (isDark ? 0.52 : 0.36);
        const rgb = h.accent === 0 ? c1 : c2;

        ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.arc(h.x, h.y, r, 0, Math.PI * 2);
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
      {/* Sweeping theme-synced aurora studio washes */}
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

      {/* Desktop-only subtle cursor glow spotlight */}
      <div
        ref={spotlightRef}
        className="hidden md:block absolute top-0 left-0 h-[460px] w-[460px] rounded-full transition-opacity duration-300 opacity-0 will-change-transform"
        style={{
          background:
            'radial-gradient(circle, var(--nb-aura-1) 0%, var(--nb-aura-2) 34%, transparent 70%)',
        }}
      />

      {/* Flowing Silk Waves, Orbital Rings, Comets & Tap Halos */}
      <canvas ref={canvasRef} className="absolute inset-0 block" />
    </div>
  );
}
