import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowLeft, ExternalLink, Play } from 'lucide-react';
import { motion } from 'motion/react';
import { NOTEBASE_CONFIG } from '../config/notebaseConfig';
import { clamp01, useScrollScrubRef } from '../hooks/usePartScrollProgress';
import { detectSoftwareGl } from '../utils/noteBaseLogo3D';

type PieceId = 'cap' | 'notes' | 'pyqs' | 'labfiles' | 'lectures';

interface BookSpec {
  id: Exclude<PieceId, 'cap'>;
  label: string;
  coverColor: number;
  edgeColor: number;
  textColor: string;
  iconStyle: 'doc' | 'question' | 'flask' | 'play';
  restY: number;
  explodePos: [number, number, number];
  explodeRot: [number, number, number];
  isPurple?: boolean;
}

const BOOK_SPECS: readonly BookSpec[] = [
  {
    id: 'notes',
    label: 'Notes',
    coverColor: 0xf1edff,
    edgeColor: 0xc4b5fd,
    textColor: '#1E1B4B',
    iconStyle: 'doc',
    restY: 0.9,
    explodePos: [0.34, 1.56, 0.24],
    explodeRot: [0.04, 0.14, -0.04],
  },
  {
    id: 'pyqs',
    label: 'PYQs',
    coverColor: 0x5b21b6,
    edgeColor: 0x431591,
    textColor: '#FFFFFF',
    iconStyle: 'question',
    restY: 0.3,
    explodePos: [-0.38, 0.54, 0.36],
    explodeRot: [-0.03, -0.16, 0.03],
    isPurple: true,
  },
  {
    id: 'labfiles',
    label: 'Lab Manual',
    coverColor: 0xf1edff,
    edgeColor: 0xc4b5fd,
    textColor: '#1E1B4B',
    iconStyle: 'flask',
    restY: -0.3,
    explodePos: [0.38, -0.48, 0.2],
    explodeRot: [0.03, 0.15, 0.04],
  },
  {
    id: 'lectures',
    label: 'Lectures',
    coverColor: 0xf1edff,
    edgeColor: 0xc4b5fd,
    textColor: '#1E1B4B',
    iconStyle: 'play',
    restY: -0.9,
    explodePos: [-0.32, -1.5, 0.14],
    explodeRot: [-0.04, -0.12, -0.03],
  },
];

const HERO_STACK_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(0.3, -0.56, 0, 'YXZ'),
);
const IDENTITY_QUAT = new THREE.Quaternion();
const WORLD_X = new THREE.Vector3(1, 0, 0);
const WORLD_Y = new THREE.Vector3(0, 1, 0);
const WORLD_Z = new THREE.Vector3(0, 0, 1);

// Module-scope scratch math helpers (zero GC inside render & pointer loops)
const _qYaw = new THREE.Quaternion();
const _qPitch = new THREE.Quaternion();
const _qRoll = new THREE.Quaternion();
const _qTarget = new THREE.Quaternion();
const _invStackQuat = new THREE.Quaternion();
const _localAxisX = new THREE.Vector3();
const _localAxisY = new THREE.Vector3();
const _localAxisZ = new THREE.Vector3();
const _pullDirLocal = new THREE.Vector3();
const _cameraForward = new THREE.Vector3(0, 0, 1);

const BOOK_LENGTH = 2.68;
const BOOK_DEPTH = 1.96;
const BOOK_HEIGHT = 0.56;
const COVER_THICKNESS = 0.072;
const SPINE_RADIUS = BOOK_HEIGHT / 2;


/**
 * Curved rectangular ribbon hugging the front (+Z) rounded spine of a book,
 * with exact upright, un-mirrored UVs (u: left->right along X, v: bottom->top along Y).
 */
function createCurvedSpineLabelGeometry(
  width: number,
  radius: number,
  arcAngle: number,
  arcSegments: number,
): THREE.BufferGeometry {
  const cols = 2;
  const rows = arcSegments;
  const vertexCount = (cols + 1) * (rows + 1);
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  let ptr3 = 0;
  let ptr2 = 0;

  for (let r = 0; r <= rows; r += 1) {
    const v = r / rows;
    const phi = -arcAngle / 2 + v * arcAngle;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const y = radius * sinPhi;
    const z = radius * cosPhi;

    for (let c = 0; c <= cols; c += 1) {
      const u = c / cols;
      const x = -width / 2 + u * width;

      positions[ptr3] = x;
      positions[ptr3 + 1] = y;
      positions[ptr3 + 2] = z;

      normals[ptr3] = 0;
      normals[ptr3 + 1] = sinPhi;
      normals[ptr3 + 2] = cosPhi;
      ptr3 += 3;

      uvs[ptr2] = u;
      uvs[ptr2 + 1] = v;
      ptr2 += 2;
    }
  }

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const a = r * (cols + 1) + c;
      const b = a + 1;
      const d = (r + 1) * (cols + 1) + c;
      const e = d + 1;
      indices.push(a, b, e, a, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Generates crisp procedural vector icon + title texture for each book spine.
 */
function createSpineLabelTexture(
  spec: BookSpec,
  maxAnisotropy: number,
  lowSpec = false,
): THREE.CanvasTexture {
  const scale = lowSpec ? 0.5 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = 1024 * scale;
  canvas.height = 256 * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const fallbackTex = new THREE.CanvasTexture(canvas);
    fallbackTex.colorSpace = THREE.SRGBColorSpace;
    return fallbackTex;
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (scale !== 1) ctx.scale(scale, scale);

  const iconCenterX = 210;
  const centerY = 128;

  ctx.save();
  if (spec.iconStyle === 'doc') {
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 11;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const x = iconCenterX - 44;
    const y = centerY - 54;
    const w = 88;
    const h = 108;
    const fold = 26;

    ctx.beginPath();
    ctx.moveTo(x + 12, y);
    ctx.lineTo(x + w - fold, y);
    ctx.lineTo(x + w, y + fold);
    ctx.lineTo(x + w, y + h - 12);
    ctx.quadraticCurveTo(x + w, y + h, x + w - 12, y + h);
    ctx.lineTo(x + 12, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - 12);
    ctx.lineTo(x, y + 12);
    ctx.quadraticCurveTo(x, y, x + 12, y);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + w - fold, y);
    ctx.lineTo(x + w - fold, y + fold);
    ctx.lineTo(x + w, y + fold);
    ctx.stroke();

    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 48);
    ctx.lineTo(x + 66, y + 48);
    ctx.moveTo(x + 22, y + 68);
    ctx.lineTo(x + 66, y + 68);
    ctx.moveTo(x + 22, y + 88);
    ctx.lineTo(x + 50, y + 88);
    ctx.stroke();
  } else if (spec.iconStyle === 'question') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(iconCenterX, centerY, 54, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2563EB';
    ctx.font = '800 74px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', iconCenterX, centerY + 5);
  } else if (spec.iconStyle === 'flask') {
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 11;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(iconCenterX - 24, centerY - 52);
    ctx.lineTo(iconCenterX + 24, centerY - 52);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(iconCenterX - 15, centerY - 52);
    ctx.lineTo(iconCenterX - 15, centerY - 14);
    ctx.lineTo(iconCenterX - 48, centerY + 42);
    ctx.quadraticCurveTo(iconCenterX - 52, centerY + 54, iconCenterX - 38, centerY + 54);
    ctx.lineTo(iconCenterX + 38, centerY + 54);
    ctx.quadraticCurveTo(iconCenterX + 52, centerY + 54, iconCenterX + 48, centerY + 42);
    ctx.lineTo(iconCenterX + 15, centerY - 14);
    ctx.lineTo(iconCenterX + 15, centerY - 52);
    ctx.stroke();

    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(iconCenterX - 30, centerY + 24);
    ctx.lineTo(iconCenterX + 30, centerY + 24);
    ctx.stroke();
  } else if (spec.iconStyle === 'play') {
    ctx.fillStyle = '#2563EB';
    ctx.beginPath();
    ctx.arc(iconCenterX, centerY, 54, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(iconCenterX - 16, centerY - 24);
    ctx.lineTo(iconCenterX + 26, centerY);
    ctx.lineTo(iconCenterX - 16, centerY + 24);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = spec.textColor;
  ctx.font = '800 92px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.label, iconCenterX + 92, centerY + 5);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates realistic layered paper page striations, with optional edge-stamped author name.
 */
function createPageLinesTexture(
  maxAnisotropy: number,
  width = 1024,
  height = 256,
  authorName?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const fallbackTex = new THREE.CanvasTexture(canvas);
    fallbackTex.colorSpace = THREE.SRGBColorSpace;
    return fallbackTex;
  }

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#CBD5E1');
  grad.addColorStop(0.1, '#F1F5F9');
  grad.addColorStop(0.5, '#FFFFFF');
  grad.addColorStop(0.9, '#EEF2FF');
  grad.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 10; y < canvas.height - 10; y += 9) {
    ctx.fillStyle = y % 18 === 0 ? 'rgba(148, 163, 184, 0.22)' : 'rgba(99, 102, 241, 0.09)';
    ctx.fillRect(0, y, canvas.width, 2);
  }

  const sideShadow = ctx.createLinearGradient(0, 0, canvas.width, 0);
  sideShadow.addColorStop(0, 'rgba(99, 102, 241, 0.16)');
  sideShadow.addColorStop(0.14, 'rgba(99, 102, 241, 0)');
  sideShadow.addColorStop(0.88, 'rgba(15, 23, 42, 0)');
  sideShadow.addColorStop(1, 'rgba(15, 23, 42, 0.11)');
  ctx.fillStyle = sideShadow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (authorName) {
    const fontSize = Math.round(height * 0.34);
    ctx.save();
    ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Inter", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(30, 27, 75, 0.88)';
    ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
    ctx.shadowBlur = 4;
    ctx.fillText(authorName, width / 2, height / 2 + 2);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates crisp NoteBase logo + wordmark decal for the underside/bottom cover of every book.
 */
function createBottomCoverTexture(
  isPurple: boolean,
  maxAnisotropy: number,
  lowSpec = false,
): { texture: THREE.CanvasTexture; redraw: (logoImg: HTMLImageElement | null) => void } {
  const scale = lowSpec ? 0.5 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = 1024 * scale;
  canvas.height = 640 * scale;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  if (!ctx) {
    return { texture, redraw: () => {} };
  }
  if (scale !== 1) ctx.scale(scale, scale);

  const drawRoundedRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) => {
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
  };

  const redraw = (logoImg: HTMLImageElement | null) => {
    ctx.clearRect(0, 0, 1024, 640);

    const cx = 512;
    const badgeSize = 290;
    const badgeX = cx - badgeSize / 2;
    const badgeY = 106;

    // Soft elevated rounded tile backing for the NoteBase app icon
    ctx.save();
    drawRoundedRect(badgeX, badgeY, badgeSize, badgeSize, 64);
    ctx.fillStyle = '#FFFFFF';
    if (!lowSpec) {
      ctx.shadowColor = isPurple ? 'rgba(15, 23, 42, 0.36)' : 'rgba(79, 70, 229, 0.22)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 10;
    }
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(badgeX, badgeY, badgeSize, badgeSize, 64);
    ctx.strokeStyle = isPurple ? 'rgba(255, 255, 255, 0.4)' : 'rgba(196, 181, 253, 0.9)';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.clip();

    if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
      const pad = 18;
      ctx.drawImage(
        logoImg,
        badgeX + pad,
        badgeY + pad,
        badgeSize - pad * 2,
        badgeSize - pad * 2,
      );
    } else {
      // Immediate crisp fallback emblem until /notebase-icon.png finishes decoding
      ctx.fillStyle = '#0F172A';
      ctx.font = '800 166px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', cx, badgeY + badgeSize / 2 + 8);
    }
    ctx.restore();

    // Crisp NoteBase brand wordmark underneath logo
    ctx.fillStyle = isPurple ? '#FFFFFF' : '#1E1B4B';
    ctx.font = '800 102px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NoteBase', cx, 492);

    texture.needsUpdate = true;
  };

  redraw(null);
  return { texture, redraw };
}

