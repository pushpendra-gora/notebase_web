import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { motion } from 'motion/react';
import displayFontJson from '../assets/displayExtraBoldFont.json';
import { clamp01, useNearViewport, useScrollScrubRef } from '../hooks/usePartScrollProgress';
import { getActiveTheme, getThemeOption } from '../hooks/useTheme';
import { detectSoftwareGl } from '../utils/noteBaseLogo3D';

interface Text3DProps {
  text: string;
  /** Optional explicit line breaks for multi-line 3D headlines */
  lines?: string[];
  /** Visual alignment of text inside its hero block */
  align?: 'left' | 'center';
  /** Height / sizing wrapper classes for the 3D stage */
  stageClassName?: string;
  /** Keep legacy className prop optional for compatibility */
  className?: string;
  /** Trigger the 3D arrival sweep when launch curtain clears */
  launchReady?: boolean;
  /** Assemble each 3D letter flying in from all sides on launch */
  scatterLetters?: boolean;
  /** Drive 3D scatter & assembly continuously from scroll position so letters hold mid-air when scrolling pauses */
  scrollScrub?: boolean;
  /** Play a smooth all-sides launch flight if mounted already inside the viewport while scrollScrub is enabled */
  playIntroOnMount?: boolean;
  /** Semantic heading level for screen readers & SEO */
  headingLevel?: 'h1' | 'h2';
  /** Mount immediately without waiting for viewport scroll intersection */
  eager?: boolean;
  /** Invoked once first 3D frame renders (or fallback activates) */
  onReady?: () => void;
}

// Parse bundled geometric ExtraBold font once at module scope (zero network requests)
const FONT_DATA = displayFontJson as unknown as FontData & {
  resolution?: number;
  glyphs?: Record<string, { ha?: number }>;
};
const BUNDLED_FONT = new Font(FONT_DATA);
const FONT_RESOLUTION = FONT_DATA.resolution ?? 1000;
const FONT_GLYPHS = FONT_DATA.glyphs ?? {};

// Optical tracking & pair kerning (in em units) for crisp, balanced 3D wordmark rhythm
const BASE_TRACKING = 0.022;
const KERN_PAIRS: Record<string, number> = {
  No: -0.028,
  ot: 0.014,
  te: 0.008,
  eB: -0.036,
  Ba: -0.014,
  as: 0.006,
  se: 0.006,
  Ge: -0.018,
  et: 0.006,
  th: 0.006,
  he: 0.004,
  Ap: -0.022,
  pp: 0.008,
};


// Reusable scratch vectors (zero per-frame allocations)
const _sizeVec = new THREE.Vector3();
const _centerVec = new THREE.Vector3();

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

