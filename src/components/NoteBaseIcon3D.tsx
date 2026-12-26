import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { clamp01, useScrollScrubRef } from '../hooks/usePartScrollProgress';
import { getActiveTheme, getThemeOption } from '../hooks/useTheme';
import {
  buildNoteBaseLineSculpture,
  createSoftShadowTexture,
  detectSoftwareGl,
} from '../utils/noteBaseLogo3D';
import { BrandLogo } from './BrandLogo';

interface NoteBaseIcon3DProps {
  launchReady?: boolean;
  scrollScrub?: boolean;
  className?: string;
}

const REST_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(THREE.MathUtils.degToRad(7), THREE.MathUtils.degToRad(-18), THREE.MathUtils.degToRad(2), 'YXZ'),
);
const LAUNCH_START_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(THREE.MathUtils.degToRad(16), THREE.MathUtils.degToRad(-58), THREE.MathUtils.degToRad(-6), 'YXZ'),
);

const WORLD_X = new THREE.Vector3(1, 0, 0);
const WORLD_Y = new THREE.Vector3(0, 1, 0);
const WORLD_Z = new THREE.Vector3(0, 0, 1);

// Pre-allocated scratch math helpers (zero per-frame GC)
const _qYaw = new THREE.Quaternion();
const _qPitch = new THREE.Quaternion();
const _qRoll = new THREE.Quaternion();
const _qIdle = new THREE.Quaternion();
const _idleEuler = new THREE.Euler(0, 0, 0, 'YXZ');

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}