/**
 * Generates crisp circular NoteBase logo + wordmark badge for the underside of the 3D graduation cap.
 */
function createCapBottomTexture(
  maxAnisotropy: number,
  lowSpec = false,
): { texture: THREE.CanvasTexture; redraw: (logoImg: HTMLImageElement | null) => void } {
  const scale = lowSpec ? 0.5 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = 512 * scale;
  canvas.height = 512 * scale;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  if (!ctx) {
    return { texture, redraw: () => {} };
  }
  if (scale !== 1) ctx.scale(scale, scale);

  const drawRoundedRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) => {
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
  };

  const redraw = (logoImg: HTMLImageElement | null) => {
    ctx.clearRect(0, 0, 512, 512);

    const cx = 256;
    const cy = 256;

    // Subtle concentric border ring along the cap underside rim
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 236, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.35)';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    // Elevated white rounded tile holding the NoteBase icon
    const badgeSize = 196;
    const badgeX = cx - badgeSize / 2;
    const badgeY = 92;

    ctx.save();
    drawRoundedRect(badgeX, badgeY, badgeSize, badgeSize, 44);
    ctx.fillStyle = '#FFFFFF';
    if (!lowSpec) {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.42)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
    }
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(badgeX, badgeY, badgeSize, badgeSize, 44);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.clip();

    if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
      const pad = 12;
      ctx.drawImage(
        logoImg,
        badgeX + pad,
        badgeY + pad,
        badgeSize - pad * 2,
        badgeSize - pad * 2,
      );
    } else {
      ctx.fillStyle = '#0F172A';
      ctx.font = '800 112px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', cx, badgeY + badgeSize / 2 + 6);
    }
    ctx.restore();

    // Crisp NoteBase wordmark below the logo
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 68px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NoteBase', cx, 356);

    texture.needsUpdate = true;
  };

  redraw(null);
  return { texture, redraw };
}

