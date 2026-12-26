import { useEffect, useRef } from 'react';
import { getActiveTheme, getThemeOption } from '../hooks/useTheme';

interface MeshOrb {
  baseX: number;
  baseY: number;
  ampX: number;
  ampY: number;
  freqX: number;
  freqY: number;
  phase: number;
  radiusRatio: number;
  tint: 0 | 1 | 2;
}

interface GlassPane {
  xRatio: number;
  yRatio: number;
  size: number;
  depth: number;
  rot: number;
  rotSpeed: number;
  driftSpeed: number;
  phase: number;
  radius: number;
  tint: 0 | 1;
}

interface TapRipple {
  x: number;
  y: number;
  start: number;
  maxRadius: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [79, 70, 229];
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function blendRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function resolveThemePalette() {
  const opt = getThemeOption(getActiveTheme());
  const c1 = hexToRgb(opt.swatch);
  const c2 = hexToRgb(opt.dotColor);
  // Complementary studio highlight tint
  const c3 = opt.isDark
    ? blendRgb(c2, [56, 189, 248], 0.45)
    : blendRgb(c1, [236, 72, 153], 0.24);
  return { c1, c2, c3, isDark: opt.isDark };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Spatial Dynamic Studio Wallpaper:
 * - Organic flowing Lissajous liquid mesh color pools (vivid across all 8 themes)
 * - Sweeping diagonal volumetric studio light beams
 * - Zero-gravity frosted glass tiles that adapt cleanly across mobile/tablet/desktop viewports,
 *   drift smoothly with scroll depth, ripple on click/tap, and respond to desktop hover parallax
 */
export function LiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const finePointerMq = window.matchMedia('(hover: hover) and (pointer: fine)');
    let hasFinePointer = finePointerMq.matches;
    const onPointerCapChange = () => {
      hasFinePointer = finePointerMq.matches;
    };
    finePointerMq.addEventListener?.('change', onPointerCapChange);

    let palette = resolveThemePalette();
    const onThemeChange = () => {
      palette = resolveThemePalette();
    };
    window.addEventListener('notebase-theme-change', onThemeChange);

    // 5 rich organic mesh pools moving along smooth Lissajous figure-8 orbits
    const meshOrbs: MeshOrb[] = [
      { baseX: 0.18, baseY: 0.22, ampX: 0.16, ampY: 0.14, freqX: 0.23, freqY: 0.17, phase: 0.0, radiusRatio: 0.44, tint: 0 },
      { baseX: 0.82, baseY: 0.28, ampX: 0.15, ampY: 0.18, freqX: 0.19, freqY: 0.25, phase: 1.7, radiusRatio: 0.46, tint: 1 },
      { baseX: 0.52, baseY: 0.54, ampX: 0.22, ampY: 0.15, freqX: 0.15, freqY: 0.21, phase: 3.1, radiusRatio: 0.42, tint: 2 },
      { baseX: 0.22, baseY: 0.82, ampX: 0.18, ampY: 0.12, freqX: 0.21, freqY: 0.16, phase: 4.5, radiusRatio: 0.4, tint: 1 },
      { baseX: 0.8, baseY: 0.78, ampX: 0.16, ampY: 0.15, freqX: 0.17, freqY: 0.22, phase: 5.4, radiusRatio: 0.43, tint: 0 },
    ];

    // Zero-gravity floating frosted glass rounded-square panes framed around the canvas
    const allPanes: readonly GlassPane[] = [
      { xRatio: 0.1, yRatio: 0.18, size: 54, depth: 0.9, rot: 0.3, rotSpeed: 0.14, driftSpeed: 0.35, phase: 0.4, radius: 16, tint: 0 },
      { xRatio: 0.89, yRatio: 0.16, size: 62, depth: 1.1, rot: -0.4, rotSpeed: -0.11, driftSpeed: 0.28, phase: 1.6, radius: 18, tint: 1 },
      { xRatio: 0.08, yRatio: 0.62, size: 46, depth: 0.65, rot: 0.7, rotSpeed: 0.16, driftSpeed: 0.4, phase: 2.5, radius: 14, tint: 1 },
      { xRatio: 0.9, yRatio: 0.56, size: 58, depth: 0.95, rot: -0.2, rotSpeed: -0.13, driftSpeed: 0.31, phase: 3.7, radius: 16, tint: 0 },
      { xRatio: 0.24, yRatio: 0.86, size: 50, depth: 0.8, rot: 0.5, rotSpeed: 0.12, driftSpeed: 0.33, phase: 4.9, radius: 15, tint: 0 },
      { xRatio: 0.78, yRatio: 0.84, size: 64, depth: 1.15, rot: -0.6, rotSpeed: -0.15, driftSpeed: 0.27, phase: 5.8, radius: 20, tint: 1 },
      { xRatio: 0.48, yRatio: 0.12, size: 40, depth: 0.55, rot: 0.25, rotSpeed: 0.18, driftSpeed: 0.38, phase: 1.1, radius: 12, tint: 1 },
      { xRatio: 0.35, yRatio: 0.44, size: 36, depth: 0.5, rot: -0.5, rotSpeed: -0.16, driftSpeed: 0.42, phase: 2.9, radius: 11, tint: 0 },
      { xRatio: 0.66, yRatio: 0.42, size: 42, depth: 0.6, rot: 0.4, rotSpeed: 0.13, driftSpeed: 0.36, phase: 4.1, radius: 13, tint: 1 },
    ];

    let width = document.documentElement.clientWidth || window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    let panes: GlassPane[] = allPanes.slice(0, width < 640 ? 6 : 9);
    let scaleSize = 1;

    const resize = () => {
      const box = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(1, Math.round(box?.width || document.documentElement.clientWidth || window.innerWidth));
      height = Math.max(1, Math.round(box?.height || window.innerHeight));
      dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Adaptive viewport breakpoints: phone (<640), tablet (640-1023), desktop (>=1024)
      if (width < 640) {
        panes = allPanes.slice(0, 6);
        scaleSize = Math.max(0.62, Math.min(0.76, width / 540));
      } else if (width < 1024) {
        panes = allPanes.slice(0, 8);
        scaleSize = 0.86;
      } else {
        panes = allPanes.slice(0, 9);
        scaleSize = Math.min(1.12, Math.max(0.95, width / 1440));
      }
    };
    resize();

    const pointer = {
      normX: 0,
      normY: 0,
      curX: 0,
      curY: 0,
      pxX: -9999,
      pxY: -9999,
      active: false,
    };

    const scrollState = {
      targetY: window.scrollY || 0,
      curY: window.scrollY || 0,
    };

    const ripples: TapRipple[] = [];

    const onPointerMove = (e: PointerEvent) => {
      if (!hasFinePointer || e.pointerType === 'touch') return;
      pointer.pxX = e.clientX;
      pointer.pxY = e.clientY;
      pointer.normX = (e.clientX / Math.max(1, width) - 0.5) * 2;
      pointer.normY = (e.clientY / Math.max(1, height) - 0.5) * 2;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
      pointer.normX = 0;
      pointer.normY = 0;
      pointer.pxX = -9999;
      pointer.pxY = -9999;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (ripples.length >= 4) ripples.shift();
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        start: performance.now(),
        maxRadius: Math.min(340, Math.max(180, Math.min(width, height) * 0.42)),
      });
    };

    const onScroll = () => {
      scrollState.targetY = window.scrollY || 0;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('orientationchange', resize, { passive: true });
    window.visualViewport?.addEventListener('resize', resize, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 16.67, 2.4);
      lastTime = now;

      if (document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const ease = Math.min(1, 0.08 * dt);
      pointer.curX += (pointer.normX - pointer.curX) * ease;
      pointer.curY += (pointer.normY - pointer.curY) * ease;
      scrollState.curY += (scrollState.targetY - scrollState.curY) * Math.min(1, 0.1 * dt);

      ctx.clearRect(0, 0, width, height);

      const { c1, c2, c3, isDark } = palette;
      const paletteList = [c1, c2, c3];
      const tSec = now * 0.001;
      const minDim = Math.min(width, height);
      const scrollPhase = (scrollState.curY / Math.max(400, height)) * 0.5;

      // 1. Vivid Lissajous Liquid Mesh Gradient Pools (responsive to viewport proportions & scroll)
      for (let i = 0; i < meshOrbs.length; i += 1) {
        const orb = meshOrbs[i];
        const px =
          (orb.baseX +
            Math.sin(tSec * orb.freqX + orb.phase + scrollPhase * 0.15) * orb.ampX +
            pointer.curX * 0.04) *
          width;
        const py =
          (orb.baseY +
            Math.cos(tSec * orb.freqY + orb.phase - scrollPhase * 0.2) * orb.ampY +
            pointer.curY * 0.04) *
          height;
        const r = Math.max(200, minDim * 0.55 + width * 0.14) * (orb.radiusRatio / 0.43);
        const rgb = paletteList[orb.tint];
        const centerAlpha = isDark ? 0.34 : 0.28;

        const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
        grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${centerAlpha})`);
        grad.addColorStop(0.45, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(centerAlpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Sweeping Volumetric Diagonal Light Beams
      ctx.save();
      for (let b = 0; b < 3; b += 1) {
        const sweep = Math.sin(tSec * (0.24 + b * 0.07) + b * 2.1 + scrollPhase * 0.25);
        const beamX = width * (0.2 + b * 0.32 + sweep * 0.12) + pointer.curX * (20 + b * 12);
        const beamWidth = Math.max(100, minDim * (0.22 + b * 0.05));
        const rgb = b === 1 ? c2 : c1;
        const beamAlpha = (isDark ? 0.12 : 0.11) * (0.65 + 0.35 * Math.cos(tSec * 0.4 + b));

        ctx.save();
        ctx.translate(beamX, height * 0.5);
        ctx.rotate(-0.42 + Math.sin(tSec * 0.15 + b) * 0.04);

        const beamGrad = ctx.createLinearGradient(-beamWidth, 0, beamWidth, 0);
        beamGrad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
        beamGrad.addColorStop(0.5, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${beamAlpha.toFixed(3)})`);
        beamGrad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);

        ctx.fillStyle = beamGrad;
        ctx.fillRect(-beamWidth, -height * 1.1, beamWidth * 2, height * 2.2);
        ctx.restore();
      }
      ctx.restore();

      // Prune finished tap/click ripples and render subtle spatial shockwave rings
      for (let rIdx = ripples.length - 1; rIdx >= 0; rIdx -= 1) {
        const rip = ripples[rIdx];
        const age = (now - rip.start) / 950;
        if (age >= 1) {
          ripples.splice(rIdx, 1);
          continue;
        }
        const eased = 1 - Math.pow(1 - age, 3);
        const rad = 14 + eased * rip.maxRadius;
        const alpha = (1 - age) * (isDark ? 0.32 : 0.26);

        ctx.save();
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rad, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6 * (1 - age * 0.5);
        ctx.stroke();

        if (age > 0.14) {
          const innerRad = rad * 0.65;
          ctx.beginPath();
          ctx.arc(rip.x, rip.y, innerRad, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${(alpha * 0.65).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Zero-Gravity Frosted Glass Panes (scroll depth + tap shockwave nudge + desktop hover highlight)
      const hoverInfluenceRadius = Math.max(150, minDim * 0.24);
      const wrapMargin = 70;
      const wrapSpan = height + wrapMargin * 2;

      for (let i = 0; i < panes.length; i += 1) {
        const p = panes[i];
        const floatY = Math.sin(tSec * p.driftSpeed + p.phase) * (width < 640 ? 12 : 18);
        const floatX = Math.cos(tSec * p.driftSpeed * 0.75 + p.phase) * (width < 640 ? 8 : 12);

        // Wrap vertical scroll parallax smoothly so tiles stay evenly distributed while scrolling
        const rawY = p.yRatio * height - scrollState.curY * 0.14 * p.depth;
        const wrappedY = ((((rawY + wrapMargin) % wrapSpan) + wrapSpan) % wrapSpan) - wrapMargin;

        let px = p.xRatio * width + floatX + pointer.curX * 34 * p.depth;
        let py = wrappedY + floatY + pointer.curY * 26 * p.depth;
        let hoverBoost = 0;

        // Subtle magnetic push away & rim brighten when hovering nearby on desktop
        if (hasFinePointer && pointer.active) {
          const dx = px - pointer.pxX;
          const dy = py - pointer.pxY;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < hoverInfluenceRadius) {
            const strength = 1 - dist / hoverInfluenceRadius;
            hoverBoost = strength;
            px += (dx / dist) * strength * 16 * p.depth;
            py += (dy / dist) * strength * 16 * p.depth;
          }
        }

        // Tactile ripple nudge on click or mobile tap
        for (let rIdx = 0; rIdx < ripples.length; rIdx += 1) {
          const rip = ripples[rIdx];
          const age = (now - rip.start) / 950;
          const waveRad = 14 + (1 - Math.pow(1 - age, 3)) * rip.maxRadius;
          const dx = px - rip.x;
          const dy = py - rip.y;
          const dist = Math.hypot(dx, dy);
          const band = 75;
          if (dist > 1 && Math.abs(dist - waveRad) < band) {
            const impulse = (1 - Math.abs(dist - waveRad) / band) * (1 - age) * 18 * p.depth;
            px += (dx / dist) * impulse;
            py += (dy / dist) * impulse;
            hoverBoost = Math.max(hoverBoost, (1 - age) * 0.65);
          }
        }

        // Clamp horizontal position slightly away from narrow mobile screen edges
        const safeMargin = width < 640 ? 18 : 24;
        px = Math.max(safeMargin, Math.min(width - safeMargin, px));

        const size = p.size * scaleSize * (1 + hoverBoost * 0.14);
        const rot = p.rot + tSec * p.rotSpeed + pointer.curX * 0.08 * p.depth + hoverBoost * 0.18;
        const rgb = p.tint === 0 ? c1 : c2;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);

        drawRoundedRectPath(ctx, -size / 2, -size / 2, size, size, p.radius * scaleSize);

        // Glass body gradient
        const glassGrad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
        if (isDark) {
          glassGrad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(0.2 + hoverBoost * 0.14).toFixed(3)})`);
          glassGrad.addColorStop(1, 'rgba(15, 23, 42, 0.14)');
        } else {
          glassGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.52 + hoverBoost * 0.2).toFixed(3)})`);
          glassGrad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(0.16 + hoverBoost * 0.12).toFixed(3)})`);
        }
        ctx.fillStyle = glassGrad;
        ctx.fill();

        // Crisp specular glass rim
        ctx.strokeStyle = isDark
          ? `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(0.36 + hoverBoost * 0.3).toFixed(3)})`
          : `rgba(255, 255, 255, ${(0.72 + hoverBoost * 0.24).toFixed(3)})`;
        ctx.lineWidth = 1.25 + hoverBoost * 0.6;
        ctx.stroke();

        // Inner micro sheen accent bar
        ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(isDark ? 0.3 : 0.24) + hoverBoost * 0.22})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-size * 0.24, -size * 0.24);
        ctx.lineTo(size * 0.24, -size * 0.24);
        ctx.stroke();

        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      finePointerMq.removeEventListener?.('change', onPointerCapChange);
      window.removeEventListener('notebase-theme-change', onThemeChange);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />
    </div>
  );
}