function easeOutBackSubtle(t: number): number {
  const c1 = 0.95;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

interface ScatterDirection {
  dx: number;
  dy: number;
  dz: number;
  arcX: number;
  arcY: number;
  arcZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
}

// 8 distinct 3D arrival directions covering left, top-left, bottom-left, top, bottom-front, top-right, bottom-right, and far-right
const SCATTER_DIRECTIONS: readonly ScatterDirection[] = [
  { dx: -2.15, dy: 0.25, dz: 1.65, arcX: 0.0, arcY: 0.36, arcZ: 0.42, rotX: 0.38, rotY: -1.5, rotZ: -0.35 },
  { dx: -0.95, dy: 1.85, dz: -1.45, arcX: -0.35, arcY: 0.22, arcZ: 0.32, rotX: -1.35, rotY: 0.68, rotZ: 0.52 },
  { dx: -0.45, dy: -1.85, dz: 1.45, arcX: 0.28, arcY: -0.16, arcZ: 0.35, rotX: 1.32, rotY: -0.58, rotZ: -0.48 },
  { dx: 0.15, dy: 1.95, dz: -1.85, arcX: 0.32, arcY: 0.16, arcZ: 0.45, rotX: -1.45, rotY: -0.88, rotZ: 0.42 },
  { dx: 0.45, dy: -1.75, dz: 2.35, arcX: -0.3, arcY: -0.18, arcZ: 0.4, rotX: 1.08, rotY: 1.38, rotZ: 0.36 },
  { dx: 1.35, dy: 1.8, dz: 1.2, arcX: 0.35, arcY: 0.25, arcZ: -0.32, rotX: -1.22, rotY: 1.18, rotZ: -0.5 },
  { dx: 1.65, dy: -1.75, dz: -1.6, arcX: -0.28, arcY: -0.2, arcZ: 0.35, rotX: 1.25, rotY: -1.25, rotZ: 0.55 },
  { dx: 2.35, dy: 0.45, dz: 1.55, arcX: 0.0, arcY: -0.36, arcZ: 0.38, rotX: -0.42, rotY: 1.55, rotZ: -0.42 },
];

interface LetterAnimEntry {
  mesh: THREE.Mesh;
  restX: number;
  restY: number;
  restZ: number;
  startX: number;
  startY: number;
  startZ: number;
  arcX: number;
  arcY: number;
  arcZ: number;
  startRotX: number;
  startRotY: number;
  startRotZ: number;
  delay: number;
  duration: number;
  progress: number;
}

export function Text3D({
  text,
  lines,
  align = 'left',
  stageClassName = 'h-[110px] sm:h-[132px] lg:h-[148px]',
  launchReady = true,
  scatterLetters = false,
  scrollScrub = false,
  playIntroOnMount = false,
  headingLevel = 'h1',
  eager = false,
  onReady,
}: Text3DProps) {
  const HeadingTag = headingLevel;
  const outerRef = useRef<HTMLDivElement>(null);
  const fadeWrapRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const nearViewport = useNearViewport(outerRef, '500px 0px');
  const stageActive = eager || nearViewport;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const launchReadyRef = useRef(launchReady);
  const prevLaunchReadyRef = useRef(launchReady);

  // Mutable 3D interaction & animation state stored in ref so React never tears down WebGL
  const stateRef = useRef({
    // Current displayed Euler angles (radians)
    curX: 0.48,
    curY: -0.78,
    curZ: -0.06,
    // Target Euler angles while dragging
    tgtX: 0.48,
    tgtY: -0.78,
    tgtZ: -0.06,
    // Active timed glide animation (initial landing, exit scatter & slow release return)
    glideActive: false,
    glideStartTime: 0,
    glideDuration: 1.45,
    glideFromX: 0.48,
    glideFromY: -0.78,
    glideFromZ: -0.06,
    glideToX: 0,
    glideToY: 0,
    glideToZ: 0,
    dragging: false,
    scrollProgress: 0,
    introProgress: 1,
    introActive: false,
    introStart: 0,
    introInitialized: false,
    requestRender: () => {},
    triggerArrival: () => {},
    triggerScatter: () => {},
    applyScrollScrub: (_p: number) => {},
  });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const prevSingleRef = useRef<{ x: number; y: number; shift: boolean } | null>(null);
  const prevTwoAngleRef = useRef<number | null>(null);
  const prevTwoMidRef = useRef<{ x: number; y: number } | null>(null);
  const lastTapRef = useRef<number>(0);

  const startGlideHome = (durationSec = 1.45) => {
    const st = stateRef.current;
    st.glideActive = true;
    st.glideStartTime = performance.now();
    st.glideDuration = durationSec;
    st.glideFromX = st.curX;
    st.glideFromY = st.curY;
    st.glideFromZ = st.curZ;
    st.glideToX = 0;
    st.glideToY = 0;
    st.glideToZ = 0;
    st.tgtX = 0;
    st.tgtY = 0;
    st.tgtZ = 0;
    st.requestRender();
  };

  // Stable key for line dependency
  const linesKey = lines ? lines.join('\n') : text;

  useEffect(() => {
    if (webglFallback) {
      onReadyRef.current?.();
      return;
    }
    const mount = mountRef.current;
    if (!mount || !stageActive) return;
    let notifiedReady = false;
    const notifyReadyOnce = () => {
      if (notifiedReady) return;
      notifiedReady = true;
      onReadyRef.current?.();
    };

    const isSoftwareGl = detectSoftwareGl();
    const resolvedLines = linesKey.split('\n').filter((l) => l.length > 0);

    // 1. Scene & Renderer (transparent canvas seamlessly blended with page background)
    const scene = new THREE.Scene();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      notifyReadyOnce();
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

    // 2. Sculpted 3-Point Studio Lighting Rig (fast startup, no heavy PMREM cubemap pass)
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x94a3b8, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
    keyLight.position.set(5, 8, 9);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0e7ff, 1.35);
    rimLight.position.set(-7, -2, -8);
    scene.add(rimLight);

    const sideFill = new THREE.DirectionalLight(0xf1f5f9, 1.15);
    sideFill.position.set(10, 2, -1);
    scene.add(sideFill);

    // 4. Deep Jet-Black Front/Back + Satin Obsidian 3D Extruded Side Walls
    const faceMaterial = new THREE.MeshStandardMaterial({
      color: 0x05070c,
      roughness: 0.86,
      metalness: 0.05,
      envMapIntensity: 0.12,
    });

    const sideMaterial = new THREE.MeshStandardMaterial({
      color: 0x131b2b,
      roughness: 0.4,
      metalness: 0.3,
      envMapIntensity: 0.36,
    });

    const materials = [faceMaterial, sideMaterial];

    // 5. Build Solid Watertight 3D Extruded Word Group with Optical Kerning & Refined Micro-Bevels
    const wordGroup = new THREE.Group();
    const geometries: TextGeometry[] = [];
    const lineHeight = 1.24;
    const isMultiLine = resolvedLines.length > 1;
    const extrudeDepth = isMultiLine ? 0.2 : 0.24;

    const lineGroups: Array<{ group: THREE.Group; width: number }> = [];
    const letterEntries: LetterAnimEntry[] = [];
    let maxLineWidth = 0;
    let letterCounter = 0;

    resolvedLines.forEach((lineText, lineIdx) => {
      const lineGroup = new THREE.Group();
      let cursorX = 0;

      for (let i = 0; i < lineText.length; i += 1) {
        const ch = lineText[i];
        const prevCh = i > 0 ? lineText[i - 1] : '';

        if (ch === ' ') {
          cursorX += 0.3;
          continue;
        }

        if (i > 0 && prevCh !== ' ') {
          cursorX += BASE_TRACKING + (KERN_PAIRS[prevCh + ch] ?? 0);
        }

        const geo = new TextGeometry(ch, {
          font: BUNDLED_FONT,
          size: 1.0,
          depth: extrudeDepth,
          curveSegments: 4,
          bevelEnabled: true,
          bevelThickness: 0.022,
          bevelSize: 0.008,
          bevelSegments: 1,
        });

        geo.computeBoundingBox();
        const bb = geo.boundingBox;
        if (!bb || bb.isEmpty()) {
          geo.dispose();
          cursorX += 0.35;
          continue;
        }
        // Center each glyph around its own 3D center of mass so per-letter spins never wobble
        const glyphCenterX = (bb.min.x + bb.max.x) / 2;
        const glyphCenterY = (bb.min.y + bb.max.y) / 2;
        const glyphCenterZ = (bb.min.z + bb.max.z) / 2;
        geo.translate(-glyphCenterX, -glyphCenterY, -glyphCenterZ);
        geometries.push(geo);

        const mesh = new THREE.Mesh(geo, materials);
        const restX = cursorX + glyphCenterX;
        const restY = glyphCenterY;
        const restZ = 0;
        mesh.position.set(restX, restY, restZ);
        lineGroup.add(mesh);

        const dir = SCATTER_DIRECTIONS[letterCounter % SCATTER_DIRECTIONS.length];
        letterEntries.push({
          mesh,
          restX,
          restY,
          restZ,
          startX: restX + dir.dx,
          startY: restY + dir.dy,
          startZ: restZ + dir.dz,
          arcX: dir.arcX,
          arcY: dir.arcY,
          arcZ: dir.arcZ,
          startRotX: dir.rotX,
          startRotY: dir.rotY,
          startRotZ: dir.rotZ,
          delay: letterCounter * 0.06,
          duration: 0.96,
          progress: 0,
        });
        letterCounter += 1;

        const glyphAdvance = FONT_GLYPHS[ch]?.ha;
        cursorX += glyphAdvance ? glyphAdvance / FONT_RESOLUTION : bb.max.x - bb.min.x;
      }

      const lineBox = new THREE.Box3().setFromObject(lineGroup);
      const lineWidth = Math.max(lineBox.max.x - lineBox.min.x, 0.1);
      lineGroup.position.set(-lineBox.min.x, -lineIdx * lineHeight, 0);
      maxLineWidth = Math.max(maxLineWidth, lineWidth);
      lineGroups.push({ group: lineGroup, width: lineWidth });
    });

    lineGroups.forEach(({ group, width }) => {
      if (align === 'center') {
        group.position.x += (maxLineWidth - width) / 2;
      }
      wordGroup.add(group);
    });

    // Center the entire group precisely at (0, 0, 0) so 3-axis 360° rotation pivots around true center
    const groupBox = new THREE.Box3().setFromObject(wordGroup);
    groupBox.getCenter(_centerVec);
    groupBox.getSize(_sizeVec);

    const pivotGroup = new THREE.Group();
    wordGroup.position.set(-_centerVec.x, -_centerVec.y, -_centerVec.z);
    pivotGroup.add(wordGroup);
    scene.add(pivotGroup);

    const meshWidth = Math.max(_sizeVec.x, 1);
    const meshHeight = Math.max(_sizeVec.y, 1);

    // 6. Telephoto Architectural Camera (22° FOV) with Zero-Skew Flush-Left View Offset
    const fov = 22;
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);

    const updateSizeAndFraming = () => {
      const canvasWidth = Math.max(mount.clientWidth, 1);
      const canvasHeight = Math.max(mount.clientHeight, 1);
      const stageWidth = Math.max(stageRef.current?.clientWidth || canvasWidth, 1);
      const stageHeight = Math.max(stageRef.current?.clientHeight || canvasHeight, 1);
      const aspect = canvasWidth / canvasHeight;

      renderer.setSize(canvasWidth, canvasHeight, false);

      const vFovRad = THREE.MathUtils.degToRad(fov);
      const tanHalfV = Math.tan(vFovRad / 2);
      const tanHalfH = tanHalfV * aspect;

      // Fit mesh cleanly inside stageWidth x stageHeight; extra canvas bleed handles 360° swing
      const stageHeightFraction = stageHeight / canvasHeight;
      const stageWidthFraction = stageWidth / canvasWidth;
      const fitHeightDist = (meshHeight * 1.1) / (2 * tanHalfV * stageHeightFraction);
      const fitWidthDist = (meshWidth * 1.03) / (2 * tanHalfH * stageWidthFraction);
      const dist = Math.max(fitHeightDist, fitWidthDist);

      camera.position.set(0, 0, dist);
      camera.lookAt(0, 0, 0);
      pivotGroup.position.set(0, 0, 0);

      // Align flush-left via camera view offset so letters face camera straight-on without perspective skew
      if (align === 'left') {
        const visibleWidth = 2 * dist * tanHalfH;
        const pxPerWorld = canvasWidth / visibleWidth;
        const renderedMeshWidthPx = meshWidth * pxPerWorld;
        const leftInsetPx = Math.max(0, (canvasWidth - stageWidth) / 2);
        const targetCenterX = leftInsetPx + renderedMeshWidthPx / 2;
        const shiftPx = canvasWidth / 2 - targetCenterX;
        camera.setViewOffset(canvasWidth, canvasHeight, shiftPx, 0, canvasWidth, canvasHeight);
      } else {
        camera.clearViewOffset();
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }

      st.requestRender();
    };

    // 7. On-Demand Render Loop with Software-WebGL Pacing & Synchronized Launch Arrival Sweep
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const st = stateRef.current;
    const initX = prefersReducedMotion ? 0 : scatterLetters ? 0.14 : 0.48;
    const initY = prefersReducedMotion ? 0 : scatterLetters ? -0.22 : -0.78;
    const initZ = prefersReducedMotion ? 0 : scatterLetters ? -0.025 : -0.06;
    st.curX = initX;
    st.curY = initY;
    st.curZ = initZ;
    st.glideFromX = initX;
    st.glideFromY = initY;
    st.glideFromZ = initZ;
    st.glideToX = launchReadyRef.current || prefersReducedMotion ? 0 : initX;
    st.glideToY = launchReadyRef.current || prefersReducedMotion ? 0 : initY;
    st.glideToZ = launchReadyRef.current || prefersReducedMotion ? 0 : initZ;
    st.tgtX = launchReadyRef.current || prefersReducedMotion ? 0 : initX;
    st.tgtY = launchReadyRef.current || prefersReducedMotion ? 0 : initY;
    st.tgtZ = launchReadyRef.current || prefersReducedMotion ? 0 : initZ;
    st.glideActive = !prefersReducedMotion && launchReadyRef.current;
    st.glideStartTime = performance.now() + 60;
    st.glideDuration = scatterLetters ? 1.52 : 1.35;

    let arrivalScaleActive = !prefersReducedMotion && !scatterLetters;
    let arrivalScaleFrom = 0.76;
    let arrivalScaleTo = 1;
    let scatterActive = !prefersReducedMotion && scatterLetters && launchReadyRef.current;
    let scatterTarget: 0 | 1 = launchReadyRef.current || prefersReducedMotion ? 1 : 0;
    let scatterChangeTime = performance.now() + 50;

    const parkScatteredLetters = () => {
      letterEntries.forEach((entry) => {
        entry.progress = 0;
        entry.mesh.visible = false;
        entry.mesh.position.set(entry.startX, entry.startY, entry.startZ);
        entry.mesh.rotation.set(entry.startRotX, entry.startRotY, entry.startRotZ);
        entry.mesh.scale.setScalar(0.16);
      });
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    if (prefersReducedMotion) {
      pivotGroup.scale.setScalar(1);
    } else if (scatterLetters) {
      pivotGroup.scale.setScalar(1);
      parkScatteredLetters();
    } else {
      pivotGroup.scale.setScalar(0.76);
    }

    st.triggerArrival = () => {
      st.glideFromX = st.curX;
      st.glideFromY = st.curY;
      st.glideFromZ = st.curZ;
      st.glideToX = 0;
      st.glideToY = 0;
      st.glideToZ = 0;
      st.tgtX = 0;
      st.tgtY = 0;
      st.tgtZ = 0;
      st.glideActive = true;
      st.glideStartTime = performance.now() + 60;
      st.glideDuration = scatterLetters ? 1.35 : 1.18;
      if (scatterLetters) {
        arrivalScaleActive = false;
        pivotGroup.scale.setScalar(1);
        scatterTarget = 1;
        scatterActive = true;
        scatterChangeTime = performance.now() + 50;
      } else {
        arrivalScaleActive = true;
        arrivalScaleFrom = pivotGroup.scale.x;
        arrivalScaleTo = 1;
      }
      st.requestRender();
    };

    st.triggerScatter = () => {
      st.dragging = false;
      st.glideFromX = st.curX;
      st.glideFromY = st.curY;
      st.glideFromZ = st.curZ;
      st.glideToX = initX;
      st.glideToY = initY;
      st.glideToZ = initZ;
      st.tgtX = initX;
      st.tgtY = initY;
      st.tgtZ = initZ;
      st.glideActive = true;
      st.glideStartTime = performance.now();
      st.glideDuration = 0.62;
      if (scatterLetters) {
        arrivalScaleActive = false;
        scatterTarget = 0;
        scatterActive = true;
        scatterChangeTime = performance.now();
      } else {
        arrivalScaleActive = true;
        arrivalScaleFrom = pivotGroup.scale.x;
        arrivalScaleTo = 0.72;
      }
      st.requestRender();
    };

    const applyScrubPose = (p: number) => {
      const clampedP = prefersReducedMotion ? 1 : clamp01(p);
      const easedGlobal = easeOutCubic(clampedP);
      if (fadeWrapRef.current) {
        // Stay 100% solid & sharp while letters scatter across the first 66% of scroll, then smoothly fade out
        fadeWrapRef.current.style.opacity = clamp01(clampedP / 0.34).toFixed(3);
      }

      if (scatterLetters) {
        scatterActive = false;
        const count = letterEntries.length;
        const staggerSpan = count > 1 ? 0.34 : 0;
        for (let i = 0; i < count; i += 1) {
          const entry = letterEntries[i];
          const offset = count > 1 ? (i / (count - 1)) * staggerSpan : 0;
          const rawT = clamp01((clampedP - offset) / Math.max(0.001, 1 - staggerSpan));
          entry.progress = rawT;

          if (rawT <= 0.002) {
            entry.mesh.visible = false;
            continue;
          }

          entry.mesh.visible = true;
          const eased = easeOutQuart(rawT);
          const arc = Math.sin(Math.PI * eased);

          entry.mesh.position.set(
            THREE.MathUtils.lerp(entry.startX, entry.restX, eased) + entry.arcX * arc,
            THREE.MathUtils.lerp(entry.startY, entry.restY, eased) + entry.arcY * arc,
            THREE.MathUtils.lerp(entry.startZ, entry.restZ, eased) + entry.arcZ * arc,
          );
          entry.mesh.rotation.set(
            THREE.MathUtils.lerp(entry.startRotX, 0, eased),
            THREE.MathUtils.lerp(entry.startRotY, 0, eased),
            THREE.MathUtils.lerp(entry.startRotZ, 0, eased),
          );
          const scaleVal = THREE.MathUtils.lerp(0.2, 1, eased);
          entry.mesh.scale.setScalar(rawT >= 0.999 ? 1 : scaleVal);
        }
        pivotGroup.scale.setScalar(1);
      } else {
        pivotGroup.scale.setScalar(THREE.MathUtils.lerp(0.68, 1, easedGlobal));
      }

      if (!st.dragging && !st.glideActive) {
        const inv = 1 - easedGlobal;
        st.curX = initX * inv;
        st.curY = initY * inv;
        st.curZ = initZ * inv;
        st.tgtX = st.curX;
        st.tgtY = st.curY;
        st.tgtZ = st.curZ;
      }
    };

    st.introInitialized = false;
    st.introActive = false;
    st.introProgress = playIntroOnMount ? 0 : 1;

    let lastRenderedHidden = false;
    let lastScrubP = -1;
    st.applyScrollScrub = (p: number) => {
      st.scrollProgress = p;
      if (playIntroOnMount && !st.introInitialized) {
        st.introInitialized = true;
        if (p > 0.25) {
          st.introActive = true;
          st.introProgress = 0;
          st.introStart = performance.now() + 90;
        } else {
          st.introActive = false;
          st.introProgress = 1;
        }
      }
      const effectiveP = st.introActive ? p * st.introProgress : p;
      const hidden = effectiveP <= 0.002 && !st.introActive;
      if (hidden && lastRenderedHidden) return;
      if (!st.introActive && Math.abs(effectiveP - lastScrubP) < 0.0008) return;
      lastScrubP = effectiveP;
      lastRenderedHidden = hidden;
      applyScrubPose(effectiveP);
      st.requestRender();
    };

    if (scrollScrub) {
      st.glideActive = false;
      scatterActive = false;
      applyScrubPose(0);
    }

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

        // Smooth all-sides 3D launch intro when scrollScrub mounts already visible on screen
        if (scrollScrub && st.introActive) {
          const introElapsed = (now - st.introStart) / 1000;
          if (introElapsed < 0) {
            st.introProgress = 0;
            needsMoreFrames = true;
          } else {
            const rawIntro = Math.min(introElapsed / 1.55, 1);
            st.introProgress = rawIntro;
            if (rawIntro >= 1) {
              st.introActive = false;
              st.introProgress = 1;
            } else {
              needsMoreFrames = true;
            }
          }
          applyScrubPose(st.scrollProgress * st.introProgress);
        }

        // Bidirectional per-letter all-sides 3D flight assembly & scatter
        if (scatterActive) {
          const scatterElapsed = (now - scatterChangeTime) / 1000;
          let allSettled = true;

          for (let i = 0; i < letterEntries.length; i += 1) {
            const entry = letterEntries[i];
            const effectiveDelay =
              scatterTarget === 1 ? entry.delay : (letterEntries.length - 1 - i) * 0.028;
            const localElapsed = scatterElapsed - effectiveDelay;

            if (localElapsed > 0) {
              if (scatterTarget === 1) {
                entry.progress = Math.min(1, entry.progress + dt / entry.duration);
              } else {
                entry.progress = Math.max(0, entry.progress - dt / 0.56);
              }
            }

            if (entry.progress <= 0.002) {
              entry.mesh.visible = false;
              if (scatterTarget === 1) allSettled = false;
              continue;
            }

            entry.mesh.visible = true;
            const rawT = entry.progress;
            const eased = easeOutQuart(rawT);
            const arc = Math.sin(Math.PI * eased);

            entry.mesh.position.set(
              THREE.MathUtils.lerp(entry.startX, entry.restX, eased) + entry.arcX * arc,
              THREE.MathUtils.lerp(entry.startY, entry.restY, eased) + entry.arcY * arc,
              THREE.MathUtils.lerp(entry.startZ, entry.restZ, eased) + entry.arcZ * arc,
            );
            entry.mesh.rotation.set(
              THREE.MathUtils.lerp(entry.startRotX, 0, eased),
              THREE.MathUtils.lerp(entry.startRotY, 0, eased),
              THREE.MathUtils.lerp(entry.startRotZ, 0, eased),
            );

            const scaleT = Math.min(rawT * 1.15, 1);
            const scaleVal = THREE.MathUtils.lerp(0.16, 1, easeOutBackSubtle(scaleT));
            entry.mesh.scale.setScalar(rawT >= 1 ? 1 : Math.max(0.16, scaleVal));

            if ((scatterTarget === 1 && rawT < 1) || (scatterTarget === 0 && rawT > 0.002)) {
              allSettled = false;
            } else if (scatterTarget === 1) {
              entry.mesh.position.set(entry.restX, entry.restY, entry.restZ);
              entry.mesh.rotation.set(0, 0, 0);
              entry.mesh.scale.setScalar(1);
            }
          }

          if (allSettled) {
            scatterActive = false;
          } else {
            needsMoreFrames = true;
          }
        }

        if (st.glideActive) {
          const elapsed = (now - st.glideStartTime) / 1000;
          if (elapsed < 0) {
            needsMoreFrames = true;
          } else {
            const progress = Math.min(elapsed / st.glideDuration, 1);
            const eased = easeOutCubic(progress);
            st.curX = THREE.MathUtils.lerp(st.glideFromX, st.glideToX, eased);
            st.curY = THREE.MathUtils.lerp(st.glideFromY, st.glideToY, eased);
            st.curZ = THREE.MathUtils.lerp(st.glideFromZ, st.glideToZ, eased);
            if (arrivalScaleActive) {
              pivotGroup.scale.setScalar(
                THREE.MathUtils.lerp(arrivalScaleFrom, arrivalScaleTo, eased),
              );
            }
            if (progress >= 1) {
              st.curX = st.glideToX;
              st.curY = st.glideToY;
              st.curZ = st.glideToZ;
              st.glideActive = false;
              arrivalScaleActive = false;
              if (!scatterLetters) {
                pivotGroup.scale.setScalar(arrivalScaleTo);
              }
            } else {
              needsMoreFrames = true;
            }
          }
        } else {
          if (arrivalScaleActive && launchReadyRef.current) {
            arrivalScaleActive = false;
            pivotGroup.scale.setScalar(1);
          }
          // Responsive damped tracking during active drag / post-wheel settle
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

        pivotGroup.rotation.set(st.curX, st.curY, st.curZ, 'YXZ');
        renderer.render(scene, camera);
        notifyReadyOnce();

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

    const applyThemeMaterials = () => {
      const opt = getThemeOption(getActiveTheme());
      faceMaterial.color.setHex(opt.faceHex);
      sideMaterial.color.setHex(opt.sideHex);
      rimLight.color.setHex(opt.accentHex);
    };
    applyThemeMaterials();

    const handleThemeChange = () => {
      applyThemeMaterials();
      requestRender();
    };
    window.addEventListener('notebase-theme-change', handleThemeChange);

    updateSizeAndFraming();
    renderer.compile(scene, camera);

    const resizeObserver = new ResizeObserver(() => {
      updateSizeAndFraming();
    });
    resizeObserver.observe(mount);

    return () => {
      disposed = true;
      window.removeEventListener('notebase-theme-change', handleThemeChange);
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      geometries.forEach((g) => g.dispose());
      faceMaterial.dispose();
      sideMaterial.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      st.requestRender = () => {};
      st.triggerArrival = () => {};
      st.triggerScatter = () => {};
      st.applyScrollScrub = () => {};
    };
  }, [linesKey, align, scatterLetters, scrollScrub, playIntroOnMount, webglFallback, stageActive]);

  useScrollScrubRef(
    outerRef,
    { isStage: false, enabled: scrollScrub && launchReady },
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
      stateRef.current.triggerArrival();
    } else {
      stateRef.current.triggerScatter();
    }
  }, [launchReady, scrollScrub]);

  // Pointer & Multi-Touch 3-Axis 360° Rotation Handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    const st = stateRef.current;
    st.glideActive = false;
    st.tgtX = st.curX;
    st.tgtY = st.curY;
    st.tgtZ = st.curZ;

    if (e.pointerType === 'touch' && pointersRef.current.size === 0) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        startGlideHome(1.2);
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic or unsupported pointers
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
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
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const st = stateRef.current;

    // Two-finger touch: twist rotates Z 360°, pan rotates X & Y 360°
    if (pointersRef.current.size >= 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };

      if (prevTwoAngleRef.current !== null) {
        let deltaAngle = angle - prevTwoAngleRef.current;
        if (deltaAngle > Math.PI) deltaAngle -= Math.PI * 2;
        if (deltaAngle < -Math.PI) deltaAngle += Math.PI * 2;
        st.tgtZ -= deltaAngle;
      }

      if (prevTwoMidRef.current !== null) {
        const dx = mid.x - prevTwoMidRef.current.x;
        const dy = mid.y - prevTwoMidRef.current.y;
        st.tgtY += dx * 0.015;
        st.tgtX += dy * 0.015;
      }

      prevTwoAngleRef.current = angle;
      prevTwoMidRef.current = mid;
      st.requestRender();
      return;
    }

    if (!prevSingleRef.current) return;
    const dx = e.clientX - prevSingleRef.current.x;
    const dy = e.clientY - prevSingleRef.current.y;
    const forceZ = e.shiftKey || prevSingleRef.current.shift;

    if (forceZ) {
      st.tgtZ -= dx * 0.016;
    } else {
      const rect = stageRef.current?.getBoundingClientRect();
      if (rect) {
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const rx = (e.clientX - cx) / (rect.width / 2);
        const ry = (e.clientY - cy) / (rect.height / 2);
        const radius = Math.hypot(rx, ry);
        const cross = rx * dy - ry * dx;
        const zFactor = radius > 0.5 ? 0.005 : 0.0014;
        st.tgtZ -= cross * zFactor;
      }

      st.tgtY += dx * 0.015;
      st.tgtX += dy * 0.015;
    }

    prevSingleRef.current = {
      x: e.clientX,
      y: e.clientY,
      shift: prevSingleRef.current.shift,
    };
    st.requestRender();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    }
    pointersRef.current.delete(e.pointerId);
    const st = stateRef.current;
    if (pointersRef.current.size === 0) {
      st.dragging = false;
      setIsDragging(false);
      prevSingleRef.current = null;
      prevTwoAngleRef.current = null;
      prevTwoMidRef.current = null;
      // Smooth slow glide back to resting 0° orientation
      startGlideHome(1.45);
    } else if (pointersRef.current.size === 1) {
      const [remaining] = Array.from(pointersRef.current.values());
      prevSingleRef.current = { x: remaining.x, y: remaining.y, shift: false };
      prevTwoAngleRef.current = null;
      prevTwoMidRef.current = null;
    }
  };

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || webglFallback) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.shiftKey && Math.abs(e.deltaX) < 1) return;
      e.preventDefault();
      const st = stateRef.current;
      st.glideActive = false;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      st.tgtZ -= delta * 0.004;
      st.requestRender();
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [webglFallback, scrollScrub]);

  if (webglFallback) {
    const fallbackLines = lines && lines.length > 0 ? lines : [text];
    return (
      <div className={`relative w-full ${align === 'center' ? 'text-center' : 'text-left'}`}>
        <HeadingTag className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-[-0.03em] leading-[1.08] text-[#05070C]">
          {fallbackLines.map((line, idx) => (
            <span key={idx} className="block">
              {line}
            </span>
          ))}
        </HeadingTag>
      </div>
    );
  }

  if (scrollScrub) {
    return (
      <div ref={outerRef} className="relative w-full overflow-visible">
        <div ref={fadeWrapRef} className="relative w-full opacity-0 overflow-visible">
          {/* Semantic accessible heading for SEO & screen readers */}
          <HeadingTag className="sr-only">{text}</HeadingTag>

          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDoubleClick={() => startGlideHome(1.2)}
            onContextMenu={(e) => e.preventDefault()}
            className={`relative w-full select-none touch-pan-y ${stageClassName} ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div
              ref={mountRef}
              className={`pointer-events-none absolute ${
                scatterLetters
                  ? '-inset-y-32 -inset-x-16 sm:-inset-y-36 sm:-inset-x-24'
                  : '-inset-y-24 -inset-x-8'
              }`}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      ref={outerRef}
      initial={scatterLetters ? { opacity: 0 } : { opacity: 0, y: 34, scale: 0.9 }}
      animate={
        launchReady
          ? scatterLetters
            ? { opacity: 1 }
            : { opacity: 1, y: 0, scale: 1 }
          : scatterLetters
            ? { opacity: 0 }
            : { opacity: 0, y: 34, scale: 0.9 }
      }
      transition={
        scatterLetters
          ? {
              duration: launchReady ? 0.24 : 0.3,
              delay: launchReady ? 0.04 : 0.36,
              ease: 'easeOut',
            }
          : {
              duration: launchReady ? 0.85 : 0.52,
              delay: launchReady ? 0.1 : 0,
              ease: [0.22, 1, 0.36, 1],
            }
      }
      className="relative w-full overflow-visible"
    >
      {/* Semantic accessible heading for SEO & screen readers */}
      <HeadingTag className="sr-only">{text}</HeadingTag>

      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => startGlideHome(1.2)}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative w-full select-none touch-pan-y ${stageClassName} ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Dedicated empty WebGL canvas mount with generous transparent bleed so 360° rotations & all-sides letter flight never clip */}
        <div
          ref={mountRef}
          className={`pointer-events-none absolute ${
            scatterLetters
              ? '-inset-y-32 -inset-x-16 sm:-inset-y-36 sm:-inset-x-24'
              : '-inset-y-24 -inset-x-8'
          }`}
        />
      </div>
    </motion.div>
  );
}
