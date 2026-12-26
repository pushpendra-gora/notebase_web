import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowLeft, ExternalLink, Play } from 'lucide-react';
import { motion } from 'motion/react';
import { NOTEBASE_CONFIG } from '../config/notebaseConfig';
import { detectSoftwareGl } from '../utils/noteBaseLogo3D';
import { BrandLogo } from './BrandLogo';

interface Logo3DShowcaseProps {
  onBack?: () => void;
  onLoadLive?: () => void;
}

const IDLE_ROT_X = THREE.MathUtils.degToRad(8);
const IDLE_ROT_Y = THREE.MathUtils.degToRad(-16);


function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function createRoundedSquareShape(size: number, radius: number): THREE.Shape {
  const half = size / 2;
  const r = Math.min(radius, half);
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);
  return shape;
}

function normalizeShapeUVs(geometry: THREE.ShapeGeometry, size: number) {
  const pos = geometry.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uvs[i * 2] = (x + size / 2) / size;
    uvs[i * 2 + 1] = (y + size / 2) / size;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function paintFrontTexture(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = canvas.width;
  ctx.clearRect(0, 0, s, s);

  // Clean crisp porcelain-white front plate
  const bgGrad = ctx.createLinearGradient(0, 0, s, s);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(1, '#F8FAFC');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, s, s);

  if (img && img.complete && img.naturalWidth > 0) {
    const pad = s * 0.13;
    ctx.drawImage(img, pad, pad, s - pad * 2, s - pad * 2);
  }
}