export function NoteBaseIcon3D({
  launchReady = true,
  scrollScrub = false,
  className = 'h-[235px] w-[235px] sm:h-[270px] sm:w-[270px] lg:h-[310px] lg:w-[310px]',
}: NoteBaseIcon3DProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const visualWrapRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);

  const launchReadyRef = useRef(launchReady);
  const prevLaunchReadyRef = useRef(launchReady);

  const stateRef = useRef({
    curQuat: LAUNCH_START_QUAT.clone(),
    tgtQuat: REST_QUAT.clone(),
    glideActive: launchReady && !scrollScrub,
    glideStart: performance.now() + 120,
    glideDuration: 1.45,
    glideFrom: LAUNCH_START_QUAT.clone(),
    glideTo: REST_QUAT.clone(),
    assembleProgress: 0,
    assembleTarget: (launchReady ? 1 : 0) as 0 | 1,
    scrollRawP: 0,
    introProgress: 0,
    introActive: false,
    introStart: 0,
    introInitialized: false,
    dragging: false,
    requestRender: () => {},
    triggerLaunch: () => {},
    triggerScatter: () => {},
    applyScrollScrub: (_p: number) => {},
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
    renderer.toneMappingExposure = 1.12;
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

    // 2. Sculpted Warm/Cool Studio 4-Point Lighting Rig (zero heavy PMREM cubemap pass)
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffdf7, 2.2);
    keyLight.position.set(4.8, 6.8, 8.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.9);
    rimLight.position.set(-6.0, 2.6, -6.4);
    scene.add(rimLight);

    const bounceLight = new THREE.DirectionalLight(0xe2e8f0, 1.15);
    bounceLight.position.set(2.2, -5.5, 4.2);
    scene.add(bounceLight);

    // 4. Sculpted 3D NoteBase Line Logo (18 individual flying pieces) + Grounding Contact Shadow
    const sculpture = buildNoteBaseLineSculpture();
    const applyIconTheme = () => {
      const opt = getThemeOption(getActiveTheme());
      sculpture.setThemeStyle(opt.faceHex, opt.coilHex);
      rimLight.color.setHex(opt.accentHex);
    };
    applyIconTheme();
    const handleIconThemeChange = () => {
      applyIconTheme();
      st.requestRender();
    };
    window.addEventListener('notebase-theme-change', handleIconThemeChange);
    const logoPivot = new THREE.Group();
    logoPivot.add(sculpture.root);
    logoPivot.position.y = 0.08;
    scene.add(logoPivot);

    const shadowTex = createSoftShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.35, 0.62);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -1.36, -0.05);
    scene.add(shadowMesh);

    // 5. Camera with generous bleed-compensated framing so flying pieces never clip
    const BASE_CAMERA_Z = 5.75;
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
    camera.position.set(0, 0.02, BASE_CAMERA_Z);
    camera.lookAt(0, -0.04, 0);
    renderer.compile(scene, camera);

    const st = stateRef.current;
    st.curQuat.copy(LAUNCH_START_QUAT);
    st.tgtQuat.copy(REST_QUAT);
    st.glideFrom.copy(LAUNCH_START_QUAT);
    st.glideTo.copy(REST_QUAT);
    st.glideActive = launchReadyRef.current && !scrollScrub;
    st.glideStart = performance.now() + 90;
    st.glideDuration = 1.45;
    st.assembleProgress = 0;
    st.assembleTarget = launchReadyRef.current ? 1 : 0;
    st.scrollRawP = 0;
    st.introProgress = 0;
    st.introActive = false;
    st.introInitialized = false;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const applyPartAssembly = (p: number) => {
      const clampedP = prefersReducedMotion ? 1 : clamp01(p);
      const easedGlobal = easeOutCubic(clampedP);
      const staggerSpan = 0.24;

      for (let i = 0; i < sculpture.pieces.length; i += 1) {
        const piece = sculpture.pieces[i];
        const rawT = clamp01((clampedP - piece.stagger) / Math.max(0.001, 1 - staggerSpan));

        if (rawT <= 0.002) {
          piece.group.visible = false;
          continue;
        }

        piece.group.visible = true;

        if (rawT >= 0.999) {
          piece.group.position.set(piece.restX, piece.restY, piece.restZ);
          piece.group.rotation.set(0, 0, 0);
          piece.group.scale.setScalar(1);
          continue;
        }

        const eased = easeOutQuart(rawT);
        const arc = Math.sin(Math.PI * eased);

        piece.group.position.set(
          THREE.MathUtils.lerp(piece.startX, piece.restX, eased) + piece.arcX * arc,
          THREE.MathUtils.lerp(piece.startY, piece.restY, eased) + piece.arcY * arc,
          THREE.MathUtils.lerp(piece.startZ, piece.restZ, eased) + piece.arcZ * arc,
        );
        piece.group.rotation.set(
          THREE.MathUtils.lerp(piece.rotX, 0, eased),
          THREE.MathUtils.lerp(piece.rotY, 0, eased),
          THREE.MathUtils.lerp(piece.rotZ, 0, eased),
        );
        piece.group.scale.setScalar(THREE.MathUtils.lerp(0.28, 1, eased));
      }

      logoPivot.scale.setScalar(1);
      shadowMat.opacity = 0.72 * Math.pow(easedGlobal, 1.4);

      if (scrollScrub && visualWrapRef.current) {
        // Keep all flying pieces bright across the first 66% of scatter, then smoothly dissolve
        visualWrapRef.current.style.opacity = clamp01(clampedP / 0.34).toFixed(3);
      }

      if (scrollScrub && !st.dragging && !st.glideActive) {
        st.curQuat.copy(LAUNCH_START_QUAT).slerp(REST_QUAT, easedGlobal);
        st.tgtQuat.copy(st.curQuat);
      }
    };
    applyPartAssembly(st.assembleProgress);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let isNearViewport = true;
    let lastRenderedHidden = false;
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

        let needsMore =
          !isSoftwareGl &&
          !prefersReducedMotion &&
          isNearViewport &&
          (scrollScrub ? st.assembleProgress >= 0.98 : st.assembleTarget === 1);

        // On direct Features page launch (already in view at p≈1), fly all 18 pieces in smoothly from all 4 sides
        if (scrollScrub && st.introActive) {
          const elapsed = (now - st.introStart) / 1000;
          if (elapsed < 0) {
            st.introProgress = 0;
            needsMore = true;
          } else {
            const rawIntro = Math.min(elapsed / 1.55, 1);
            st.introProgress = rawIntro;
            if (rawIntro >= 1) {
              st.introActive = false;
              st.introProgress = 1;
            } else {
              needsMore = true;
            }
          }
          st.assembleProgress = st.scrollRawP * st.introProgress;
          applyPartAssembly(st.assembleProgress);
        }

        // Smooth bidirectional part assembly/scatter when NOT in continuous scrollScrub mode
        if (!scrollScrub) {
          if (st.assembleTarget === 1 && st.assembleProgress < 1) {
            st.assembleProgress = Math.min(1, st.assembleProgress + dt / 1.35);
            applyPartAssembly(st.assembleProgress);
            needsMore = true;
          } else if (st.assembleTarget === 0 && st.assembleProgress > 0) {
            st.assembleProgress = Math.max(0, st.assembleProgress - dt / 0.62);
            applyPartAssembly(st.assembleProgress);
            needsMore = true;
          }
        }

        if (st.glideActive) {
          const elapsed = (now - st.glideStart) / 1000;
          if (elapsed < 0) {
            needsMore = true;
          } else {
            const progress = Math.min(elapsed / st.glideDuration, 1);
            const eased = easeOutCubic(progress);
            st.curQuat.copy(st.glideFrom).slerp(st.glideTo, eased);
            if (progress >= 1) {
              st.curQuat.copy(st.glideTo);
              st.tgtQuat.copy(st.glideTo);
              st.glideActive = false;
            } else {
              needsMore = true;
            }
          }
        } else {
          const slerpAlpha = 1 - Math.exp(-16 * dt);
          st.curQuat.slerp(st.tgtQuat, slerpAlpha);
          if (st.curQuat.angleTo(st.tgtQuat) > 0.001 || st.dragging) {
            needsMore = true;
          } else {
            st.curQuat.copy(st.tgtQuat);
          }
        }

        // Subtle alive floating & slow showcase sway when resting on GPU
        if (!isSoftwareGl && !prefersReducedMotion && !st.dragging && !st.glideActive && st.assembleProgress >= 0.99) {
          const t = now * 0.001;
          const bob = Math.sin(t * 1.55) * 0.055;
          logoPivot.position.y = 0.08 + bob;
          shadowMesh.scale.setScalar(1 - bob * 0.65);

          _idleEuler.set(
            Math.sin(t * 0.95) * 0.06,
            Math.sin(t * 0.75) * 0.16,
            Math.cos(t * 0.85) * 0.03,
            'YXZ',
          );
          _qIdle.setFromEuler(_idleEuler);
          logoPivot.quaternion.copy(st.curQuat).multiply(_qIdle);
        } else {
          logoPivot.position.y = 0.08;
          shadowMesh.scale.setScalar(1);
          logoPivot.quaternion.copy(st.curQuat);
        }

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
      st.assembleTarget = 1;
      st.glideFrom.copy(st.curQuat);
      st.glideTo.copy(REST_QUAT);
      st.tgtQuat.copy(REST_QUAT);
      st.glideActive = true;
      st.glideStart = performance.now() + 70;
      st.glideDuration = 1.4;
      requestRender();
    };

    st.triggerScatter = () => {
      st.dragging = false;
      st.assembleTarget = 0;
      st.glideFrom.copy(st.curQuat);
      st.glideTo.copy(LAUNCH_START_QUAT);
      st.tgtQuat.copy(LAUNCH_START_QUAT);
      st.glideActive = true;
      st.glideStart = performance.now();
      st.glideDuration = 0.62;
      requestRender();
    };

    let lastScrubP = -1;
    st.applyScrollScrub = (p: number) => {
      st.scrollRawP = p;
      if (!st.introInitialized) {
        st.introInitialized = true;
        if (!prefersReducedMotion && p > 0.25) {
          // Opened directly on Features page: launch all 18 pieces in from all 4 sides
          st.introActive = true;
          st.introProgress = 0;
          st.introStart = performance.now() + 60;
        } else {
          // Approaching via scroll: scroll position directly drives piece assembly
          st.introActive = false;
          st.introProgress = 1;
        }
      }
      st.assembleProgress = st.introActive ? p * st.introProgress : p;
      const hidden = st.assembleProgress <= 0.002 && !st.introActive;
      if (hidden && lastRenderedHidden) return;
      if (!st.introActive && Math.abs(st.assembleProgress - lastScrubP) < 0.0008) return;
      lastScrubP = st.assembleProgress;
      lastRenderedHidden = hidden;
      applyPartAssembly(st.assembleProgress);
      requestRender();
    };

    if (scrollScrub) {
      st.glideActive = false;
      applyPartAssembly(0);
    }

    st.startGlideHome = (dur = 1.35) => {
      st.glideActive = true;
      st.glideStart = performance.now();
      st.glideDuration = dur;
      st.glideFrom.copy(st.curQuat);
      st.glideTo.copy(REST_QUAT);
      st.tgtQuat.copy(REST_QUAT);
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

    const updateSize = () => {
      const w = Math.max(mount.clientWidth, 1);
      const h = Math.max(mount.clientHeight, 1);
      const stageH = Math.max(outerRef.current?.clientHeight || h, 1);
      const bleedScale = Math.max(h / stageH, 1);
      camera.aspect = w / h;
      camera.position.set(0, 0.02, BASE_CAMERA_Z * bleedScale);
      camera.lookAt(0, -0.04, 0);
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

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        isNearViewport = visible;
        if (visible) {
          requestRender();
        }
      },
      { rootMargin: '220px 0px' },
    );
    if (outerRef.current) {
      io.observe(outerRef.current);
    }

    return () => {
      disposed = true;
      window.removeEventListener('notebase-theme-change', handleIconThemeChange);
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      io.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      sculpture.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      st.requestRender = () => {};
      st.triggerLaunch = () => {};
      st.triggerScatter = () => {};
      st.applyScrollScrub = () => {};
      st.startGlideHome = () => {};
      st.rotateBy = () => {};
    };
  }, [scrollScrub, webglFallback]);

  useScrollScrubRef(
    outerRef,
    { isStage: true, enabled: scrollScrub && launchReady },
    (p) => {
      if (scrollScrub) {
        stateRef.current.applyScrollScrub(p);
      }
    },
  );

  useEffect(() => {
    launchReadyRef.current = launchReady;
    if (scrollScrub) return;
    if (launchReady === prevLaunchReadyRef.current) return;
    prevLaunchReadyRef.current = launchReady;
    if (launchReady) {
      stateRef.current.triggerLaunch();
    } else {
      stateRef.current.triggerScatter();
    }
  }, [launchReady, scrollScrub]);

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
        ref={outerRef}
        className={`relative flex items-center justify-center ${className}`}
        aria-label="NoteBase Icon"
      >
        <BrandLogo size="xl" />
      </div>
    );
  }

  return (
    <div ref={outerRef} className={`relative overflow-visible ${className}`}>
      <div
        ref={visualWrapRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="Interactive 3D NoteBase Icon"
        className={`relative h-full w-full select-none touch-pan-y overflow-visible ${
          scrollScrub ? 'opacity-0' : ''
        } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        {/* Transparent canvas bleed so all 18 pieces fly freely from all 4 sides without clipping */}
        <div
          ref={mountRef}
          className="pointer-events-none absolute -inset-16 sm:-inset-20"
        />
      </div>
    </div>
  );
}