/**
 * Generates soft grounded radial studio contact shadow beneath the bottom book.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 28, 256, 256, 248);
    grad.addColorStop(0, 'rgba(67, 56, 202, 0.32)');
    grad.addColorStop(0.45, 'rgba(79, 70, 229, 0.14)');
    grad.addColorStop(0.75, 'rgba(99, 102, 241, 0.04)');
    grad.addColorStop(1, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface PieceAnimState {
  id: PieceId;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  restPos: THREE.Vector3;
  explodePos: THREE.Vector3;
  explodeQuat: THREE.Quaternion;
  launchPos: THREE.Vector3;
  launchArc: THREE.Vector3;
  launchQuat: THREE.Quaternion;
  // Quaternion-based unrestricted 3-axis 360° individual piece spin
  curQuat: THREE.Quaternion;
  tgtUserQuat: THREE.Quaternion;
  velX: number;
  velY: number;
  velZ: number;
  curPos: THREE.Vector3;
  curScale: number;
  launchDelay: number;
  launchDuration: number;
  assembleProgress: number;
}

interface StudyStack3DProps {
  launchReady?: boolean;
  scrollScrub?: boolean;
  variant?: 'standalone' | 'phone';
  onLoadLive?: () => void;
  onBack?: () => void;
}

export function StudyStack3D({
  launchReady = true,
  scrollScrub = false,
  variant = 'standalone',
  onLoadLive,
  onBack,
}: StudyStack3DProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const fadeWrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const [hoveredPiece, setHoveredPiece] = useState<PieceId | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);

  const launchReadyRef = useRef(launchReady);
  const prevLaunchReadyRef = useRef(launchReady);

  const simRef = useRef({
    selectedId: null as PieceId | null,
    hoveredId: null as PieceId | null,
    exploded: false,
    // Unrestricted 3-axis 360° quaternion trackball for the whole stack
    curStackQuat: HERO_STACK_QUAT.clone(),
    tgtStackQuat: HERO_STACK_QUAT.clone(),
    stackGlideActive: false,
    stackGlideStart: 0,
    stackGlideDuration: 1.35,
    stackGlideFrom: HERO_STACK_QUAT.clone(),
    stackVelX: 0,
    stackVelY: 0,
    stackVelZ: 0,
    dragging: false,
    dragMode: 'stack' as 'stack' | 'piece',
    dragPieceId: null as PieceId | null,
    launchActive: launchReady && !scrollScrub,
    scatterTarget: (launchReady ? 1 : 0) as 0 | 1,
    scrollProgress: 0,
    launchStartTime: performance.now() + 60,
    requestRender: () => {},
    triggerLaunch: () => {},
    triggerScatter: () => {},
    applyScrollScrub: (_p: number) => {},
    glideHome: (_durationSec?: number) => {},
    rotateStack: (_dx: number, _dy: number, _dz?: number) => {},
    rotatePiece: (_id: PieceId, _dx: number, _dy: number, _dz?: number) => {},
    togglePiece: (_id: PieceId | null) => {},
    toggleExplodeOrReset: () => {},
    raycastPiece: (_clientX: number, _clientY: number): PieceId | null => null,
  });

  // Multi-touch & single-pointer tracking (supports 2-finger twist Z-roll + double-tap explode/reset)
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    hitId: PieceId | null;
    shift: boolean;
    prevTwoAngle: number | null;
    prevTwoMid: { x: number; y: number } | null;
    lastMoveTime: number;
  }>({
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
    hitId: null,
    shift: false,
    prevTwoAngle: null,
    prevTwoMid: null,
    lastMoveTime: 0,
  });
  const lastTapTimeRef = useRef(0);
  const lastHoverCheckRef = useRef(0);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || webglFallback) return;

    const isSoftwareGl = detectSoftwareGl();
    const isCompact = typeof window !== 'undefined' && window.innerWidth < 768;
    const lowSpec = isSoftwareGl || isCompact;

    // 1. Scene & Renderer
    const scene = new THREE.Scene();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !lowSpec,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(lowSpec ? 1 : Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = false;

    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    mount.appendChild(renderer.domElement);

    const maxAnisotropy = lowSpec ? 1 : Math.min(renderer.capabilities.getMaxAnisotropy(), 4);

    // 2. Balanced Warm/Cool Studio 3-Point Lighting Rig (zero slow PMREM cubemap pre-render)
    const hemiLight = new THREE.HemisphereLight(0xf8f7ff, 0xc7d2fe, 1.5);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbf5, 1.45);
    keyLight.position.set(5.5, 8.5, 7.5);
    if (!lowSpec) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 26;
      const d = 4.8;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0006;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0e7ff, 0.72);
    fillLight.position.set(-7.5, 3.5, 4.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xd8b4fe, 0.85);
    rimLight.position.set(-3.5, 5.5, -7.5);
    scene.add(rimLight);

    // 4. Telephoto 26° FOV Camera with clean margin for unrestricted 360° flips & exploded spacing
    const fov = 26;
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 80);
    camera.position.set(0, 0.25, 11.6);
    camera.lookAt(0, 0.12, 0);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const createSurfaceMat = (opts: {
      color?: number;
      map?: THREE.Texture;
      transparent?: boolean;
      roughness?: number;
      metalness?: number;
      envMapIntensity?: number;
      polygonOffset?: boolean;
      polygonOffsetFactor?: number;
      polygonOffsetUnits?: number;
    }): THREE.Material => {
      if (lowSpec) {
        return new THREE.MeshPhongMaterial({
          color: opts.color ?? 0xffffff,
          map: opts.map,
          transparent: opts.transparent,
          shininess: opts.metalness && opts.metalness > 0.3 ? 68 : 22,
          polygonOffset: opts.polygonOffset,
          polygonOffsetFactor: opts.polygonOffsetFactor,
          polygonOffsetUnits: opts.polygonOffsetUnits,
        });
      }
      return new THREE.MeshStandardMaterial(opts);
    };

    const pageTexW = lowSpec ? 512 : 1024;
    const pageTexH = lowSpec ? 128 : 256;
    const signedPageTexture = createPageLinesTexture(maxAnisotropy, pageTexW, pageTexH, 'Pushpendra Gora');
    const cleanPageTexture = createPageLinesTexture(maxAnisotropy, pageTexW, pageTexH);
    textures.push(signedPageTexture, cleanPageTexture);

    const signedPageEdgeMaterial = createSurfaceMat({
      map: signedPageTexture,
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.22,
    });
    const cleanPageEdgeMaterial = createSurfaceMat({
      map: cleanPageTexture,
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.22,
    });
    const pagePlainMaterial = createSurfaceMat({
      color: 0xf8fafc,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.18,
    });

    // Bottom cover NoteBase logo decals (light lavender books vs royal purple PYQs book)
    const bottomLightTex = createBottomCoverTexture(false, maxAnisotropy, lowSpec);
    const bottomPurpleTex = createBottomCoverTexture(true, maxAnisotropy, lowSpec);
    textures.push(bottomLightTex.texture, bottomPurpleTex.texture);

    const bottomLightMat = createSurfaceMat({
      map: bottomLightTex.texture,
      transparent: true,
      roughness: 0.42,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const bottomPurpleMat = createSurfaceMat({
      map: bottomPurpleTex.texture,
      transparent: true,
      roughness: 0.4,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    materials.push(
      signedPageEdgeMaterial,
      cleanPageEdgeMaterial,
      pagePlainMaterial,
      bottomLightMat,
      bottomPurpleMat,
    );

    // C-shaped Hardcover Book Shell Geometry
    const halfD = BOOK_DEPTH / 2;
    const halfH = BOOK_HEIGHT / 2;
    const innerR = SPINE_RADIUS - COVER_THICKNESS;
    const spineCenterU = halfD - SPINE_RADIUS;

    const coverShape = new THREE.Shape();
    coverShape.moveTo(-halfD, -halfH);
    coverShape.lineTo(spineCenterU, -halfH);
    coverShape.absarc(spineCenterU, 0, SPINE_RADIUS, -Math.PI / 2, Math.PI / 2, false);
    coverShape.lineTo(-halfD, halfH);
    coverShape.lineTo(-halfD, halfH - COVER_THICKNESS);
    coverShape.lineTo(spineCenterU, halfH - COVER_THICKNESS);
    coverShape.absarc(spineCenterU, 0, innerR, Math.PI / 2, -Math.PI / 2, true);
    coverShape.lineTo(-halfD, -halfH + COVER_THICKNESS);
    coverShape.closePath();

    const coverGeo = new THREE.ExtrudeGeometry(coverShape, {
      depth: BOOK_LENGTH,
      bevelEnabled: true,
      bevelSize: 0.018,
      bevelThickness: 0.018,
      bevelSegments: lowSpec ? 2 : 4,
      curveSegments: lowSpec ? 10 : 24,
    });
    coverGeo.translate(0, 0, -BOOK_LENGTH / 2);
    coverGeo.rotateY(-Math.PI / 2);
    coverGeo.computeVertexNormals();
    geometries.push(coverGeo);

    // Recessed Paper Page Block Geometry
    const pageInsetBack = 0.09;
    const pageInsetSide = 0.09;
    const pageDepth = BOOK_DEPTH - SPINE_RADIUS - pageInsetBack + innerR * 0.86;
    const pageHeight = BOOK_HEIGHT - COVER_THICKNESS * 2 + 0.012;
    const pageLength = BOOK_LENGTH - pageInsetSide * 2;
    const pageGeo = new THREE.BoxGeometry(pageLength, pageHeight, pageDepth);
    const pageCenterZ = -halfD + pageInsetBack + pageDepth / 2;
    pageGeo.translate(0, 0, pageCenterZ);
    geometries.push(pageGeo);

    // Curved Spine Label Strip Geometry
    const labelGeo = createCurvedSpineLabelGeometry(
      BOOK_LENGTH - 0.16,
      SPINE_RADIUS + 0.022,
      Math.PI * 0.68,
      lowSpec ? 12 : 20,
    );
    labelGeo.translate(0, 0, spineCenterU);
    geometries.push(labelGeo);

    // Bottom Cover Decal Plane facing -Y (flush under last page / back cover of every book)
    const bottomLogoGeo = new THREE.PlaneGeometry(2.12, 1.32);
    bottomLogoGeo.rotateX(Math.PI / 2);
    bottomLogoGeo.translate(0, -halfH - 0.021, -0.14);
    geometries.push(bottomLogoGeo);

    // Top Cover Decal Plane facing +Y (flush on top cover of every book)
    const topLogoGeo = new THREE.PlaneGeometry(2.12, 1.32);
    topLogoGeo.rotateX(-Math.PI / 2);
    topLogoGeo.translate(0, halfH + 0.021, -0.14);
    geometries.push(topLogoGeo);

    // Simplified Raycast Proxy Box
    const bookHitGeo = new THREE.BoxGeometry(
      BOOK_LENGTH + 0.14,
      BOOK_HEIGHT + 0.06,
      BOOK_DEPTH + 0.12,
    );
    const invisibleHitMat = new THREE.MeshBasicMaterial({ visible: false });
    geometries.push(bookHitGeo);
    materials.push(invisibleHitMat);

    const stackGroup = new THREE.Group();
    stackGroup.quaternion.copy(HERO_STACK_QUAT);
    scene.add(stackGroup);

    // Grounded Radial Contact Shadow beneath stack
    const shadowTex = createContactShadowTexture();
    textures.push(shadowTex);
    const shadowPlaneGeo = new THREE.PlaneGeometry(4.6, 3.9);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    });
    geometries.push(shadowPlaneGeo);
    materials.push(shadowPlaneMat);
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -1.55, 0);
    scene.add(shadowPlane);

    const pieces: PieceAnimState[] = [];
    const hitMeshes: THREE.Mesh[] = [];

    // Distinct 4-sides arrival paths (ordered bottom-to-top: Lectures -> Lab Files -> PYQs -> Notes)
    const launchConfigs: Array<{
      pos: [number, number, number];
      arc: [number, number, number];
      rot: [number, number, number];
      delay: number;
      duration: number;
    }> = [
      // 0: Notes (lands 4th, glides in from High Top-Right)
      {
        pos: [3.4, 3.6, -1.1],
        arc: [-0.32, 0.42, 0.65],
        rot: [-0.45, 1.18, -0.28],
        delay: 0.94,
        duration: 1.48,
      },
      // 1: PYQs (lands 3rd, glides in from Far Left)
      {
        pos: [-4.2, 0.7, 1.55],
        arc: [0.0, 0.55, 0.52],
        rot: [0.36, -1.28, 0.26],
        delay: 0.64,
        duration: 1.48,
      },
      // 2: Lab Files (lands 2nd, glides in from Far Right)
      {
        pos: [4.2, -0.5, -1.25],
        arc: [0.0, 0.52, 0.58],
        rot: [-0.38, 1.25, -0.32],
        delay: 0.34,
        duration: 1.48,
      },
      // 3: Lectures (lands 1st at base, glides up from Deep Bottom-Left)
      {
        pos: [-3.2, -3.55, 1.4],
        arc: [0.22, -0.28, 0.5],
        rot: [0.42, -1.15, 0.28],
        delay: 0.05,
        duration: 1.45,
      },
    ];

    // 5. Build the 4 Hardcover Study Books
    BOOK_SPECS.forEach((spec, idx) => {
      const bookGroup = new THREE.Group();

      const coverMat = createSurfaceMat({
        color: spec.coverColor,
        roughness: spec.isPurple ? 0.34 : 0.38,
        metalness: spec.isPurple ? 0.08 : 0.04,
        envMapIntensity: spec.isPurple ? 0.55 : 0.42,
      });
      const coverBevelMat = createSurfaceMat({
        color: spec.edgeColor,
        roughness: 0.42,
        metalness: 0.06,
        envMapIntensity: 0.38,
      });
      materials.push(coverMat, coverBevelMat);

      const coverMesh = new THREE.Mesh(coverGeo, [coverMat, coverBevelMat]);
      if (!lowSpec) {
        coverMesh.castShadow = true;
        coverMesh.receiveShadow = true;
      }
      bookGroup.add(coverMesh);

      const pagesMesh = new THREE.Mesh(pageGeo, [
        cleanPageEdgeMaterial, // +X front-right side: clean paper lines
        spec.id === 'pyqs' ? signedPageEdgeMaterial : cleanPageEdgeMaterial, // -X opposite side: Pushpendra Gora on PYQs book only
        pagePlainMaterial,
        pagePlainMaterial,
        pagePlainMaterial,
        cleanPageEdgeMaterial, // -Z back side: clean paper lines
      ]);
      if (!lowSpec) {
        pagesMesh.receiveShadow = true;
      }
      bookGroup.add(pagesMesh);

      const labelTex = createSpineLabelTexture(spec, maxAnisotropy, lowSpec);
      textures.push(labelTex);
      const labelMat = createSurfaceMat({
        map: labelTex,
        transparent: true,
        roughness: 0.45,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      materials.push(labelMat);
      const labelMesh = new THREE.Mesh(labelGeo, labelMat);
      bookGroup.add(labelMesh);

      // NoteBase logo stamped cleanly on both top (+Y) and bottom (-Y) covers of every book
      const coverDecalMat = spec.isPurple ? bottomPurpleMat : bottomLightMat;
      const topLogoMesh = new THREE.Mesh(topLogoGeo, coverDecalMat);
      const bottomLogoMesh = new THREE.Mesh(bottomLogoGeo, coverDecalMat);
      bookGroup.add(topLogoMesh, bottomLogoMesh);

      const hitMesh = new THREE.Mesh(bookHitGeo, invisibleHitMat);
      hitMesh.userData.pieceId = spec.id;
      bookGroup.add(hitMesh);
      hitMeshes.push(hitMesh);

      stackGroup.add(bookGroup);

      const lc = launchConfigs[idx];
      pieces.push({
        id: spec.id,
        group: bookGroup,
        hitMesh,
        restPos: new THREE.Vector3(0, spec.restY, 0),
        explodePos: new THREE.Vector3(...spec.explodePos),
        explodeQuat: new THREE.Quaternion().setFromEuler(
          new THREE.Euler(...spec.explodeRot, 'YXZ'),
        ),
        launchPos: new THREE.Vector3(...lc.pos),
        launchArc: new THREE.Vector3(...lc.arc),
        launchQuat: new THREE.Quaternion().setFromEuler(
          new THREE.Euler(...lc.rot, 'YXZ'),
        ),
        curQuat: new THREE.Quaternion(),
        tgtUserQuat: new THREE.Quaternion(),
        velX: 0,
        velY: 0,
        velZ: 0,
        curPos: new THREE.Vector3(0, spec.restY, 0),
        curScale: 1,
        launchDelay: lc.delay,
        launchDuration: lc.duration,
        assembleProgress: 0,
      });
    });

    // 6. Build the 5-Part 3D Graduation Cap
    const capGroup = new THREE.Group();

    const capFabricMat = createSurfaceMat({
      color: 0x353264,
      roughness: 0.62,
      metalness: 0.08,
      envMapIntensity: 0.42,
    });
    const capTrimMat = createSurfaceMat({
      color: 0x252248,
      roughness: 0.54,
      metalness: 0.14,
      envMapIntensity: 0.5,
    });
    const buttonMat = createSurfaceMat({
      color: 0xc7d2fe,
      roughness: 0.24,
      metalness: 0.78,
      envMapIntensity: 0.95,
    });
    const goldCordMat = createSurfaceMat({
      color: 0xfacc15,
      roughness: 0.34,
      metalness: 0.28,
      envMapIntensity: 0.72,
    });
    const goldTasselMat = createSurfaceMat({
      color: 0xf59e0b,
      roughness: 0.42,
      metalness: 0.22,
      envMapIntensity: 0.62,
    });
    materials.push(capFabricMat, capTrimMat, buttonMat, goldCordMat, goldTasselMat);

    // Center cap parts around the cap's own center of mass (offset y -0.28) so 360° spins pivot smoothly
    const capPivotOffsetY = -0.28;

    const skullGeo = new THREE.CylinderGeometry(0.56, 0.64, 0.46, lowSpec ? 16 : 36);
    geometries.push(skullGeo);
    const skullMesh = new THREE.Mesh(skullGeo, capTrimMat);
    skullMesh.position.set(0, 0.23 + capPivotOffsetY, 0);
    if (!lowSpec) {
      skullMesh.castShadow = true;
      skullMesh.receiveShadow = true;
    }
    capGroup.add(skullMesh);

    const boardSize = 1.56;
    const cornerR = 0.08;
    const halfB = boardSize / 2;
    const boardShape = new THREE.Shape();
    boardShape.moveTo(-halfB + cornerR, -halfB);
    boardShape.lineTo(halfB - cornerR, -halfB);
    boardShape.quadraticCurveTo(halfB, -halfB, halfB, -halfB + cornerR);
    boardShape.lineTo(halfB, halfB - cornerR);
    boardShape.quadraticCurveTo(halfB, halfB, halfB - cornerR, halfB);
    boardShape.lineTo(-halfB + cornerR, halfB);
    boardShape.quadraticCurveTo(-halfB, halfB, -halfB, halfB - cornerR);
    boardShape.lineTo(-halfB, -halfB + cornerR);
    boardShape.quadraticCurveTo(-halfB, -halfB, -halfB + cornerR, -halfB);

    const boardGeo = new THREE.ExtrudeGeometry(boardShape, {
      depth: 0.065,
      bevelEnabled: true,
      bevelSize: 0.024,
      bevelThickness: 0.024,
      bevelSegments: lowSpec ? 2 : 4,
    });
    boardGeo.rotateX(Math.PI / 2);
    boardGeo.rotateY(Math.PI / 4);
    geometries.push(boardGeo);
    const boardMesh = new THREE.Mesh(boardGeo, [capFabricMat, capTrimMat]);
    boardMesh.position.set(0, 0.54 + capPivotOffsetY, 0);
    if (!lowSpec) {
      boardMesh.castShadow = true;
      boardMesh.receiveShadow = true;
    }
    capGroup.add(boardMesh);

    const buttonGeo = new THREE.CylinderGeometry(0.085, 0.11, 0.045, lowSpec ? 12 : 24);
    geometries.push(buttonGeo);
    const buttonMesh = new THREE.Mesh(buttonGeo, buttonMat);
    buttonMesh.position.set(0, 0.58 + capPivotOffsetY, 0);
    capGroup.add(buttonMesh);

    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 0.58 + capPivotOffsetY, 0.02),
      new THREE.Vector3(0.36, 0.585 + capPivotOffsetY, 0.28),
      new THREE.Vector3(0.62, 0.56 + capPivotOffsetY, 0.48),
      new THREE.Vector3(0.7, 0.44 + capPivotOffsetY, 0.54),
      new THREE.Vector3(0.72, 0.16 + capPivotOffsetY, 0.55),
    ]);
    const cordGeo = new THREE.TubeGeometry(cordCurve, lowSpec ? 14 : 32, 0.024, lowSpec ? 6 : 10, false);
    geometries.push(cordGeo);
    const cordMesh = new THREE.Mesh(cordGeo, goldCordMat);
    if (!lowSpec) cordMesh.castShadow = true;
    capGroup.add(cordMesh);

    const tasselPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.088, 0.0),
      new THREE.Vector2(0.072, 0.16),
      new THREE.Vector2(0.044, 0.25),
      new THREE.Vector2(0.056, 0.285),
      new THREE.Vector2(0.036, 0.315),
      new THREE.Vector2(0.0, 0.32),
    ];
    const tasselGeo = new THREE.LatheGeometry(tasselPoints, lowSpec ? 10 : 24);
    geometries.push(tasselGeo);
    const tasselMesh = new THREE.Mesh(tasselGeo, goldTasselMat);
    tasselMesh.position.set(0.72, -0.14 + capPivotOffsetY, 0.55);
    if (!lowSpec) tasselMesh.castShadow = true;
    capGroup.add(tasselMesh);

    // Circular NoteBase logo + wordmark badge flush on the underside (-Y) of the graduation cap
    const capBottomTex = createCapBottomTexture(maxAnisotropy, lowSpec);
    textures.push(capBottomTex.texture);
    const capBottomMat = createSurfaceMat({
      map: capBottomTex.texture,
      transparent: true,
      roughness: 0.42,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    materials.push(capBottomMat);

    const capBottomGeo = new THREE.CircleGeometry(0.6, lowSpec ? 20 : 48);
    capBottomGeo.rotateX(Math.PI / 2);
    geometries.push(capBottomGeo);
    const capBottomMesh = new THREE.Mesh(capBottomGeo, capBottomMat);
    capBottomMesh.position.set(0, capPivotOffsetY - 0.003, 0);
    capGroup.add(capBottomMesh);

    const capHitGeo = new THREE.BoxGeometry(2.05, 0.92, 2.05);
    geometries.push(capHitGeo);
    const capHitMesh = new THREE.Mesh(capHitGeo, invisibleHitMat);
    capHitMesh.position.set(0, 0.36 + capPivotOffsetY, 0);
    capHitMesh.userData.pieceId = 'cap';
    capGroup.add(capHitMesh);
    hitMeshes.push(capHitMesh);

    stackGroup.add(capGroup);

    pieces.push({
      id: 'cap',
      group: capGroup,
      hitMesh: capHitMesh,
      restPos: new THREE.Vector3(0.04, 1.206 - capPivotOffsetY, 0.04),
      explodePos: new THREE.Vector3(-0.04, 2.42 - capPivotOffsetY, 0.1),
      explodeQuat: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(-0.08, 0.28, 0.07, 'YXZ'),
      ),
      launchPos: new THREE.Vector3(0.12, 5.1 - capPivotOffsetY, 0.55),
      launchArc: new THREE.Vector3(-0.18, 0.25, 0.35),
      launchQuat: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(-0.26, 2.15, 0.16, 'YXZ'),
      ),
      curQuat: new THREE.Quaternion(),
      tgtUserQuat: new THREE.Quaternion(),
      velX: 0,
      velY: 0,
      velZ: 0,
      curPos: new THREE.Vector3(0.04, 1.206 - capPivotOffsetY, 0.04),
      curScale: 1,
      launchDelay: 1.26,
      launchDuration: 1.52,
      assembleProgress: 0,
    });

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const sim = simRef.current;

    const parkForLaunch = () => {
      shadowPlaneMat.opacity = 0;
      pieces.forEach((p) => {
        p.assembleProgress = 0;
        p.curPos.copy(p.launchPos);
        p.curQuat.copy(p.launchQuat);
        p.curScale = 0.25;
        p.group.position.copy(p.curPos);
        p.group.quaternion.copy(p.curQuat);
        p.group.scale.setScalar(p.curScale);
        p.group.visible = false;
      });
    };

    if (!lowSpec) {
      renderer.compile(scene, camera);
    }

    if (!launchReadyRef.current) {
      sim.launchActive = false;
      sim.scatterTarget = 0;
      parkForLaunch();
    } else if (lowSpec && !scrollScrub) {
      // On mobile / low-spec devices, mount straight into the assembled 3D hero pose so startup never burns CPU
      sim.launchActive = false;
      sim.scatterTarget = 1;
      shadowPlaneMat.opacity = 0.7;
      pieces.forEach((p) => {
        p.assembleProgress = 1;
        p.curPos.copy(p.restPos);
        p.curQuat.copy(IDENTITY_QUAT);
        p.curScale = 1;
        p.group.position.copy(p.restPos);
        p.group.quaternion.copy(IDENTITY_QUAT);
        p.group.scale.setScalar(1);
        p.group.visible = true;
      });
    } else {
      sim.launchActive = true;
      sim.scatterTarget = 1;
      sim.launchStartTime = performance.now() + 40;
      parkForLaunch();
    }

    sim.triggerLaunch = () => {
      sim.scatterTarget = 1;
      sim.launchActive = true;
      sim.launchStartTime = performance.now() + 50;
      sim.requestRender();
    };

    sim.triggerScatter = () => {
      sim.dragging = false;
      sim.selectedId = null;
      sim.exploded = false;
      sim.scatterTarget = 0;
      sim.launchActive = true;
      sim.launchStartTime = performance.now();
      sim.requestRender();
    };

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastRenderedHidden = false;
    let lastScrubP = -1;
    sim.applyScrollScrub = (scrollP: number) => {
      const clamped = prefersReducedMotion ? 1 : clamp01(scrollP);
      const hidden = clamped <= 0.002;
      if (hidden && lastRenderedHidden) return;
      if (Math.abs(clamped - lastScrubP) < 0.0008) return;
      lastScrubP = clamped;
      lastRenderedHidden = hidden;
      sim.scrollProgress = clamped;
      sim.launchActive = false;

      if (fadeWrapRef.current) {
        // Stay 100% crisp while Graduation Cap & 4 books visibly peel apart across the first 68% of scroll
        fadeWrapRef.current.style.opacity = clamp01(clamped / 0.32).toFixed(3);
      }

      if (clamped < 0.985) {
        sim.selectedId = null;
        sim.exploded = false;
        sim.scatterTarget = clamped > 0.01 ? 1 : 0;

        for (let i = 0; i < pieces.length; i += 1) {
          const p = pieces[i];
          // Top Graduation Cap peels off first on scroll-down, bottom Notes book last
          const normOrder = clamp01(p.launchDelay / 1.28);
          const staggerSpan = 0.32;
          const offset = normOrder * staggerSpan;
          const raw = clamp01((clamped - offset) / (1 - staggerSpan));
          p.assembleProgress = raw;

          if (raw <= 0.002) {
            p.group.visible = false;
            continue;
          }

          p.group.visible = true;
          const e = 1 - Math.pow(1 - raw, 4);
          const arc = Math.sin(Math.PI * e);

          p.curPos.set(
            THREE.MathUtils.lerp(p.launchPos.x, p.restPos.x, e) + p.launchArc.x * arc,
            THREE.MathUtils.lerp(p.launchPos.y, p.restPos.y, e) + p.launchArc.y * arc,
            THREE.MathUtils.lerp(p.launchPos.z, p.restPos.z, e) + p.launchArc.z * arc,
          );
          p.curQuat.copy(p.launchQuat).slerp(IDENTITY_QUAT, e);
          p.curScale = THREE.MathUtils.lerp(0.32, 1, Math.min(e * 1.15, 1));

          p.group.position.copy(p.curPos);
          p.group.quaternion.copy(p.curQuat);
          p.group.scale.setScalar(raw >= 0.999 ? 1 : p.curScale);
        }
      } else {
        sim.scatterTarget = 1;
        for (let i = 0; i < pieces.length; i += 1) {
          const p = pieces[i];
          if (p.assembleProgress < 1) {
            p.assembleProgress = 1;
            p.group.visible = true;
            p.curPos.copy(p.restPos);
            p.curQuat.copy(IDENTITY_QUAT);
            p.curScale = 1;
            p.group.position.copy(p.restPos);
            p.group.quaternion.copy(IDENTITY_QUAT);
            p.group.scale.setScalar(1);
          }
        }
      }

      sim.requestRender();
    };

    // Screen-space world quaternion rotation for the entire 3D stack (zero gimbal lock, true 360° all axes)
    sim.rotateStack = (dx: number, dy: number, dz = 0) => {
      if (Math.abs(dx) > 0.0001) {
        _qYaw.setFromAxisAngle(WORLD_Y, dx);
        sim.tgtStackQuat.premultiply(_qYaw);
      }
      if (Math.abs(dy) > 0.0001) {
        _qPitch.setFromAxisAngle(WORLD_X, dy);
        sim.tgtStackQuat.premultiply(_qPitch);
      }
      if (Math.abs(dz) > 0.0001) {
        _qRoll.setFromAxisAngle(WORLD_Z, dz);
        sim.tgtStackQuat.premultiply(_qRoll);
      }
      sim.tgtStackQuat.normalize();
      sim.requestRender();
    };

    // Screen-space world quaternion rotation for an individual piece (always aligns with hand direction regardless of stack angle!)
    sim.rotatePiece = (pieceId: PieceId, dx: number, dy: number, dz = 0) => {
      const target = pieces.find((p) => p.id === pieceId);
      if (!target) return;

      _invStackQuat.copy(sim.curStackQuat).invert();

      if (Math.abs(dx) > 0.0001) {
        _localAxisY.copy(WORLD_Y).applyQuaternion(_invStackQuat).normalize();
        _qYaw.setFromAxisAngle(_localAxisY, dx);
        target.tgtUserQuat.premultiply(_qYaw);
      }
      if (Math.abs(dy) > 0.0001) {
        _localAxisX.copy(WORLD_X).applyQuaternion(_invStackQuat).normalize();
        _qPitch.setFromAxisAngle(_localAxisX, dy);
        target.tgtUserQuat.premultiply(_qPitch);
      }
      if (Math.abs(dz) > 0.0001) {
        _localAxisZ.copy(WORLD_Z).applyQuaternion(_invStackQuat).normalize();
        _qRoll.setFromAxisAngle(_localAxisZ, dz);
        target.tgtUserQuat.premultiply(_qRoll);
      }
      target.tgtUserQuat.normalize();
      sim.requestRender();
    };

    sim.togglePiece = (id: PieceId | null) => {
      const next = sim.selectedId === id ? null : id;
      sim.selectedId = next;
      // Clear inertia when selecting/deselecting
      pieces.forEach((p) => {
        if (p.id !== next) {
          p.velX = 0;
          p.velY = 0;
          p.velZ = 0;
        }
      });
      sim.requestRender();
    };

    sim.glideHome = (durationSec = 1.35) => {
      sim.stackGlideActive = true;
      sim.stackGlideStart = performance.now();
      sim.stackGlideDuration = durationSec;
      sim.stackGlideFrom.copy(sim.curStackQuat);
      sim.tgtStackQuat.copy(HERO_STACK_QUAT);
      sim.stackVelX = 0;
      sim.stackVelY = 0;
      sim.stackVelZ = 0;
      pieces.forEach((p) => {
        p.tgtUserQuat.copy(IDENTITY_QUAT);
        p.velX = 0;
        p.velY = 0;
        p.velZ = 0;
      });
      sim.requestRender();
    };

    sim.toggleExplodeOrReset = () => {
      if (sim.exploded || sim.selectedId !== null) {
        sim.exploded = false;
        sim.selectedId = null;
        sim.glideHome(1.25);
      } else {
        sim.exploded = true;
        sim.selectedId = null;
        sim.requestRender();
      }
    };

    sim.raycastPiece = (clientX: number, clientY: number): PieceId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.pieceId as PieceId) ?? null;
      }
      return null;
    };

    const updateSize = () => {
      const w = Math.max(mount.clientWidth, 1);
      const h = Math.max(mount.clientHeight, 1);
      const stageH = Math.max(stageRef.current?.clientHeight || h, 1);
      const stageW = Math.max(stageRef.current?.clientWidth || w, 1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Scale distance cleanly by bleed ratio & container width so books fit even inside narrow phone screens
      const baseDist =
        stageW < 280
          ? 15.2
          : stageW < 380
            ? 13.0
            : stageW < 460
              ? 12.1
              : 11.4;
      const bleedScale = h / stageH;
      camera.position.set(0, 0.25, baseDist * bleedScale);
      camera.lookAt(0, 0.1, 0);
      camera.updateProjectionMatrix();
      sim.requestRender();
    };

    // 7. On-Demand Damped Quaternion Render Loop with Inertia & Software-WebGL Pacing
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

    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
    const easeOutQuint = (t: number) => 1 - Math.pow(1 - t, 5);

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
        const lambda = 12;
        const slerpAlpha = 1 - Math.exp(-lambda * dt);
        const pieceReturnAlpha = 1 - Math.exp(-(sim.dragging ? 14 : 4.2) * dt);
        const inertiaDecay = Math.exp(-5.5 * dt);

        if (sim.stackGlideActive) {
          const elapsed = (now - sim.stackGlideStart) / 1000;
          const progress = Math.min(Math.max(elapsed / sim.stackGlideDuration, 0), 1);
          const eased = easeOutCubic(progress);
          sim.curStackQuat.copy(sim.stackGlideFrom).slerp(HERO_STACK_QUAT, eased);
          stackGroup.quaternion.copy(sim.curStackQuat);
          if (progress >= 1) {
            sim.curStackQuat.copy(HERO_STACK_QUAT);
            sim.tgtStackQuat.copy(HERO_STACK_QUAT);
            sim.stackGlideActive = false;
          } else {
            needsMore = true;
          }
        } else {
          // Smooth spherical interpolation (SLERP) during active drag
          sim.curStackQuat.slerp(sim.tgtStackQuat, slerpAlpha);
          stackGroup.quaternion.copy(sim.curStackQuat);

          const stackAngleDiff = sim.curStackQuat.angleTo(sim.tgtStackQuat);
          if (stackAngleDiff > 0.0012 || sim.dragging) {
            needsMore = true;
          } else {
            sim.curStackQuat.copy(sim.tgtStackQuat);
          }
        }

        // Bidirectional 4-sides launch arrival & reverse top-to-bottom scatter vs interactive manipulation
        if (sim.launchActive) {
          const elapsed = (now - sim.launchStartTime) / 1000;
          let allSettled = true;

          for (let i = 0; i < pieces.length; i += 1) {
            const p = pieces[i];
            const effectiveDelay =
              sim.scatterTarget === 1
                ? p.launchDelay
                : Math.max(0, (1.28 - p.launchDelay) * 0.2);
            const localT = elapsed - effectiveDelay;

            if (localT > 0) {
              if (sim.scatterTarget === 1) {
                p.assembleProgress = Math.min(1, p.assembleProgress + dt / p.launchDuration);
              } else {
                p.assembleProgress = Math.max(0, p.assembleProgress - dt / 0.64);
              }
            }

            if (p.assembleProgress <= 0.002) {
              p.group.visible = false;
              if (sim.scatterTarget === 1) allSettled = false;
              continue;
            }

            p.group.visible = true;
            const raw = p.assembleProgress;
            const e = easeOutQuint(raw);
            const arc = Math.sin(Math.PI * e);

            p.curPos.set(
              THREE.MathUtils.lerp(p.launchPos.x, p.restPos.x, e) + p.launchArc.x * arc,
              THREE.MathUtils.lerp(p.launchPos.y, p.restPos.y, e) + p.launchArc.y * arc,
              THREE.MathUtils.lerp(p.launchPos.z, p.restPos.z, e) + p.launchArc.z * arc,
            );
            p.curQuat.copy(p.launchQuat).slerp(IDENTITY_QUAT, e);
            p.curScale = THREE.MathUtils.lerp(0.32, 1, Math.min(e * 1.15, 1));

            p.group.position.copy(p.curPos);
            p.group.quaternion.copy(p.curQuat);
            p.group.scale.setScalar(raw >= 1 ? 1 : p.curScale);

            if ((sim.scatterTarget === 1 && raw < 1) || (sim.scatterTarget === 0 && raw > 0.002)) {
              allSettled = false;
            } else if (sim.scatterTarget === 1) {
              p.curPos.copy(p.restPos);
              p.curQuat.copy(IDENTITY_QUAT);
              p.curScale = 1;
              p.group.position.copy(p.restPos);
              p.group.quaternion.copy(IDENTITY_QUAT);
              p.group.scale.setScalar(1);
            }
          }

          if (allSettled) {
            if (sim.scatterTarget === 1) {
              sim.launchActive = false;
            }
          } else {
            needsMore = true;
          }
        } else if (sim.scatterTarget === 1 && (!scrollScrub || sim.scrollProgress >= 0.985)) {
          const hasSelection = sim.selectedId !== null;
          const selectedIdx = pieces.findIndex((p) => p.id === sim.selectedId);

          // Pull direction always moves toward the viewer camera in local stack coordinates
          _invStackQuat.copy(sim.curStackQuat).invert();
          _pullDirLocal.copy(_cameraForward).applyQuaternion(_invStackQuat).normalize();

          for (let i = 0; i < pieces.length; i += 1) {
            const p = pieces[i];
            p.group.visible = true;

            const isSelected = p.id === sim.selectedId;
            const isHovered = p.id === sim.hoveredId && !isSelected;

            // Apply inertial coasting on individual piece after flicking
            if (
              !sim.dragging &&
              (isSelected || sim.exploded) &&
              (Math.abs(p.velX) > 0.0004 ||
                Math.abs(p.velY) > 0.0004 ||
                Math.abs(p.velZ) > 0.0004)
            ) {
              sim.rotatePiece(p.id, p.velX * dt * 60, p.velY * dt * 60, p.velZ * dt * 60);
              p.velX *= inertiaDecay;
              p.velY *= inertiaDecay;
              p.velZ *= inertiaDecay;
              needsMore = true;
            } else if (!sim.dragging) {
              p.velX = 0;
              p.velY = 0;
              p.velZ = 0;
            }

            let tgtX = sim.exploded ? p.explodePos.x : p.restPos.x;
            let tgtY = sim.exploded ? p.explodePos.y : p.restPos.y;
            let tgtZ = sim.exploded ? p.explodePos.z : p.restPos.z;
            let tgtScale = 1.0;

            if (isSelected) {
              // Slide the selected piece smoothly out toward the viewer for unobstructed 360° spin
              tgtX = p.restPos.x + _pullDirLocal.x * 1.65;
              tgtY = p.restPos.y * 0.8 + _pullDirLocal.y * 1.65;
              tgtZ = p.restPos.z + _pullDirLocal.z * 1.65;
              tgtScale = 1.08;
            } else if (hasSelection) {
              // Gently spread the rest of the stack backward & apart to showcase the pulled-out piece
              const spreadY = selectedIdx >= 0 ? (i < selectedIdx ? 0.24 : -0.24) : 0;
              tgtX -= _pullDirLocal.x * 0.42;
              tgtY += (p.id === 'cap' ? 0.3 : spreadY) - _pullDirLocal.y * 0.42;
              tgtZ -= _pullDirLocal.z * 0.42;
              tgtScale = 0.94;
            } else if (isHovered) {
              // Subtle tactile hover pull-out preview
              tgtX += _pullDirLocal.x * 0.24;
              tgtY += (p.id === 'cap' ? 0.14 : 0.03) + _pullDirLocal.y * 0.24;
              tgtZ += _pullDirLocal.z * 0.24;
              tgtScale = 1.03;
            }

            // Auto-straighten pieces cleanly when stacked back together
            if (!isSelected && !sim.exploded) {
              p.tgtUserQuat.slerp(IDENTITY_QUAT, slerpAlpha);
              if (p.tgtUserQuat.angleTo(IDENTITY_QUAT) < 0.002) {
                p.tgtUserQuat.copy(IDENTITY_QUAT);
              } else {
                needsMore = true;
              }
            }

            // Target piece orientation = explode tilt (when exploded) * individual user spin
            if (sim.exploded && !isSelected) {
              _qTarget.copy(p.tgtUserQuat).multiply(p.explodeQuat);
            } else {
              _qTarget.copy(p.tgtUserQuat);
            }

            p.curPos.x = THREE.MathUtils.damp(p.curPos.x, tgtX, lambda, dt);
            p.curPos.y = THREE.MathUtils.damp(p.curPos.y, tgtY, lambda, dt);
            p.curPos.z = THREE.MathUtils.damp(p.curPos.z, tgtZ, lambda, dt);
            p.curQuat.slerp(_qTarget, pieceReturnAlpha);
            p.curScale = THREE.MathUtils.damp(p.curScale, tgtScale, lambda, dt);

            p.group.position.copy(p.curPos);
            p.group.quaternion.copy(p.curQuat);
            p.group.scale.setScalar(p.curScale);

            const posDiff =
              Math.abs(p.curPos.x - tgtX) +
              Math.abs(p.curPos.y - tgtY) +
              Math.abs(p.curPos.z - tgtZ) +
              Math.abs(p.curScale - tgtScale);
            const quatDiff = p.curQuat.angleTo(_qTarget);

            if (posDiff > 0.002 || quatDiff > 0.0015) {
              needsMore = true;
            } else {
              p.curQuat.copy(_qTarget);
            }
          }
        }

        const avgAssemble =
          pieces.reduce((acc, p) => acc + p.assembleProgress, 0) / Math.max(pieces.length, 1);
        const shadowTgtOpacity = sim.launchActive
          ? avgAssemble * 0.7
          : sim.scatterTarget === 0
            ? 0
            : sim.exploded || sim.selectedId
              ? 0.42
              : 0.7;
        shadowPlaneMat.opacity = THREE.MathUtils.damp(
          shadowPlaneMat.opacity,
          shadowTgtOpacity,
          8,
          dt,
        );
        if (Math.abs(shadowPlaneMat.opacity - shadowTgtOpacity) > 0.004) {
          needsMore = true;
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

    sim.requestRender = requestRender;

    // Load the real NoteBase icon once and stamp it onto all 4 books and the graduation cap underside
    const logoImg = new Image();
    logoImg.onload = () => {
      if (disposed) return;
      bottomLightTex.redraw(logoImg);
      bottomPurpleTex.redraw(logoImg);
      capBottomTex.redraw(logoImg);
      sim.requestRender();
    };
    logoImg.src = NOTEBASE_CONFIG.logoPath;

    // Attach flick-velocity setter onto sim closure
    const setPieceVelocity = (id: PieceId, vx: number, vy: number, vz: number) => {
      const target = pieces.find((p) => p.id === id);
      if (!target) return;
      target.velX = vx;
      target.velY = vy;
      target.velZ = vz;
    };
    (sim as typeof sim & { setPieceVelocity?: typeof setPieceVelocity }).setPieceVelocity =
      setPieceVelocity;

    updateSize();
    if (scrollScrub) {
      sim.launchActive = false;
      sim.applyScrollScrub(sim.scrollProgress);
    }

    const resizeObserver = new ResizeObserver(() => updateSize());
    resizeObserver.observe(mount);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      sim.requestRender = () => {};
      sim.triggerLaunch = () => {};
      sim.triggerScatter = () => {};
      sim.applyScrollScrub = () => {};
      sim.glideHome = () => {};
      sim.rotateStack = () => {};
      sim.rotatePiece = () => {};
      sim.togglePiece = () => {};
      sim.toggleExplodeOrReset = () => {};
      sim.raycastPiece = () => null;
    };
  }, [scrollScrub, webglFallback]);

  useScrollScrubRef(
    outerRef,
    { isStage: true, enabled: scrollScrub && launchReady },
    (p) => {
      if (scrollScrub) {
        simRef.current.applyScrollScrub(p);
      }
    },
  );

  useEffect(() => {
    launchReadyRef.current = launchReady;
    if (scrollScrub) return;
    if (launchReady === prevLaunchReadyRef.current) return;
    prevLaunchReadyRef.current = launchReady;
    if (launchReady) {
      simRef.current.triggerLaunch();
    } else {
      simRef.current.triggerScatter();
    }
  }, [launchReady, scrollScrub]);

  // Direct-Manipulation 3-Axis 360° Pointer & Multi-Touch Handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic or unsupported pointers
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const sim = simRef.current;
    const hitId = sim.raycastPiece(e.clientX, e.clientY);

    // Cancel any active return glide immediately when grabbing so manual drag feels 1:1
    sim.stackGlideActive = false;
    sim.tgtStackQuat.copy(sim.curStackQuat);
    sim.stackVelX = 0;
    sim.stackVelY = 0;
    sim.stackVelZ = 0;

    if (pointersRef.current.size === 1) {
      let mode: 'stack' | 'piece' = 'stack';
      let targetPiece: PieceId | null = null;
      if (sim.selectedId) {
        mode = 'piece';
        targetPiece = sim.selectedId;
      } else if (sim.exploded && hitId) {
        mode = 'piece';
        targetPiece = hitId;
      }

      sim.dragging = true;
      sim.dragMode = mode;
      sim.dragPieceId = targetPiece;
      setIsDragging(true);

      gestureRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: false,
        hitId,
        shift: e.shiftKey || e.button === 2,
        prevTwoAngle: null,
        prevTwoMid: null,
        lastMoveTime: performance.now(),
      };
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      gestureRef.current.prevTwoAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      gestureRef.current.prevTwoMid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      gestureRef.current.moved = true;
    }

    sim.requestRender();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const sim = simRef.current as typeof simRef.current & {
      setPieceVelocity?: (id: PieceId, vx: number, vy: number, vz: number) => void;
    };

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = gestureRef.current;
      const now = performance.now();

      // Two-finger touch: twist rotates Z 360°, pan rotates X & Y 360°
      if (pointersRef.current.size >= 2) {
        const [p1, p2] = Array.from(pointersRef.current.values());
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
        let dRoll = 0;
        let dYaw = 0;
        let dPitch = 0;

        if (g.prevTwoAngle !== null) {
          let deltaAngle = angle - g.prevTwoAngle;
          if (deltaAngle > Math.PI) deltaAngle -= Math.PI * 2;
          if (deltaAngle < -Math.PI) deltaAngle += Math.PI * 2;
          dRoll = -deltaAngle;
        }
        if (g.prevTwoMid !== null) {
          dYaw = (mid.x - g.prevTwoMid.x) * 0.013;
          dPitch = (mid.y - g.prevTwoMid.y) * 0.013;
        }

        if (sim.dragMode === 'piece' && sim.dragPieceId) {
          sim.rotatePiece(sim.dragPieceId, dYaw, dPitch, dRoll);
        } else {
          sim.rotateStack(dYaw, dPitch, dRoll);
        }

        g.prevTwoAngle = angle;
        g.prevTwoMid = mid;
        g.lastMoveTime = now;
        return;
      }

      const dx = e.clientX - g.lastX;
      const dy = e.clientY - g.lastY;
      const totalDist = Math.hypot(e.clientX - g.startX, e.clientY - g.startY);
      if (totalDist > 6) g.moved = true;

      const forceZ = e.shiftKey || g.shift;
      const rotYaw = forceZ ? 0 : dx * 0.0135;
      const rotPitch = forceZ ? 0 : dy * 0.0135;
      const rotRoll = forceZ ? -dx * 0.015 : 0;

      if (sim.dragMode === 'piece' && sim.dragPieceId) {
        sim.rotatePiece(sim.dragPieceId, rotYaw, rotPitch, rotRoll);
        sim.setPieceVelocity?.(
          sim.dragPieceId,
          THREE.MathUtils.clamp(rotYaw, -0.18, 0.18),
          THREE.MathUtils.clamp(rotPitch, -0.18, 0.18),
          THREE.MathUtils.clamp(rotRoll, -0.18, 0.18),
        );
      } else {
        sim.rotateStack(rotYaw, rotPitch, rotRoll);
        sim.stackVelX = THREE.MathUtils.clamp(rotYaw, -0.18, 0.18);
        sim.stackVelY = THREE.MathUtils.clamp(rotPitch, -0.18, 0.18);
        sim.stackVelZ = THREE.MathUtils.clamp(rotRoll, -0.18, 0.18);
      }

      g.lastX = e.clientX;
      g.lastY = e.clientY;
      g.lastMoveTime = now;
      return;
    }

    // Throttled hover raycast (20fps max)
    const now = performance.now();
    if (now - lastHoverCheckRef.current < 48) return;
    lastHoverCheckRef.current = now;

    const hitId = sim.raycastPiece(e.clientX, e.clientY);
    if (hitId !== sim.hoveredId) {
      sim.hoveredId = hitId;
      setHoveredPiece(hitId);
      sim.requestRender();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
    }
    const sim = simRef.current as typeof simRef.current & {
      setPieceVelocity?: (id: PieceId, vx: number, vy: number, vz: number) => void;
    };

    if (pointersRef.current.size === 0) {
      const g = gestureRef.current;
      sim.dragging = false;
      setIsDragging(false);

      sim.stackVelX = 0;
      sim.stackVelY = 0;
      sim.stackVelZ = 0;
      if (sim.dragPieceId) {
        sim.setPieceVelocity?.(sim.dragPieceId, 0, 0, 0);
      }

      if (g.moved) {
        // After rotating and releasing press, smoothly glide back to proper resting orientation
        sim.glideHome(1.35);
      } else {
        // Single tap / click without drag -> pull out individual book/cap; double-tap -> separate all / stack back
        const now = performance.now();
        if (now - lastTapTimeRef.current < 290) {
          lastTapTimeRef.current = 0;
          sim.toggleExplodeOrReset();
        } else {
          lastTapTimeRef.current = now;
          if (g.hitId) {
            sim.togglePiece(g.hitId);
          } else if (sim.selectedId) {
            sim.togglePiece(null);
          }
        }
      }

      sim.requestRender();
    } else if (pointersRef.current.size === 1) {
      const [remaining] = Array.from(pointersRef.current.values());
      gestureRef.current.lastX = remaining.x;
      gestureRef.current.lastY = remaining.y;
      gestureRef.current.prevTwoAngle = null;
      gestureRef.current.prevTwoMid = null;
    }
  };

  const handlePointerLeave = () => {
    if (simRef.current.hoveredId !== null) {
      simRef.current.hoveredId = null;
      setHoveredPiece(null);
      simRef.current.requestRender();
    }
  };

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || webglFallback) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.shiftKey && Math.abs(e.deltaX) < 1) return;
      e.preventDefault();
      const sim = simRef.current;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (sim.selectedId) {
        sim.rotatePiece(sim.selectedId, 0, 0, -delta * 0.004);
      } else {
        sim.rotateStack(0, 0, -delta * 0.004);
      }
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [webglFallback, scrollScrub]);

  const cursorClass = isDragging
    ? 'cursor-grabbing'
    : hoveredPiece
      ? 'cursor-pointer'
      : 'cursor-grab';

  if (variant === 'phone') {
    return (
      <motion.div
        ref={outerRef}
        initial={{ opacity: 0 }}
        animate={launchReady ? { opacity: 1 } : { opacity: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute inset-0 z-20 flex flex-col bg-gradient-to-b from-[#F4F0FF] via-[#FCFBFF] to-[#EEF2FF] select-none overflow-hidden"
      >
        {/* Top Bar inside Phone */}
        {onBack ? (
          <div className="relative z-20 flex items-center justify-between px-3.5 pt-2.5 pb-1">
            <button
              type="button"
              onClick={onBack}
              onPointerDown={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 border border-slate-200/80 shadow-xs hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3 w-3" />
              Back
            </button>
            <span className="font-display text-xs font-extrabold tracking-tight text-[#0F172A]">
              {NOTEBASE_CONFIG.appName}
            </span>
          </div>
        ) : (
          <div className="relative z-20 flex items-center justify-center gap-2 px-3 pt-2.5 pb-0.5">
            <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0F172A]">
              {NOTEBASE_CONFIG.appName}
            </span>
            <span className="rounded-full bg-[#EDE9FE] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#5B21B6]">
              Study Hub
            </span>
          </div>
        )}

        {/* Interactive 3D Books & Graduation Cap Stage inside Phone */}
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          onContextMenu={(e) => e.preventDefault()}
          className={`relative flex-1 min-h-0 w-full touch-pan-y overflow-visible ${cursorClass}`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-44 w-44 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(221,214,254,0.65) 0%, transparent 72%)',
            }}
          />
          {webglFallback ? (
            <div className="relative z-10 flex h-full w-full flex-col justify-center gap-2 px-5">
              {BOOK_SPECS.map((spec) => (
                <div
                  key={spec.id}
                  className={`rounded-xl px-4 py-2.5 font-display text-sm font-extrabold tracking-tight shadow-xs border ${
                    spec.isPurple
                      ? 'bg-[#5B21B6] text-white border-[#431591]'
                      : 'bg-[#F1EDFF] text-[#1E1B4B] border-[#C4B5FD]'
                  }`}
                >
                  {spec.label}
                </div>
              ))}
            </div>
          ) : (
            <div ref={mountRef} className="pointer-events-none absolute inset-0" />
          )}
        </div>

        {/* Bottom Live App & Portal Actions */}
        {onLoadLive && (
          <div className="relative z-20 flex flex-col gap-1.5 px-3.5 pb-2.5 pt-1">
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

  if (webglFallback) {
    return (
      <div
        ref={outerRef}
        className="relative w-full max-w-[360px] mx-auto py-6 flex flex-col gap-3 select-none"
        aria-label="NoteBase Study Materials Stack"
      >
        {BOOK_SPECS.map((spec) => (
          <div
            key={spec.id}
            className={`rounded-2xl px-6 py-4 font-display text-lg font-extrabold tracking-tight shadow-sm border ${
              spec.isPurple
                ? 'bg-[#5B21B6] text-white border-[#431591]'
                : 'bg-[#F1EDFF] text-[#1E1B4B] border-[#C4B5FD]'
            }`}
          >
            {spec.label}
          </div>
        ))}
      </div>
    );
  }

  if (scrollScrub) {
    return (
      <div
        ref={outerRef}
        className="relative w-full max-w-[480px] flex items-center justify-center select-none overflow-visible"
      >
        <div
          ref={fadeWrapRef}
          className="relative w-full flex items-center justify-center opacity-0 overflow-visible"
        >
          {/* Subtle radial lavender studio glow behind the 3D book stack */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-96 w-96 rounded-full"
            style={{
              background: 'radial-gradient(circle, var(--nb-aura-1) 0%, transparent 70%)',
            }}
          />

          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerLeave}
            onContextMenu={(e) => e.preventDefault()}
            className={`relative z-10 w-[88%] sm:w-full mx-auto h-[350px] sm:h-[480px] touch-pan-y overflow-visible ${cursorClass}`}
          >
            <div
              ref={mountRef}
              className="pointer-events-none absolute -inset-8 sm:-inset-16"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      ref={outerRef}
      initial={{ opacity: 0 }}
      animate={launchReady ? { opacity: 1 } : { opacity: 0 }}
      transition={{
        duration: launchReady ? 0.24 : 0.34,
        delay: launchReady ? 0.04 : 0.42,
        ease: 'easeOut',
      }}
      className="relative w-full max-w-[480px] flex items-center justify-center select-none overflow-visible"
    >
      {/* Subtle radial lavender studio glow behind the 3D book stack */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-80 w-80 rounded-full bg-[#DDD6FE]/45 blur-3xl"
      />

      {/* Clean, Full-Height Unobstructed Interactive 3D Stage with mobile side scroll gutters & invisible bleed for 4-sides flying books */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative z-10 w-[88%] sm:w-full mx-auto h-[350px] sm:h-[480px] touch-pan-y overflow-visible ${cursorClass}`}
      >
        <div
          ref={mountRef}
          className="pointer-events-none absolute -inset-8 sm:-inset-16"
        />
      </div>
    </motion.div>
  );
}