function paintBackTexture(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = canvas.width;
  ctx.clearRect(0, 0, s, s);

  // Deep obsidian metallic back plate
  const bgGrad = ctx.createLinearGradient(0, 0, s, s);
  bgGrad.addColorStop(0, '#1E293B');
  bgGrad.addColorStop(0.55, '#111827');
  bgGrad.addColorStop(1, '#070B14');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, s, s);

  // Subtle white icon badge centered on the back
  const badgeSize = s * 0.42;
  const badgeX = (s - badgeSize) / 2;
  const badgeY = s * 0.19;
  drawRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, s * 0.09);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  if (img && img.complete && img.naturalWidth > 0) {
    const iconPad = badgeSize * 0.12;
    ctx.drawImage(
      img,
      badgeX + iconPad,
      badgeY + iconPad,
      badgeSize - iconPad * 2,
      badgeSize - iconPad * 2
    );
  }

  // Embossed NoteBase caption underneath
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = `700 ${Math.round(s * 0.088)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(NOTEBASE_CONFIG.appName, s / 2, s * 0.77);
}

export function Logo3DShowcase({ onBack, onLoadLive }: Logo3DShowcaseProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);

  const stateRef = useRef({
    curX: THREE.MathUtils.degToRad(18),
    curY: THREE.MathUtils.degToRad(-165),
    curZ: 0,
    tgtX: IDLE_ROT_X,
    tgtY: IDLE_ROT_Y,
    tgtZ: 0,
    glideActive: true,
    glideStartTime: 0,
    glideDuration: 0.95,
    glideFromX: THREE.MathUtils.degToRad(18),
    glideFromY: THREE.MathUtils.degToRad(-165),
    glideFromZ: 0,
    dragging: false,
    requestRender: () => {},
  });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const prevSingleRef = useRef<{ x: number; y: number } | null>(null);
  const prevTwoAngleRef = useRef<number | null>(null);

  const startGlideHome = (durationSec = 1.45) => {
    const st = stateRef.current;
    st.glideActive = true;
    st.glideStartTime = performance.now();
    st.glideDuration = durationSec;
    st.glideFromX = st.curX;
    st.glideFromY = st.curY;
    st.glideFromZ = st.curZ;
    st.tgtX = IDLE_ROT_X;
    st.tgtY = IDLE_ROT_Y;
    st.tgtZ = 0;
    st.requestRender();
  };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || webglFallback) return;

    const isSoftwareGl = detectSoftwareGl();

    // 1. Scene & Transparent Renderer
    const scene = new THREE.Scene();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setClearColor(0x000000, 0);

    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    mount.appendChild(renderer.domElement);

    // 2. Crisp Studio 4-Point Lighting Rig (zero slow PMREM cubemap pre-render on startup)
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffdf5, 1.75);
    keyLight.position.set(4, 6, 8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 1.55);
    rimLight.position.set(-6, -3, -7);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.9);
    fillLight.position.set(-4, 4, 5);
    scene.add(fillLight);

    // 3. Solid Watertight Rounded-Square Extruded Medallion Body
    const bodySize = 1.66;
    const bodyRadius = 0.36;
    const bodyDepth = 0.24;
    const bevelThickness = 0.055;
    const bevelSize = 0.05;

    const bodyShape = createRoundedSquareShape(bodySize, bodyRadius);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: bodyDepth,
      bevelEnabled: true,
      bevelThickness,
      bevelSize,
      bevelSegments: 3,
      curveSegments: 12,
    });
    bodyGeo.center();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x161f30,
      roughness: 0.32,
      metalness: 0.45,
    });

    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);

    // 5. Crisp Front & Back Face Plates (Flush with Solid Bevel Caps)
    const faceSize = bodySize - 0.04;
    const faceRadius = bodyRadius - 0.02;
    const faceShape = createRoundedSquareShape(faceSize, faceRadius);
    const faceGeo = new THREE.ShapeGeometry(faceShape, 24);
    normalizeShapeUVs(faceGeo, faceSize);

    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = 512;
    frontCanvas.height = 512;
    paintFrontTexture(frontCanvas, null);

    const backCanvas = document.createElement('canvas');
    backCanvas.width = 512;
    backCanvas.height = 512;
    paintBackTexture(backCanvas, null);

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = maxAniso;

    const backTex = new THREE.CanvasTexture(backCanvas);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.anisotropy = maxAniso;

    const frontMat = new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: 0.38,
      metalness: 0.04,
      envMapIntensity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const backMat = new THREE.MeshStandardMaterial({
      map: backTex,
      roughness: 0.42,
      metalness: 0.12,
      envMapIntensity: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const capZ = bodyDepth / 2 + bevelThickness + 0.002;
    const frontMesh = new THREE.Mesh(faceGeo, frontMat);
    frontMesh.position.z = capZ;

    const backMesh = new THREE.Mesh(faceGeo, backMat);
    backMesh.position.z = -capZ;
    backMesh.rotation.y = Math.PI;

    const medallionGroup = new THREE.Group();
    medallionGroup.add(bodyMesh, frontMesh, backMesh);
    scene.add(medallionGroup);

    // 6. Camera & Responsive Sizing
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
    camera.position.set(0, 0, 5.2);
    camera.lookAt(0, 0, 0);
    renderer.compile(scene, camera);

    const st = stateRef.current;
    st.curX = THREE.MathUtils.degToRad(18);
    st.curY = THREE.MathUtils.degToRad(-165);
    st.curZ = 0;
    st.tgtX = IDLE_ROT_X;
    st.tgtY = IDLE_ROT_Y;
    st.tgtZ = 0;
    st.glideActive = true;
    st.glideStartTime = performance.now() + 40;
    st.glideDuration = 0.95;
    st.glideFromX = st.curX;
    st.glideFromY = st.curY;
    st.glideFromZ = 0;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastFrameTime = performance.now();
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
        lastFrameTime = now;

        let needsMoreFrames = false;

        if (st.glideActive) {
          const elapsed = (now - st.glideStartTime) / 1000;
          if (elapsed < 0) {
            needsMoreFrames = true;
          } else {
            const progress = Math.min(elapsed / st.glideDuration, 1);
            const eased = easeOutCubic(progress);
            st.curX = THREE.MathUtils.lerp(st.glideFromX, IDLE_ROT_X, eased);
            st.curY = THREE.MathUtils.lerp(st.glideFromY, IDLE_ROT_Y, eased);
            st.curZ = THREE.MathUtils.lerp(st.glideFromZ, 0, eased);
            if (progress >= 1) {
              st.curX = IDLE_ROT_X;
              st.curY = IDLE_ROT_Y;
              st.curZ = 0;
              st.glideActive = false;
            } else {
              needsMoreFrames = true;
            }
          }
        } else {
          const lambda = 16;
          st.curX = THREE.MathUtils.damp(st.curX, st.tgtX, lambda, dt);
          st.curY = THREE.MathUtils.damp(st.curY, st.tgtY, lambda, dt);
          st.curZ = THREE.MathUtils.damp(st.curZ, st.tgtZ, lambda, dt);

          const diff =
            Math.abs(st.curX - st.tgtX) +
            Math.abs(st.curY - st.tgtY) +
            Math.abs(st.curZ - st.tgtZ);
          if (diff > 0.0008 || st.dragging) {
            needsMoreFrames = true;
          } else {
            st.curX = st.tgtX;
            st.curY = st.tgtY;
            st.curZ = st.tgtZ;
          }
        }

        medallionGroup.rotation.set(st.curX, st.curY, st.curZ, 'YXZ');
        renderer.render(scene, camera);

        const done = () => {
          if (disposed) return;
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    st.requestRender = requestRender;

    // Load local NoteBase PNG icon onto both front & back medallion faces
    const logoImg = new Image();
    logoImg.crossOrigin = 'anonymous';
    logoImg.onload = () => {
      if (disposed) return;
      paintFrontTexture(frontCanvas, logoImg);
      paintBackTexture(backCanvas, logoImg);
      frontTex.needsUpdate = true;
      backTex.needsUpdate = true;
      requestRender();
    };
    logoImg.src = NOTEBASE_CONFIG.logoPath;

    const updateSize = () => {
      const w = Math.max(mount.clientWidth, 1);
      const h = Math.max(mount.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(mount);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      bodyGeo.dispose();
      faceGeo.dispose();
      bodyMat.dispose();
      frontMat.dispose();
      backMat.dispose();
      frontTex.dispose();
      backTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      st.requestRender = () => {};
    };
  }, [webglFallback]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const st = stateRef.current;
    st.glideActive = false;
    st.tgtX = st.curX;
    st.tgtY = st.curY;
    st.tgtZ = st.curZ;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic or unsupported pointers
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    st.dragging = true;
    setIsDragging(true);

    if (pointersRef.current.size === 1) {
      prevSingleRef.current = { x: e.clientX, y: e.clientY };
      prevTwoAngleRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      prevTwoAngleRef.current = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      prevSingleRef.current = null;
    }

    st.requestRender();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const st = stateRef.current;

    if (pointersRef.current.size >= 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      if (prevTwoAngleRef.current !== null) {
        let delta = angle - prevTwoAngleRef.current;
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        st.tgtZ -= delta;
      }
      prevTwoAngleRef.current = angle;
      st.requestRender();
      return;
    }

    if (!prevSingleRef.current) return;
    const dx = e.clientX - prevSingleRef.current.x;
    const dy = e.clientY - prevSingleRef.current.y;

    const rect = stageRef.current?.getBoundingClientRect();
    if (rect) {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rx = (e.clientX - cx) / (rect.width / 2);
      const ry = (e.clientY - cy) / (rect.height / 2);
      const cross = rx * dy - ry * dx;
      st.tgtZ -= cross * 0.004;
    }

    st.tgtY += dx * 0.018;
    st.tgtX += dy * 0.018;

    prevSingleRef.current = { x: e.clientX, y: e.clientY };
    st.requestRender();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    }
    const st = stateRef.current;
    if (pointersRef.current.size === 0) {
      st.dragging = false;
      setIsDragging(false);
      prevSingleRef.current = null;
      prevTwoAngleRef.current = null;
      startGlideHome(1.45);
    } else if (pointersRef.current.size === 1) {
      const [remaining] = Array.from(pointersRef.current.values());
      prevSingleRef.current = { x: remaining.x, y: remaining.y };
      prevTwoAngleRef.current = null;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-0 z-20 flex flex-col bg-gradient-to-b from-[#F4F0FF] via-[#FCFBFF] to-[#EEF2FF] select-none"
    >
      {/* Top Bar inside Phone */}
      {onBack && (
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <button
            type="button"
            onClick={onBack}
            onPointerDown={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 border border-slate-200/80 shadow-xs hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
        </div>
      )}

      {/* Interactive Solid WebGL 3D Logo Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative flex-1 flex flex-col items-center justify-center touch-pan-y ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Soft ambient halo behind 3D logo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-52 w-52 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(221,214,254,0.68) 0%, transparent 70%)',
          }}
        />

        {/* Dedicated Solid Three.js WebGL Canvas or BrandLogo Fallback */}
        {webglFallback ? (
          <div className="relative z-10 flex h-56 w-56 items-center justify-center sm:h-60 sm:w-60">
            <BrandLogo size="xl" />
          </div>
        ) : (
          <div
            ref={mountRef}
            className="relative z-10 h-56 w-56 sm:h-60 sm:w-60 pointer-events-none"
          />
        )}

        {/* Soft Ground Shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none -mt-3 h-4 w-28 rounded-full"
          style={{
            background: 'radial-gradient(ellipse at center, rgba(15,23,42,0.22) 0%, transparent 72%)',
          }}
        />

        {/* Brand Label */}
        <div className="mt-3 text-center px-6">
          <p className="font-display text-xl font-extrabold tracking-tight text-[#0F172A]">
            {NOTEBASE_CONFIG.appName}
          </p>
        </div>
      </div>

      {onLoadLive && (
        <div className="relative z-20 flex flex-col gap-1.5 px-4 pb-3">
          <button
            type="button"
            onClick={onLoadLive}
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#111827] px-3 py-2 text-[11px] font-semibold text-white shadow-xs hover:bg-[#1E293B] transition-colors cursor-pointer"
          >
            <Play className="h-3 w-3 fill-current" />
            <span>Load Live App Preview</span>
          </button>
          <a
            href={NOTEBASE_CONFIG.webAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/90 px-3 py-1.5 text-[10px] font-semibold text-slate-700 border border-slate-200/80 hover:bg-white transition-colors"
          >
            <span>Open Full Web Portal</span>
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>
      )}
    </motion.div>
  );
}
