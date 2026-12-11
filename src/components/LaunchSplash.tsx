import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { NOTEBASE_CONFIG } from '../config/notebaseConfig';
import {
  buildNoteBaseLineSculpture,
  createSoftShadowTexture,
  detectSoftwareGl,
} from '../utils/noteBaseLogo3D';
import { BrandLogo } from './BrandLogo';

interface LaunchSplashProps {
  onComplete: () => void;
}

// Timeline (seconds, driven by clamped frame delta so initial load never skips the spin)
const INTRO_DUR = 0.22; // Crisp pop-in facing viewer
const SPIN_DUR = 1.55; // Unmistakable smooth 720° (2 full turns) 3D rotation
const SETTLE_DUR = 0.28; // Clean front-facing hold before lifting the curtain
const TOTAL_ANIM_DUR = INTRO_DUR + SPIN_DUR + SETTLE_DUR;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function LaunchSplash({ onComplete }: LaunchSplashProps) {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [webglFallback, setWebglFallback] = useState(false);

  const finishSplash = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
  };

  // Lock page scroll during the 3D logo launch reveal & keep a safety fallback timeout
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      finishSplash();
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Safety cap only (e.g. if tab opens in background); normally finished by 3D rotation loop
    const safetyTimer = window.setTimeout(finishSplash, 4500);
    return () => {
      window.clearTimeout(safetyTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Real-time 3D sculpted NoteBase logo: pops in, rotates smoothly 2 full 360° turns, then launches
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount || webglFallback) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const isSoftwareGl = detectSoftwareGl();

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
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);

    const domEl = renderer.domElement;
    domEl.style.width = '100%';
    domEl.style.height = '100%';
    domEl.style.display = 'block';
    mount.appendChild(domEl);

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setWebglFallback(true);
    };
    domEl.addEventListener('webglcontextlost', handleContextLost, false);

    // 1. Scene & Studio RoomEnvironment Reflections
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // 2. Balanced 3-Point Warm/Cool Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffdf7, 2.25);
    keyLight.position.set(4.5, 6.2, 8.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x818cf8, 1.95);
    rimLight.position.set(-5.8, 2.8, -5.8);
    scene.add(rimLight);

    const bounceLight = new THREE.DirectionalLight(0xe2e8f0, 0.95);
    bounceLight.position.set(2.0, -5.2, 4.4);
    scene.add(bounceLight);

    // 3. Sculpted 3D NoteBase Logo + Grounding Radial Contact Shadow
    const sculpture = buildNoteBaseLineSculpture();
    const logoPivot = new THREE.Group();
    logoPivot.add(sculpture.root);
    logoPivot.position.y = 0.08;
    scene.add(logoPivot);

    const shadowTex = createSoftShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.35, 0.6);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.0,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -1.38, -0.05);
    scene.add(shadowMesh);

    // 4. Camera Framing
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    camera.position.set(0, 0.04, 5.15);
    camera.lookAt(0, -0.04, 0);

    const updateSize = () => {
      const w = Math.max(mount.clientWidth, 1);
      const h = Math.max(mount.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    updateSize();

    const ro = new ResizeObserver(updateSize);
    ro.observe(mount);

    // 5. Clamped-Delta 3D Rotation Timeline (never skips frames on heavy initial page mount)
    let disposed = false;
    let frameId = 0;
    let animTime = 0;
    let lastNow = 0;
    let warmupFrames = 2;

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
          frameId = window.setTimeout(cb, 60);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const restPitch = THREE.MathUtils.degToRad(5);
    const restYaw = THREE.MathUtils.degToRad(-6);

    const renderPose = (t: number) => {
      // Phase 1: Crisp front-facing pop-in (0 -> INTRO_DUR)
      const introT = Math.min(Math.max(t / INTRO_DUR, 0), 1);
      const easedIntro = easeOutCubic(introT);

      // Phase 2: Smooth full 720° (2x 360°) 3D spin (INTRO_DUR -> INTRO_DUR + SPIN_DUR)
      const spinRaw = Math.min(Math.max((t - INTRO_DUR) / SPIN_DUR, 0), 1);
      const easedSpin = easeInOutCubic(spinRaw);
      const spinArc = Math.sin(Math.PI * spinRaw);

      // Phase 3: Subtle settle pulse right before launch
      const settleRaw = Math.min(Math.max((t - INTRO_DUR - SPIN_DUR) / SETTLE_DUR, 0), 1);
      const settlePulse = Math.sin(settleRaw * Math.PI) * 0.04;

      const yaw = restYaw + easedSpin * Math.PI * 4; // 2 full 360° rotations
      const pitch = restPitch + spinArc * THREE.MathUtils.degToRad(14);
      const roll = Math.sin(spinRaw * Math.PI * 2) * THREE.MathUtils.degToRad(7);
      const scale = THREE.MathUtils.lerp(0.7, 1.0, easedIntro) + spinArc * 0.06 + settlePulse;

      logoPivot.rotation.set(pitch, yaw, roll, 'YXZ');
      logoPivot.scale.setScalar(scale);
      logoPivot.position.y = 0.08 + spinArc * 0.14 + settlePulse * 0.5;

      // Sweep key light across the rotating 3D strokes for crisp specular glints
      keyLight.position.x = 4.5 + Math.sin(spinRaw * Math.PI * 2) * 3.0;

      // Grounding contact shadow breathes with rotation lift
      shadowMat.opacity = 0.72 * easedIntro * (1 - spinArc * 0.22);
      shadowMesh.scale.setScalar(
        THREE.MathUtils.lerp(0.72, 1.0, easedIntro) * (1 - spinArc * 0.15),
      );

      renderer.render(scene, camera);
    };

    const tick = (now: number) => {
      if (disposed) return;

      if (warmupFrames > 0) {
        warmupFrames -= 1;
        lastNow = now;
        renderPose(0);
      } else {
        const dt = Math.min(Math.max((now - lastNow) / 1000, 0.008), isSoftwareGl ? 0.09 : 0.04);
        lastNow = now;
        animTime += dt;
        renderPose(animTime);
      }

      if (animTime >= TOTAL_ANIM_DUR && !completedRef.current) {
        finishSplash();
      }

      if (animTime < TOTAL_ANIM_DUR + 0.5) {
        if (isSoftwareGl) {
          afterDraw(() => {
            if (!disposed) tick(performance.now());
          });
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }
    };

    renderPose(0);
    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      domEl.removeEventListener('webglcontextlost', handleContextLost);
      sculpture.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      envRT.dispose();
      renderer.dispose();
      if (domEl.parentNode === mount) {
        mount.removeChild(domEl);
      }
    };
  }, [webglFallback]);

  return (
    <motion.div
      key="launch-splash"
      initial={{ y: '0%' }}
      exit={{
        y: '-100%',
        transition: { duration: 0.68, ease: [0.76, 0, 0.24, 1] },
      }}
      aria-hidden="true"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#FBFAFE] select-none"
    >
      {/* Subtle architectural micro-dot surface + ambient studio aura */}
      <div className="pointer-events-none absolute inset-0 surface-grid opacity-80 [mask-image:radial-gradient(ellipse_60%_55%_at_50%_50%,#000_35%,transparent_100%)]" />
      <motion.div
        initial={{ opacity: 0, scale: 0.72 }}
        animate={{ opacity: 0.85, scale: 1.06 }}
        exit={{ opacity: 0, scale: 1.2 }}
        transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute h-[400px] w-[400px] rounded-full bg-gradient-to-tr from-[#E9E4FF] via-[#F3F0FF] to-[#E0E7FF] blur-3xl"
      />

      {/* Center 3D Rotating Logo & Brand Launch Lockup */}
      <motion.div
        exit={{
          y: -36,
          opacity: 0,
          scale: 0.94,
          transition: { duration: 0.32, ease: [0.4, 0, 0.2, 1] },
        }}
        className="relative z-10 flex flex-col items-center text-center px-6"
      >
        {/* Dedicated Isolated 3D WebGL Stage */}
        <div className="relative flex h-[220px] w-[220px] sm:h-[260px] sm:w-[260px] items-center justify-center">
          {!webglFallback ? (
            <div ref={canvasMountRef} className="h-full w-full" />
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.7, rotateY: 0 }}
              animate={{ opacity: 1, scale: 1, rotateY: 720 }}
              transition={{ duration: 1.65, ease: [0.65, 0, 0.35, 1] }}
              onAnimationComplete={finishSplash}
              style={{ transformPerspective: 900 }}
              className="rounded-[28px] bg-[#0F172A] p-2.5 shadow-[0_24px_48px_-14px_rgba(15,23,42,0.45)] ring-1 ring-white/15"
            >
              <BrandLogo size="xl" className="ring-0 shadow-none" />
            </motion.div>
          )}
        </div>

        {/* Masked Wordmark Slide-Up */}
        <div className="mt-2 overflow-hidden">
          <motion.h2
            initial={{ y: '115%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{ duration: 0.56, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#0F172A]"
          >
            {NOTEBASE_CONFIG.appName}
          </motion.h2>
        </div>

        {/* Masked College Subtitle Reveal */}
        <div className="mt-2 overflow-hidden">
          <motion.p
            initial={{ y: '115%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{ duration: 0.52, delay: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-[#4F46E5]"
          >
            Government Engineering College Barmer
          </motion.p>
        </div>
      </motion.div>
    </motion.div>
  );
}
