import * as THREE from 'three';

const UP_VEC = new THREE.Vector3(0, 1, 0);

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedSoftwareGl = false;
  }
  return cachedSoftwareGl;
}

export interface PieceFlightSpec {
  dx: number;
  dy: number;
  dz: number;
  arcX: number;
  arcY: number;
  arcZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  stagger: number;
}

export interface SculpturePiece {
  group: THREE.Group;
  restX: number;
  restY: number;
  restZ: number;
  startX: number;
  startY: number;
  startZ: number;
  arcX: number;
  arcY: number;
  arcZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  stagger: number;
}

/**
 * Builds the true 3D sculpted NoteBase icon directly from its signature black strokes,
 * split into 18 individual pivot-centered 3D pieces (all 3 spiral rings, 4 spine threads,
 * corners, N diagonals, inner stems, page wall, roof bar, and dog-ear fold pieces) so
 * it can rotate cleanly as a solid 3D sculpture on launch and scatter/assemble cleanly on scroll.
 */
export function buildNoteBaseLineSculpture(): {
  root: THREE.Group;
  pieces: SculpturePiece[];
  setThemeStyle: (isDark: boolean) => void;
  dispose: () => void;
} {
  const root = new THREE.Group();
  const assemblyRoot = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const pieces: SculpturePiece[] = [];

  // Scale 0..100 icon coordinate grid to ~2.25 Three.js world units
  const S = 0.0325;
  const SR = 2.25 * S; // Uniform stroke radius matching original bold NoteBase lines
  const CX = 50.0;
  const CY = 50.0;

  const toWorld = (x: number, y: number, z = 0) =>
    new THREE.Vector3((x - CX) * S, (CY - y) * S, z);

  // Material 1: Sculpted matte-gloss obsidian black for the main N & page strokes
  const mainMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1120,
    roughness: 0.24,
    metalness: 0.34,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.05,
  });

  // Material 2: Slightly glossier coated gunmetal-black for the 3 spiral wire rings
  const coilMat = new THREE.MeshPhysicalMaterial({
    color: 0x111827,
    roughness: 0.16,
    metalness: 0.68,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.3,
  });

  // Material 3: Subtle chamfered graphite-black for the folded dog-ear accent crease
  const foldMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.2,
    metalness: 0.48,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.15,
  });

  materials.push(mainMat, coilMat, foldMat);

  // Shared unit sphere geometry for all rounded caps & watertight joints
  const capGeo = new THREE.SphereGeometry(SR, 16, 12);
  const coilSR = 2.0 * S;
  const coilCapGeo = new THREE.SphereGeometry(coilSR, 16, 12);
  geometries.push(capGeo, coilCapGeo);

  const addCap = (
    group: THREE.Group,
    x: number,
    y: number,
    mat: THREE.Material,
    sphereGeo: THREE.BufferGeometry = capGeo,
  ) => {
    const m = new THREE.Mesh(sphereGeo, mat);
    m.position.copy(toWorld(x, y));
    group.add(m);
  };

  const addSegment = (
    group: THREE.Group,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    mat: THREE.Material,
    capStart = false,
    capEnd = false,
  ) => {
    const p1 = toWorld(x1, y1);
    const p2 = toWorld(x2, y2);
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 1e-4) return;

    const geo = new THREE.CylinderGeometry(SR, SR, len, 16, 1, false);
    geometries.push(geo);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.addVectors(p1, p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP_VEC, dir.normalize());
    group.add(mesh);

    if (capStart) addCap(group, x1, y1, mat);
    if (capEnd) addCap(group, x2, y2, mat);
  };

  const addArc = (
    group: THREE.Group,
    cx: number,
    cy: number,
    radius: number,
    startDeg: number,
    endDeg: number,
    mat: THREE.Material,
    capStart = false,
    capEnd = false,
    tubeRadius = SR,
    sphereGeo: THREE.BufferGeometry = capGeo,
  ) => {
    const startRad = THREE.MathUtils.degToRad(startDeg);
    const endRad = THREE.MathUtils.degToRad(endDeg);
    const sweep = endRad - startRad;
    const tubularSegs = Math.max(10, Math.round((Math.abs(sweep) / (Math.PI * 2)) * 34));

    const geo = new THREE.TorusGeometry(radius * S, tubeRadius, 14, tubularSegs, sweep);
    geometries.push(geo);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(toWorld(cx, cy));
    mesh.rotation.z = startRad;
    group.add(mesh);

    if (capStart) {
      addCap(
        group,
        cx + radius * Math.cos(startRad),
        cy - radius * Math.sin(startRad),
        mat,
        sphereGeo,
      );
    }
    if (capEnd) {
      addCap(
        group,
        cx + radius * Math.cos(endRad),
        cy - radius * Math.sin(endRad),
        mat,
        sphereGeo,
      );
    }
  };

  const buildPiece = (
    zScale: number,
    flight: PieceFlightSpec,
    populate: (g: THREE.Group) => void,
  ) => {
    const profileGroup = new THREE.Group();
    populate(profileGroup);

    const localBox = new THREE.Box3().setFromObject(profileGroup);
    const center = new THREE.Vector3();
    localBox.getCenter(center);

    for (const child of profileGroup.children) {
      child.position.sub(center);
    }
    profileGroup.scale.set(1, 1, zScale);

    const pieceGroup = new THREE.Group();
    pieceGroup.position.copy(center);
    pieceGroup.add(profileGroup);
    assemblyRoot.add(pieceGroup);

    pieces.push({
      group: pieceGroup,
      restX: center.x,
      restY: center.y,
      restZ: center.z,
      startX: center.x + flight.dx,
      startY: center.y + flight.dy,
      startZ: center.z + flight.dz,
      arcX: flight.arcX,
      arcY: flight.arcY,
      arcZ: flight.arcZ,
      rotX: flight.rotX,
      rotY: flight.rotY,
      rotZ: flight.rotZ,
      stagger: flight.stagger,
    });
  };

  // --- A. Top-Left Corner -> Upper Diagonal of "N" -> Inner Right Stem ---
  buildPiece(
    1.85,
    { dx: -2.15, dy: 1.85, dz: 1.05, arcX: -0.25, arcY: 0.32, arcZ: 0.35, rotX: -1.15, rotY: 1.35, rotZ: -0.95, stagger: 0.02 },
    (g) => {
      addArc(g, 30.0, 23.5, 6.0, 90, 180, mainMat);
      addSegment(g, 30.0, 17.5, 36.5, 17.5, mainMat);
      addArc(g, 36.5, 24.0, 6.5, 34.62, 90, mainMat);
    },
  );

  buildPiece(
    1.85,
    { dx: 0.75, dy: 2.25, dz: 1.45, arcX: 0.35, arcY: 0.25, arcZ: 0.42, rotX: 1.35, rotY: -1.42, rotZ: 0.85, stagger: 0.08 },
    (g) => {
      addSegment(g, 41.85, 20.31, 66.5, 56.03, mainMat, false, true);
    },
  );

  buildPiece(
    1.85,
    { dx: 2.35, dy: 0.95, dz: -1.15, arcX: 0.28, arcY: 0.22, arcZ: -0.35, rotX: -0.95, rotY: -1.55, rotZ: -0.68, stagger: 0.14 },
    (g) => {
      addSegment(g, 66.5, 56.03, 66.5, 36.5, mainMat, false, true);
    },
  );

  // --- B. Left Spine Segments Threading Through the 3 Spiral Coils ---
  buildPiece(
    1.85,
    { dx: -2.35, dy: 1.15, dz: -0.85, arcX: -0.22, arcY: 0.28, arcZ: 0.25, rotX: 1.45, rotY: 0.92, rotZ: -1.15, stagger: 0.05 },
    (g) => {
      addSegment(g, 24.0, 23.5, 24.0, 27.5, mainMat);
    },
  );

  buildPiece(
    1.85,
    { dx: -2.55, dy: 0.35, dz: 0.95, arcX: -0.18, arcY: -0.24, arcZ: 0.35, rotX: -1.25, rotY: 1.48, rotZ: 0.72, stagger: 0.11 },
    (g) => {
      addSegment(g, 24.0, 34.3, 24.0, 45.0, mainMat, true, false);
    },
  );

  buildPiece(
    1.85,
    { dx: -2.45, dy: -0.65, dz: -1.15, arcX: -0.26, arcY: -0.18, arcZ: -0.32, rotX: 1.18, rotY: -1.35, rotZ: 0.96, stagger: 0.16 },
    (g) => {
      addSegment(g, 24.0, 51.8, 24.0, 62.5, mainMat, true, false);
    },
  );

  buildPiece(
    1.85,
    { dx: -2.15, dy: -1.65, dz: 0.85, arcX: -0.22, arcY: -0.32, arcZ: 0.28, rotX: -1.38, rotY: 1.12, rotZ: -0.88, stagger: 0.2 },
    (g) => {
      addSegment(g, 24.0, 69.3, 24.0, 76.5, mainMat, true, false);
    },
  );

  // --- C. Bottom-Left U-Turn -> Inner Left Stem -> Lower Diagonal -> Bottom-Right -> Right Wall ---
  buildPiece(
    1.85,
    { dx: -1.55, dy: -2.25, dz: 1.25, arcX: -0.32, arcY: -0.25, arcZ: 0.38, rotX: 1.42, rotY: 1.25, rotZ: 1.05, stagger: 0.12 },
    (g) => {
      addArc(g, 30.0, 76.5, 6.0, 180, 270, mainMat);
      addSegment(g, 30.0, 82.5, 33.0, 82.5, mainMat);
      addArc(g, 33.0, 77.0, 5.5, 270, 360, mainMat);
    },
  );

  buildPiece(
    1.85,
    { dx: -0.55, dy: -2.35, dz: -1.35, arcX: 0.24, arcY: -0.3, arcZ: 0.36, rotX: -1.52, rotY: -0.95, rotZ: -0.78, stagger: 0.06 },
    (g) => {
      addSegment(g, 38.5, 77.0, 38.5, 40.5, mainMat, false, true);
    },
  );

  buildPiece(
    1.85,
    { dx: 0.85, dy: -2.2, dz: 1.38, arcX: -0.28, arcY: -0.26, arcZ: 0.4, rotX: 1.28, rotY: 1.48, rotZ: -0.92, stagger: 0.1 },
    (g) => {
      addSegment(g, 38.5, 40.5, 65.56, 79.69, mainMat);
    },
  );

  buildPiece(
    1.85,
    { dx: 2.05, dy: -2.05, dz: -0.95, arcX: 0.32, arcY: -0.28, arcZ: 0.32, rotX: -1.22, rotY: 1.35, rotZ: 1.12, stagger: 0.18 },
    (g) => {
      addArc(g, 70.91, 76.0, 6.5, 214.62, 270, mainMat);
      addSegment(g, 70.91, 82.5, 76.0, 82.5, mainMat);
      addArc(g, 76.0, 76.5, 6.0, 270, 360, mainMat);
    },
  );

  buildPiece(
    1.85,
    { dx: 2.65, dy: -0.25, dz: 1.15, arcX: 0.22, arcY: -0.34, arcZ: 0.36, rotX: 0.88, rotY: -1.62, rotZ: 0.65, stagger: 0.04 },
    (g) => {
      addSegment(g, 82.0, 76.5, 82.0, 30.5, mainMat, false, true);
    },
  );

  // --- D. Top Horizontal Bar & Folded Dog-Ear Page Corner ---
  buildPiece(
    1.85,
    { dx: 0.15, dy: 2.45, dz: -0.95, arcX: -0.34, arcY: 0.24, arcZ: 0.34, rotX: -1.48, rotY: 0.78, rotZ: 0.86, stagger: 0.07 },
    (g) => {
      addSegment(g, 47.0, 17.5, 69.0, 17.5, foldMat, true, true);
    },
  );

  buildPiece(
    1.85,
    { dx: 2.35, dy: 1.95, dz: 1.18, arcX: 0.3, arcY: 0.28, arcZ: 0.35, rotX: 1.32, rotY: 1.38, rotZ: -1.18, stagger: 0.15 },
    (g) => {
      addSegment(g, 69.0, 17.5, 82.0, 30.5, foldMat, false, true);
    },
  );

  buildPiece(
    1.85,
    { dx: 1.85, dy: 1.55, dz: -1.45, arcX: 0.25, arcY: 0.32, arcZ: -0.32, rotX: -1.36, rotY: -1.28, rotZ: 1.05, stagger: 0.22 },
    (g) => {
      addSegment(g, 69.0, 17.5, 69.0, 26.5, foldMat);
      addArc(g, 73.0, 26.5, 4.0, 180, 270, foldMat);
      addSegment(g, 73.0, 30.5, 82.0, 30.5, foldMat);
    },
  );

  // --- E. Three Open 3D Spiral Binding Rings ---
  const ringConfigs: Array<{ ry: number; flight: PieceFlightSpec }> = [
    {
      ry: 33.5,
      flight: { dx: -2.45, dy: 1.35, dz: 1.45, arcX: -0.24, arcY: 0.34, arcZ: 0.42, rotX: 1.45, rotY: -1.58, rotZ: 1.15, stagger: 0.09 },
    },
    {
      ry: 51.0,
      flight: { dx: -2.8, dy: -0.1, dz: 1.55, arcX: -0.18, arcY: -0.32, arcZ: 0.44, rotX: -1.35, rotY: 1.65, rotZ: -0.95, stagger: 0.17 },
    },
    {
      ry: 68.5,
      flight: { dx: -2.35, dy: -1.55, dz: 1.32, arcX: -0.26, arcY: -0.28, arcZ: 0.38, rotX: 1.52, rotY: -1.42, rotZ: 1.08, stagger: 0.24 },
    },
  ];
  for (const { ry, flight } of ringConfigs) {
    buildPiece(1.94, flight, (g) => {
      addArc(g, 24.0, ry, 6.0, -20, 200, coilMat, true, true, coilSR, coilCapGeo);
    });
  }

  root.add(assemblyRoot);

  // Visually center the entire sculpture around origin (0, 0, 0)
  const box = new THREE.Box3().setFromObject(assemblyRoot);
  const center = new THREE.Vector3();
  box.getCenter(center);
  assemblyRoot.position.copy(center).negate();

  return {
    root,
    pieces,
    setThemeStyle: (isDark: boolean) => {
      mainMat.color.setHex(isDark ? 0xf8fafc : 0x0b1120);
      coilMat.color.setHex(isDark ? 0xcbd5e1 : 0x111827);
      foldMat.color.setHex(isDark ? 0x94a3b8 : 0x0f172a);
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 120);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.08)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
