import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { NOTEBASE_CONFIG } from '../config/notebaseConfig';
import { detectSoftwareGl } from '../utils/noteBaseLogo3D';
import { BrandLogo } from './BrandLogo';

interface Logo3DMedallionProps {
  launchReady?: boolean;
  className?: string;
}

const REST_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(THREE.MathUtils.degToRad(6), THREE.MathUtils.degToRad(-12), 0, 'YXZ'),
);
const LAUNCH_START_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(THREE.MathUtils.degToRad(36), THREE.MathUtils.degToRad(-240), THREE.MathUtils.degToRad(-16), 'YXZ'),
);
const WORLD_X = new THREE.Vector3(1, 0, 0);
const WORLD_Y = new THREE.Vector3(0, 1, 0);
const WORLD_Z = new THREE.Vector3(0, 0, 1);

// Pre-allocated scratch quaternions (zero per-frame GC)
const _qYaw = new THREE.Quaternion();
const _qPitch = new THREE.Quaternion();
const _qRoll = new THREE.Quaternion();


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
  for (let i = 0; i < pos.count; i += 1) {
    uvs[i * 2] = (pos.getX(i) + size / 2) / size;
    uvs[i * 2 + 1] = (pos.getY(i) + size / 2) / size;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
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

function paintFrontPlate(canvas: HTMLCanvasElement, img: HTMLImageElement | null) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = canvas.width;
  ctx.clearRect(0, 0, s, s);

  const bgGrad = ctx.createLinearGradient(0, 0, s, s);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(1, '#F8FAFC');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, s, s);

  if (img && img.complete && img.naturalWidth > 0) {
    const pad = s * 0.12;
    ctx.drawImage(img, pad, pad, s - pad * 2, s - pad * 2);
  } else {
    ctx.fillStyle = '#0F172A';
    ctx.font = `800 ${Math.round(s * 0.48)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', s / 2, s / 2 + s * 0.02);
  }
}

function paintBackPlate(canvas: HTMLCanvasElement, img: HTMLImageElement | null) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = canvas.width;
  ctx.clearRect(0, 0, s, s);

  const bgGrad = ctx.createLinearGradient(0, 0, s, s);
  bgGrad.addColorStop(0, '#1E293B');
  bgGrad.addColorStop(0.55, '#111827');
  bgGrad.addColorStop(1, '#070B14');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, s, s);

  const badgeSize = s * 0.4;
  const badgeX = (s - badgeSize) / 2;
  const badgeY = s * 0.17;
  drawRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, s * 0.09);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  if (img && img.complete && img.naturalWidth > 0) {
    const pad = badgeSize * 0.11;
    ctx.drawImage(img, badgeX + pad, badgeY + pad, badgeSize - pad * 2, badgeSize - pad * 2);
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 ${Math.round(s * 0.095)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(NOTEBASE_CONFIG.appName, s / 2, s * 0.72);

  ctx.fillStyle = 'rgba(199, 210, 254, 0.85)';
  ctx.font = `600 ${Math.round(s * 0.052)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(NOTEBASE_CONFIG.creatorName, s / 2, s * 0.84);
}

export function Logo3DMedallion({
  launchReady = true,
  className = 'h-[190px] w-[190px] sm:h-[224px] sm:w-[224px]',
}: Logo3DMedallionProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);

  const launchReadyRef = useRef(launchReady);
  const prevLaunchReadyRef = useRef(launchReady);

  const stateRef = useRef({
    curQuat: LAUNCH_START_QUAT.clone(),
    tgtQuat: REST_QUAT.clone(),
    glideActive: launchReady,
    glideStart: performance.now() + 140,
    glideDuration: 1.55,
    glideFrom: LAUNCH_START_QUAT.clone(),
    glideTo: REST_QUAT.clone(),
    scaleIntroActive: true,
    scaleFrom: 0.42,
    scaleTo: 1,
    dragging: false,
    requestRender: () => {},
    triggerLaunch: () => {},
    triggerExit: () => {},
    startGlideHome: (_dur?: number) => {},
    rotateBy: (_dYaw: number, _dPitch: number, _dRoll?: number) => {},
  });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const prevSingleRef = useRef<{ x: number; y: number; shift: boolean } | null>(null);
  const prevTwoAngleRef = useRef<number | null>(null);
  const prevTwoMidRef = useRef<{ x: number; y: number } | null>(null);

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
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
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

    // 2. Studio RoomEnvironment Reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // 3. Sculpted 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xc7d2fe, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffdf7, 1.55);
    keyLight.position.set(4.5, 6.5, 8.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc4b5fd, 1.35);
    rimLight.position.set(-6, -3, -7);
    scene.add(rimLight);

    // 4. Solid Watertight Beveled Rounded-Square Obsidian Medallion Body
    const bodySize = 1.68;
    const bodyRadius = 0.38;
    const bodyDepth = 0.28;
    const bevelThickness = 0.06;
    const bevelSize = 0.055;

    const bodyShape = createRoundedSquareShape(bodySize, bodyRadius);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: bodyDepth,
      bevelEnabled: true,
      bevelThickness,
      bevelSize,
      bevelSegments: 6,
      curveSegments: 24,
    });
    bodyGeo.center();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.26,
      metalness: 0.65,
      envMapIntensity: 0.8,
    });

    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);

    // Subtle metallic indigo accent rim inset around the obsidian bezel
    const faceSize = bodySize - 0.06;
    const faceRadius = bodyRadius - 0.025;
    const faceShape = createRoundedSquareShape(faceSize, faceRadius);
    const faceGeo = new THREE.ShapeGeometry(faceShape, 24);
    normalizeShapeUVs(faceGeo, faceSize);

    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = 512;
    frontCanvas.height = 512;
    paintFrontPlate(frontCanvas, null);

    const backCanvas = document.createElement('canvas');
    backCanvas.width = 512;
    backCanvas.height = 512;
    paintBackPlate(backCanvas, null);

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = maxAniso;

    const backTex = new THREE.CanvasTexture(backCanvas);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.anisotropy = maxAniso;

    const frontMat = new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: 0.34,
      metalness: 0.04,
      envMapIntensity: 0.26,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const backMat = new THREE.MeshStandardMaterial({
      map: backTex,
      roughness: 0.4,
      metalness: 0.14,
      envMapIntensity: 0.34,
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

    // 5. Camera with clean framing so 360° diagonal corners never clip
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0, 5.15);
    camera.lookAt(0, 0, 0);

    const st = stateRef.current;
    st.curQuat.copy(LAUNCH_START_QUAT);
    st.tgtQuat.copy(REST_QUAT);
    st.glideFrom.copy(LAUNCH_START_QUAT);
    st.glideActive = launchReadyRef.current;
    st.glideStart = performance.now() + 140;
    st.glideDuration = 1.55;
    st.scaleIntroActive = true;
    medallionGroup.scale.setScalar(launchReadyRef.current ? 0.42 : 0.01);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastNow = performance.now();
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
        const dt = Math.min((now - lastNow) / 1000, 0.05);
        lastNow = now;

        let needsMore = false;

        if (st.glideActive) {
          const elapsed = (now - st.glideStart) / 1000;
          if (elapsed < 0) {
            needsMore = true;
          } else {
            const progress = Math.min(elapsed / st.glideDuration, 1);
            const eased = easeOutCubic(progress);
            st.curQuat.copy(st.glideFrom).slerp(st.glideTo, eased);
            if (st.scaleIntroActive) {
              medallionGroup.scale.setScalar(
                THREE.MathUtils.lerp(st.scaleFrom, st.scaleTo, eased),
              );
            }
            if (progress >= 1) {
              st.curQuat.copy(st.glideTo);
              st.tgtQuat.copy(st.glideTo);
              st.glideActive = false;
              st.scaleIntroActive = false;
              medallionGroup.scale.setScalar(st.scaleTo);
            } else {
              needsMore = true;
            }
          }
        } else {
          if (st.scaleIntroActive && launchReadyRef.current) {
            st.scaleIntroActive = false;
            medallionGroup.scale.setScalar(1);
          }
          const slerpAlpha = 1 - Math.exp(-16 * dt);
          st.curQuat.slerp(st.tgtQuat, slerpAlpha);
          if (st.curQuat.angleTo(st.tgtQuat) > 0.001 || st.dragging) {
            needsMore = true;
          } else {
            st.curQuat.copy(st.tgtQuat);
          }
        }

        medallionGroup.quaternion.copy(st.curQuat);
        renderer.render(scene, camera);

        const done = () => {
          if (disposed) return;
          renderBusy = false;
          if (renderDirty || needsMore) {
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

    st.triggerLaunch = () => {
      st.glideFrom.copy(st.curQuat);
      st.glideTo.copy(REST_QUAT);
      st.tgtQuat.copy(REST_QUAT);
      st.glideActive = true;
      st.glideStart = performance.now() + 90;
      st.glideDuration = 1.45;
      st.scaleIntroActive = true;
      st.scaleFrom = Math.max(medallionGroup.scale.x, 0.42);
      st.scaleTo = 1;
      requestRender();
    };

    st.triggerExit = () => {
      st.dragging = false;
      st.glideFrom.copy(st.curQuat);
      st.glideTo.copy(LAUNCH_START_QUAT);
      st.tgtQuat.copy(LAUNCH_START_QUAT);
      st.glideActive = true;
      st.glideStart = performance.now();
      st.glideDuration = 0.62;
      st.scaleIntroActive = true;
      st.scaleFrom = medallionGroup.scale.x;
      st.scaleTo = 0.36;
      requestRender();
    };

    st.startGlideHome = (dur = 1.35) => {
      st.glideActive = true;
      st.glideStart = performance.now();
      st.glideDuration = dur;
      st.glideFrom.copy(st.curQuat);
      st.glideTo.copy(REST_QUAT);
      st.tgtQuat.copy(REST_QUAT);
      st.scaleIntroActive = false;
      st.scaleTo = 1;
      requestRender();
    };

    st.rotateBy = (dYaw: number, dPitch: number, dRoll = 0) => {
      if (Math.abs(dYaw) > 0.0001) {
        _qYaw.setFromAxisAngle(WORLD_Y, dYaw);
        st.tgtQuat.premultiply(_qYaw);
      }
      if (Math.abs(dPitch) > 0.0001) {
        _qPitch.setFromAxisAngle(WORLD_X, dPitch);
        st.tgtQuat.premultiply(_qPitch);
      }
      if (Math.abs(dRoll) > 0.0001) {
        _qRoll.setFromAxisAngle(WORLD_Z, dRoll);
        st.tgtQuat.premultiply(_qRoll);
      }
      st.tgtQuat.normalize();
      requestRender();
    };

    // Load local NoteBase icon onto front & back plates
    const logoImg = new Image();
    logoImg.onload = () => {
      if (disposed) return;
      paintFrontPlate(frontCanvas, logoImg);
      paintBackPlate(backCanvas, logoImg);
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
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      st.requestRender = () => {};
      st.triggerLaunch = () => {};
      st.triggerExit = () => {};
      st.startGlideHome = () => {};
      st.rotateBy = () => {};
    };
  }, [webglFallback]);

  useEffect(() => {
    launchReadyRef.current = launchReady;
    if (launchReady === prevLaunchReadyRef.current) return;
    prevLaunchReadyRef.current = launchReady;
    if (launchReady) {
      stateRef.current.triggerLaunch();
    } else {
      stateRef.current.triggerExit();
    }
  }, [launchReady]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic or unsupported pointers
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const st = stateRef.current;
    st.glideActive = false;
    st.tgtQuat.copy(st.curQuat);
    st.dragging = true;
    setIsDragging(true);

    if (pointersRef.current.size === 1) {
      prevSingleRef.current = {
        x: e.clientX,
        y: e.clientY,
        shift: e.shiftKey || e.button === 2,
      };
      prevTwoAngleRef.current = null;
      prevTwoMidRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      prevTwoAngleRef.current = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      prevTwoMidRef.current = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      prevSingleRef.current = null;
    }
    st.requestRender();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    e.stopPropagation();
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const st = stateRef.current;

    if (pointersRef.current.size >= 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      let dRoll = 0;
      let dYaw = 0;
      let dPitch = 0;

      if (prevTwoAngleRef.current !== null) {
        let delta = angle - prevTwoAngleRef.current;
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        dRoll = -delta;
      }
      if (prevTwoMidRef.current !== null) {
        dYaw = (mid.x - prevTwoMidRef.current.x) * 0.017;
        dPitch = (mid.y - prevTwoMidRef.current.y) * 0.017;
      }
      st.rotateBy(dYaw, dPitch, dRoll);
      prevTwoAngleRef.current = angle;
      prevTwoMidRef.current = mid;
      return;
    }

    if (!prevSingleRef.current) return;
    const dx = e.clientX - prevSingleRef.current.x;
    const dy = e.clientY - prevSingleRef.current.y;
    const forceZ = e.shiftKey || prevSingleRef.current.shift;

    if (forceZ) {
      st.rotateBy(0, 0, -dx * 0.018);
    } else {
      st.rotateBy(dx * 0.018, dy * 0.018, 0);
    }

    prevSingleRef.current = {
      x: e.clientX,
      y: e.clientY,
      shift: prevSingleRef.current.shift,
    };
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
      prevTwoMidRef.current = null;
      st.startGlideHome(1.35);
    } else if (pointersRef.current.size === 1) {
      const [remaining] = Array.from(pointersRef.current.values());
      prevSingleRef.current = { x: remaining.x, y: remaining.y, shift: false };
      prevTwoAngleRef.current = null;
      prevTwoMidRef.current = null;
    }
  };

  if (webglFallback) {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        aria-label="NoteBase Emblem"
      >
        <BrandLogo size="xl" />
      </div>
    );
  }

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative select-none touch-none ${className} ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <div ref={mountRef} className="h-full w-full pointer-events-none" />
    </div>
  );
}
