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
 * - Zero-gravity tumbling 3D frosted glass tiles with spatial depth parallax on desktop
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

    // 5 rich organic mesh pools moving along smooth Lissajous figure-8 orbits
    const meshOrbs: MeshOrb[] = [
      { baseX: 0.18, baseY: 0.22, ampX: 0.16, ampY: 0.14, freqX: 0.23, freqY: 0.17, phase: 0.0, radiusRatio: 0.44, tint: 0 },
      { baseX: 0.82, baseY: 0.28, ampX: 0.15, ampY: 0.18, freqX: 0.19, freqY: 0.25, phase: 1.7, radiusRatio: 0.46, tint: 1 },
      { baseX: 0.52, baseY: 0.54, ampX: 0.22, ampY: 0.15, freqX: 0.15, freqY: 0.21, phase: 3.1, radiusRatio: 0.42, tint: 2 },
      { baseX: 0.22, baseY: 0.82, ampX: 0.18, ampY: 0.12, freqX: 0.21, freqY: 0.16, phase: 4.5, radiusRatio: 0.4, tint: 1 },
      { baseX: 0.8, baseY: 0.78, ampX: 0.16, ampY: 0.15, freqX: 0.17, freqY: 0.22, phase: 5.4, radiusRatio: 0.43, tint: 0 },
    ];

    // Zero-gravity floating frosted glass rounded-square panes framed around the canvas
    const paneCount = width < 640 ? 6 : 9;
    const allPanes: readonly GlassPane[] = [
      { xRatio: 0.08, yRatio: 0.18, size: 54, depth: 0.9, rot: 0.3, rotSpeed: 0.14, driftSpeed: 0.35, phase: 0.4, radius: 16, tint: 0 },
      { xRatio: 0.91, yRatio: 0.16, size: 62, depth: 1.1, rot: -0.4, rotSpeed: -0.11, driftSpeed: 0.28, phase: 1.6, radius: 18, tint: 1 },
      { xRatio: 0.06, yRatio: 0.62, size: 46, depth: 0.65, rot: 0.7, rotSpeed: 0.16, driftSpeed: 0.4, phase: 2.5, radius: 14, tint: 1 },
      { xRatio: 0.93, yRatio: 0.56, size: 58, depth: 0.95, rot: -0.2, rotSpeed: -0.13, driftSpeed: 0.31, phase: 3.7, radius: 16, tint: 0 },
      { xRatio: 0.24, yRatio: 0.88, size: 50, depth: 0.8, rot: 0.5, rotSpeed: 0.12, driftSpeed: 0.33, phase: 4.9, radius: 15, tint: 0 },
      { xRatio: 0.78, yRatio: 0.86, size: 64, depth: 1.15, rot: -0.6, rotSpeed: -0.15, driftSpeed: 0.27, phase: 5.8, radius: 20, tint: 1 },
      { xRatio: 0.48, yRatio: 0.12, size: 40, depth: 0.55, rot: 0.25, rotSpeed: 0.18, driftSpeed: 0.38, phase: 1.1, radius: 12, tint: 1 },
      { xRatio: 0.35, yRatio: 0.44, size: 36, depth: 0.5, rot: -0.5, rotSpeed: -0.16, driftSpeed: 0.42, phase: 2.9, radius: 11, tint: 0 },
      { xRatio: 0.66, yRatio: 0.42, size: 42, depth: 0.6, rot: 0.4, rotSpeed: 0.13, driftSpeed: 0.36, phase: 4.1, radius: 13, tint: 1 },
    ];
    const panes = allPanes.slice(0, paneCount);

    const pointer = {
      normX: 0,
      normY: 0,
      curX: 0,
      curY: 0,
      active: false,
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!hasFinePointer || e.pointerType === 'touch') return;
      pointer.normX = (e.clientX / Math.max(1, width) - 0.5) * 2;
      pointer.normY = (e.clientY / Math.max(1, height) - 0.5) * 2;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
      pointer.normX = 0;
      pointer.normY = 0;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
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

      const ease = Math.min(1, 0.08 * dt);
      pointer.curX += (pointer.normX - pointer.curX) * ease;
      pointer.curY += (pointer.normY - pointer.curY) * ease;

      ctx.clearRect(0, 0, width, height);

      const { c1, c2, c3, isDark } = palette;
      const paletteList = [c1, c2, c3];
      const tSec = now * 0.001;
      const minDim = Math.min(width, height);
      const maxDim = Math.max(width, height);

      // 1. Vivid Lissajous Liquid Mesh Gradient Pools
      for (let i = 0; i < meshOrbs.length; i += 1) {
        const orb = meshOrbs[i];
        const px =
          (orb.baseX +
            Math.sin(tSec * orb.freqX + orb.phase) * orb.ampX +
            pointer.curX * 0.035) *
          width;
        const py =
          (orb.baseY +
            Math.cos(tSec * orb.freqY + orb.phase) * orb.ampY +
            pointer.curY * 0.035) *
          height;
        const r = Math.max(240, maxDim * orb.radiusRatio);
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
        const sweep = Math.sin(tSec * (0.24 + b * 0.07) + b * 2.1);
        const beamX = width * (0.2 + b * 0.32 + sweep * 0.12) + pointer.curX * (18 + b * 10);
        const beamWidth = Math.max(120, minDim * (0.22 + b * 0.05));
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

      // 3. Zero-Gravity Frosted Glass Panes with Spatial 3D Depth Parallax
      const scaleSize = width < 640 ? 0.72 : 1;
      for (let i = 0; i < panes.length; i += 1) {
        const p = panes[i];
        const floatY = Math.sin(tSec * p.driftSpeed + p.phase) * 18;
        const floatX = Math.cos(tSec * p.driftSpeed * 0.75 + p.phase) * 12;
        const px = p.xRatio * width + floatX + pointer.curX * 32 * p.depth;
        const py = p.yRatio * height + floatY + pointer.curY * 26 * p.depth;
        const size = p.size * scaleSize;
        const rot = p.rot + tSec * p.rotSpeed + pointer.curX * 0.08 * p.depth;
        const rgb = p.tint === 0 ? c1 : c2;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);

        drawRoundedRectPath(ctx, -size / 2, -size / 2, size, size, p.radius * scaleSize);

        // Glass body gradient
        const glassGrad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
        if (isDark) {
          glassGrad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.20)`);
          glassGrad.addColorStop(1, 'rgba(15, 23, 42, 0.14)');
        } else {
          glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
          glassGrad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.16)`);
        }
        ctx.fillStyle = glassGrad;
        ctx.fill();

        // Crisp specular glass rim
        ctx.strokeStyle = isDark
          ? `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.36)`
          : 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Inner micro sheen accent bar
        ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${isDark ? 0.3 : 0.24})`;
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
      window.removeEventListener('notebase-theme-change', onThemeChange);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block" />
    </div>
  );
}
