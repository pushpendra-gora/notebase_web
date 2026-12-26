import { useEffect, useRef } from 'react';
import { getActiveTheme, getThemeOption } from '../hooks/useTheme';

interface AmbientNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  accent: 0 | 1;
  shape: 'dot' | 'ring' | 'diamond';
}

interface CursorSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  accent: 0 | 1;
  shape: 'dot' | 'ring' | 'diamond';
  rot: number;
}

interface ClickRipple {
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
  const c1 = hexToRgb(opt.swatch);
  const c2 = hexToRgb(opt.dotColor);
  return {
    c1,
    c2,
    isDark: opt.isDark,
  };
}

/**
 * Interactive GPU + lightweight Canvas live studio background:
 * - Sweeping theme-synced aurora mesh & slow conic halo
 * - Autonomous drifting geometric constellation nodes
 * - Smooth cursor spotlight glow + magnetic cursor web links
 * - Multi-shape cursor trail sparks (dots, rings, diamonds)
 * - Concentric ripple shockwave + micro-burst on click/tap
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

    const nodeCount = width < 640 ? 22 : 38;
    const shapes: Array<'dot' | 'ring' | 'diamond'> = ['dot', 'ring', 'diamond'];
    const nodes: AmbientNode[] = Array.from({ length: nodeCount }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      radius: 1.8 + (idx % 3) * 0.9,
      alpha: 0.28 + Math.random() * 0.34,
      accent: idx % 2 === 0 ? 0 : 1,
      shape: shapes[idx % shapes.length],
    }));

    const sparks: CursorSpark[] = [];
    const ripples: ClickRipple[] = [];

    const pointer = {
      x: width * 0.5,
      y: height * 0.35,
      curX: width * 0.5,
      curY: height * 0.35,
      active: false,
      lastSpawnX: -999,
      lastSpawnY: -999,
      shapeIdx: 0,
    };

    const spawnSpark = (x: number, y: number, speed = 1) => {
      if (sparks.length >= 34) {
        sparks.shift();
      }
      const idx = pointer.shapeIdx++;
      const angle = Math.random() * Math.PI * 2;
      const vel = (0.35 + Math.random() * 0.75) * speed;
      sparks.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * vel,
        vy: Math.sin(angle) * vel - 0.35,
        size: 2.4 + (idx % 3) * 1.4,
        life: 0,
        maxLife: 28 + Math.random() * 18,
        accent: idx % 2 === 0 ? 0 : 1,
        shape: shapes[idx % shapes.length],
        rot: Math.random() * Math.PI,
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;

      const dx = e.clientX - pointer.lastSpawnX;
      const dy = e.clientY - pointer.lastSpawnY;
      if (dx * dx + dy * dy >= 324) {
        pointer.lastSpawnX = e.clientX;
        pointer.lastSpawnY = e.clientY;
        spawnSpark(e.clientX, e.clientY, 0.85);
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;

      if (ripples.length >= 5) {
        ripples.shift();
      }
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        radius: 6,
        maxRadius: width < 640 ? 95 : 135,
        life: 0,
        maxLife: 36,
        accent: ripples.length % 2 === 0 ? 0 : 1,
      });

      for (let i = 0; i < 7; i += 1) {
        spawnSpark(e.clientX, e.clientY, 1.8);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('resize', resize, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const drawShape = (
      x: number,
      y: number,
      size: number,
      shape: 'dot' | 'ring' | 'diamond',
      rot: number,
      rgb: [number, number, number],
      alpha: number,
    ) => {
      const [r, g, b] = rgb;
      if (shape === 'dot') {
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      } else if (shape === 'ring') {
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.arc(x, y, size * 1.25, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        const side = size * 1.55;
        ctx.fillRect(-side / 2, -side / 2, side, side);
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 16.67, 2.4);
      lastTime = now;

      if (document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      // Smooth damped cursor tracking for spotlight & magnetic links
      pointer.curX += (pointer.x - pointer.curX) * Math.min(1, 0.16 * dt);
      pointer.curY += (pointer.y - pointer.curY) * Math.min(1, 0.16 * dt);

      const spot = spotlightRef.current;
      if (spot) {
        spot.style.transform = `translate3d(${(pointer.curX - 240).toFixed(1)}px, ${(pointer.curY - 240).toFixed(1)}px, 0)`;
        spot.style.opacity = pointer.active ? '1' : '0.45';
      }

      ctx.clearRect(0, 0, width, height);

      const { c1, c2, isDark } = palette;
      const linkAlphaScale = isDark ? 0.34 : 0.24;
      const nodeAlphaScale = isDark ? 1.15 : 0.92;
      const maxDist = width < 640 ? 105 : 138;
      const cursorMaxDist = width < 640 ? 130 : 175;
      const maxDistSq = maxDist * maxDist;
      const cursorDistSq = cursorMaxDist * cursorMaxDist;

      // 1. Update & draw drifting constellation nodes
      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];

        // Gentle magnetic swirl / push near active pointer
        if (pointer.active) {
          const dxP = pointer.curX - n.x;
          const dyP = pointer.curY - n.y;
          const dSq = dxP * dxP + dyP * dyP;
          if (dSq > 16 && dSq < cursorDistSq) {
            const dist = Math.sqrt(dSq);
            const pull = (1 - dist / cursorMaxDist) * 0.028 * dt;
            // Slight orbital drift + gentle attraction so nodes dance around the cursor
            n.vx += (dxP / dist) * pull - (dyP / dist) * pull * 0.55;
            n.vy += (dyP / dist) * pull + (dxP / dist) * pull * 0.55;
          }
        }

        // Clamp velocity and damp back toward gentle cruise speed
        n.vx *= 0.992;
        n.vy *= 0.992;
        const speedSq = n.vx * n.vx + n.vy * n.vy;
        if (speedSq < 0.04) {
          n.vx += (Math.random() - 0.5) * 0.03;
          n.vy += (Math.random() - 0.5) * 0.03;
        } else if (speedSq > 2.2) {
          const inv = 1.48 / Math.sqrt(speedSq);
          n.vx *= inv;
          n.vy *= inv;
        }

        n.x += n.vx * dt;
        n.y += n.vy * dt;

        if (n.x < -20) n.x = width + 20;
        else if (n.x > width + 20) n.x = -20;
        if (n.y < -20) n.y = height + 20;
        else if (n.y > height + 20) n.y = -20;

        const rgb = n.accent === 0 ? c1 : c2;
        drawShape(
          n.x,
          n.y,
          n.radius,
          n.shape,
          now * 0.0008 + i,
          rgb,
          Math.min(0.72, n.alpha * nodeAlphaScale),
        );

        // Node-to-node constellation links
        for (let j = i + 1; j < nodes.length; j += 1) {
          const m = nodes[j];
          const dx = n.x - m.x;
          const dy = n.y - m.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < maxDistSq) {
            const alpha = (1 - dSq / maxDistSq) * linkAlphaScale;
            ctx.strokeStyle = `rgba(${c1[0]}, ${c1[1]}, ${c1[2]}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.stroke();
          }
        }

        // Cursor-to-node magnetic web lines
        if (pointer.active) {
          const dxC = n.x - pointer.curX;
          const dyC = n.y - pointer.curY;
          const dSqC = dxC * dxC + dyC * dyC;
          if (dSqC < cursorDistSq) {
            const alpha = (1 - dSqC / cursorDistSq) * (isDark ? 0.52 : 0.38);
            ctx.strokeStyle = `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(pointer.curX, pointer.curY);
            ctx.lineTo(n.x, n.y);
            ctx.stroke();
          }
        }
      }

      // 2. Update & draw multi-shape cursor trail sparks
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += 0.04 * dt;
        const t = 1 - s.life / s.maxLife;
        const rgb = s.accent === 0 ? c1 : c2;
        drawShape(
          s.x,
          s.y,
          s.size * (0.55 + 0.45 * t),
          s.shape,
          s.rot,
          rgb,
          t * (isDark ? 0.72 : 0.56),
        );
      }

      // 3. Update & draw click/tap expanding ripple shockwaves
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        rp.life += dt;
        if (rp.life >= rp.maxLife) {
          ripples.splice(i, 1);
          continue;
        }
        const progress = rp.life / rp.maxLife;
        const eased = 1 - Math.pow(1 - progress, 3);
        const curRadius = rp.radius + (rp.maxRadius - rp.radius) * eased;
        const alpha = (1 - progress) * (isDark ? 0.55 : 0.42);
        const rgb = rp.accent === 0 ? c1 : c2;

        ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, curRadius, 0, Math.PI * 2);
        ctx.stroke();

        // Inner echo ring
        if (curRadius > 22) {
          ctx.strokeStyle = `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${(alpha * 0.55).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, curRadius * 0.62, 0, Math.PI * 2);
          ctx.stroke();
        }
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
      {/* Subtle drifting architectural dot canvas */}
      <div className="nb-live-grid absolute -inset-10 surface-grid opacity-55 [mask-image:radial-gradient(ellipse_85%_75%_at_50%_40%,#000_35%,transparent_100%)]" />

      {/* Sweeping aurora light ribbons */}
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

      {/* Cursor-following smooth GPU aura spotlight */}
      <div
        ref={spotlightRef}
        className="absolute top-0 left-0 h-[480px] w-[480px] rounded-full transition-opacity duration-300 opacity-45 will-change-transform"
        style={{
          background:
            'radial-gradient(circle, var(--nb-aura-1) 0%, var(--nb-aura-2) 34%, transparent 70%)',
        }}
      />

      {/* Interactive Constellation + Magnetic Cursor Web + Sparks + Click Ripples */}
      <canvas ref={canvasRef} className="absolute inset-0 block" />
    </div>
  );
}
