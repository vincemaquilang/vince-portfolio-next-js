'use client';

import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { LAYERS, SCENES } from './storyData';
import { drawScreen } from './screen';
import AICore from './AICore';

// The laptop for the "From blank file to production" scroll story. DevStory owns the
// scroll; this reads `state.p` (0..1, smoothed) every frame and poses everything from it.
// World units: roughly 1 = 10 cm. The base sits on y = 0, the screen faces +z.

const N = SCENES.length;
const DEG = Math.PI / 180;

const BASE = { w: 3.0, h: 0.08, d: 2.1 };
const LID = { w: 3.0, h: 2.0, t: 0.035 };
const SCREEN = { w: 2.72, h: 1.7, y: 1.04 };
const HINGE = new THREE.Vector3(0, BASE.h, -BASE.d / 2 + 0.03);
const OPEN = 105 * DEG;
const CLOSED = 1.2 * DEG;
const TEX = { w: 1600, h: 1000 };
const CORE_HOVER = [1.05, 1.62, 0.35]; // where the AI core hovers, beside the screen
const HDRI = '/story/studio_small_09_1k.hdr'; // Poly Haven, CC0

RectAreaLightUniformsLib.init(); // the screen lights the keyboard

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};

// ------------------------------------------------------------------ camera path

// Pose at the middle of each scene (desktop framing). rotY turns the laptop itself.
const POSES = [
  { pos: [0, 3.0, 8.2], target: [0, 0.75, -0.4], fov: 30, rotY: 0 }, // blank: whole laptop
  { pos: [1.45, 1.98, 5.95], target: [0, 1.0, -1.2], fov: 30, rotY: 0 }, // code: on the screen
  { pos: [6.8, 3.3, 6.3], target: [0.6, 1.15, -0.4], fov: 32, rotY: 0 }, // layers: from the side
  { pos: [-3.7, 2.4, 6.55], target: [0, 0.9, -0.7], fov: 30, rotY: 0.1 }, // ship
  { pos: [0, 2.27, 7.7], target: [0, 0.95, -0.6], fov: 30, rotY: -0.38 }, // ai: the laptop turns
  { pos: [0, 1.67, 5.75], target: [0, 1.0, -1.1], fov: 30, rotY: 0 }, // work: front, screen big
  { pos: [0, 1.5, 5.5], target: [0, 1.05, -1.25], fov: 30, rotY: 0 }, // hello: lining up
];
const START = { pos: [0, 3.7, 9.0], target: [0, 0.5, -0.1], fov: 30, rotY: 0.35 };

// Where the camera ends: square in front of the screen, close enough that it fills the view
function intoScreenPose(aspect, center, normal) {
  const fov = 30;
  const half = Math.tan((fov / 2) * DEG);
  const fitH = SCREEN.h / 2 / half;
  const fitW = SCREEN.w / 2 / (half * aspect);
  const d = Math.min(fitH, fitW) * 0.96; // cover, slightly over-filled
  const pos = center.clone().addScaledVector(normal, d);
  return { pos: pos.toArray(), target: center.toArray(), fov, rotY: 0 };
}

function keyframes(aspect, end) {
  const k = [{ p: 0, ...START }];
  POSES.forEach((pose, i) => k.push({ p: (i + 0.5) / N, ...pose }));
  k.push({ p: 1, ...end });
  return k;
}

const vA = new THREE.Vector3();
const vB = new THREE.Vector3();

function sample(keys, p, out) {
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1].p) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const t = smooth(a.p, b.p, p);
  out.pos.copy(vA.fromArray(a.pos)).lerp(vB.fromArray(b.pos), t);
  out.target.copy(vA.fromArray(a.target)).lerp(vB.fromArray(b.target), t);
  out.fov = a.fov + (b.fov - a.fov) * t;
  out.rotY = a.rotY + (b.rotY - a.rotY) * t;
  return out;
}

// ------------------------------------------------------------------ materials

function useMaterials(clip) {
  return useMemo(() => {
    const c = [clip];
    return {
      // bead-blasted / brushed aluminium: anisotropy stretches highlights along the brush
      alu: new THREE.MeshPhysicalMaterial({
        color: '#b9bdc3',
        metalness: 1,
        roughness: 0.34,
        anisotropy: 0.55,
        anisotropyRotation: Math.PI / 2,
        clearcoat: 0.08,
        clearcoatRoughness: 0.5,
        clippingPlanes: c,
      }),
      port: new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.5, clippingPlanes: c }),
      lens: new THREE.MeshPhysicalMaterial({
        color: '#0b1420',
        roughness: 0.05,
        clearcoat: 1,
        clippingPlanes: c,
      }),
      aluDark: new THREE.MeshPhysicalMaterial({ color: '#6e737b', metalness: 1, roughness: 0.38, clippingPlanes: c }),
      key: new THREE.MeshPhysicalMaterial({
        color: '#1a1b1e',
        roughness: 0.62,
        metalness: 0,
        sheen: 0.25,
        sheenRoughness: 0.8,
        clippingPlanes: c,
      }),
      well: new THREE.MeshStandardMaterial({ color: '#0c0d0f', roughness: 0.7, clippingPlanes: c }),
      // glass trackpad with a satin finish (a mirror finish blows out under studio light)
      pad: new THREE.MeshPhysicalMaterial({ color: '#9da1a8', metalness: 0.55, roughness: 0.38, clippingPlanes: c }),
      bezel: new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.25, clippingPlanes: c }),
      wire: new THREE.LineBasicMaterial({ color: '#e2983d', transparent: true, opacity: 1 }),
      guide: new THREE.LineBasicMaterial({ color: '#f0c48c', transparent: true, opacity: 0.8 }),
      grid: new THREE.LineBasicMaterial({ color: '#e2983d', transparent: true, opacity: 0.05 }),
    };
  }, [clip]);
}

// How strongly each kind of screen lights the keyboard (dark editors glow a little,
// bright pages a lot)
const SCREEN_GLOW = { blank: 0.35, code: 0.55, app: 2.2, terminal: 0.45, ai: 0.7, browser: 2, hello: 2.2 };
const WHITE = new THREE.Color('#ffffff');
const COOL = new THREE.Color('#9db8ff');

function edges(geo) {
  return new THREE.EdgesGeometry(geo, 25);
}

// ------------------------------------------------------------------ keyboard

const KEY = { u: 0.17, d: 0.158, h: 0.026, gap: 0.026 };
const KB_Z0 = -0.78; // centre of the back (function) row
// widths in key units and what's printed on each key, one array per row, front row last
const ROWS = [
  Array(14).fill(1),
  Array(14).fill(1),
  [1.5, ...Array(12).fill(1), 1.5],
  [1.75, ...Array(11).fill(1), 2.25],
  [2.25, ...Array(10).fill(1), 2.75],
  [1, 1, 1, 1.25, 5.5, 1.25, 1, 1, 1],
];
const LABELS = [
  ['esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', '⏻'],
  ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'delete'],
  ['tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
  ['caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'return'],
  ['shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'shift'],
  ['fn', 'ctrl', 'alt', 'cmd', '', 'cmd', 'alt', '◀', '▶'],
];

// Key positions, shared by the keycaps and their printed legends
function keyLayout() {
  const total = 14 * KEY.u + 13 * KEY.gap;
  const keys = [];
  ROWS.forEach((row, r) => {
    const units = row.reduce((a, b) => a + b, 0);
    const scale = total / (units * KEY.u + (row.length - 1) * KEY.gap); // every row the same width
    let x = -total / 2;
    const d = r === 0 ? KEY.d * 0.62 : KEY.d;
    const z = KB_Z0 + r * (KEY.d + KEY.gap) + (r === 0 ? (KEY.d - d) / 2 : 0);
    row.forEach((w, i) => {
      const width = w * KEY.u * scale;
      keys.push({ x: x + width / 2, z, w: width - 0.004, d, label: LABELS[r][i], row: r });
      x += width + KEY.gap * scale;
    });
  });
  const zMin = Math.min(...keys.map((k) => k.z - k.d / 2));
  const zMax = Math.max(...keys.map((k) => k.z + k.d / 2));
  return { keys, total, zMin, zMax };
}

function legendTexture(layout) {
  const ppu = 700; // canvas pixels per world unit
  const W = Math.round(layout.total * ppu);
  const H = Math.round((layout.zMax - layout.zMin) * ppu);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  layout.keys.forEach((k) => {
    if (!k.label) return;
    const cx = (k.x + layout.total / 2) * ppu;
    const cy = (k.z - layout.zMin) * ppu;
    const word = k.label.length > 2;
    ctx.font = `${word ? 500 : 400} ${word ? 15 : k.row === 0 ? 15 : 22}px "Segoe UI", Arial, sans-serif`;
    if (word) {
      // modifier keys: small, bottom-left like real keycaps
      ctx.textAlign = 'left';
      ctx.fillText(k.label, cx - (k.w * ppu) / 2 + 12, cy + (k.d * ppu) / 2 - 18);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(k.label, cx, cy);
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function Keyboard({ mats, clip }) {
  const ref = useRef();
  const layout = useMemo(() => keyLayout(), []);
  const { geo, matrices } = useMemo(() => {
    const g = new RoundedBoxGeometry(1, KEY.h, 1, 2, 0.011);
    const m = layout.keys.map((k) =>
      new THREE.Matrix4().compose(
        new THREE.Vector3(k.x, BASE.h + KEY.h / 2 - 0.004, k.z),
        new THREE.Quaternion(),
        new THREE.Vector3(k.w, 1, k.d)
      )
    );
    return { geo: g, matrices: m };
  }, [layout]);
  const legendMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: legendTexture(layout),
        color: '#c4c8cf',
        roughness: 0.6,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        clippingPlanes: [clip],
      }),
    [layout, clip]
  );
  useEffect(() => {
    matrices.forEach((m, i) => ref.current.setMatrixAt(i, m));
    ref.current.instanceMatrix.needsUpdate = true;
  }, [matrices]);
  return (
    <>
      <instancedMesh ref={ref} args={[geo, mats.key, matrices.length]} castShadow />
      <mesh
        material={legendMat}
        position={[0, BASE.h + KEY.h - 0.004 + 0.0008, (layout.zMin + layout.zMax) / 2]}
        rotation-x={-Math.PI / 2}
        renderOrder={2}
      >
        <planeGeometry args={[layout.total, layout.zMax - layout.zMin]} />
      </mesh>
    </>
  );
}

// A polished "V" on the back of the lid
function logoAlpha() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#fff';
  ctx.font = '700 210px Poppins, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('V', 128, 138);
  return new THREE.CanvasTexture(c);
}

// ------------------------------------------------------------------ design sketch (scene 1)

// Line-segment geometry from a flat list of [x, y, z] pairs (each pair is one segment)
function lineGeo(pairs) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pairs.flat(Infinity), 3));
  return g;
}

// A rounded rectangle as line segments; `at(u, v)` places a 2D point in 3D
function roundedRect(w, h, r, at, steps = 6) {
  const pts = [];
  const corners = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI],
    [w / 2 - r, -h / 2 + r, (3 * Math.PI) / 2],
  ];
  corners.forEach(([cx, cy, a0]) => {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  });
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    out.push(at(a[0], a[1]), at(b[0], b[1]));
  }
  return out;
}

function circle(rad, at, steps = 24) {
  const out = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const b = ((i + 1) / steps) * Math.PI * 2;
    out.push(at(Math.cos(a) * rad, Math.sin(a) * rad), at(Math.cos(b) * rad, Math.sin(b) * rad));
  }
  return out;
}

// Flat text lying on the floor, for the dimension labels
function floorLabel(text) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.font = '500 64px "JetBrains Mono", Consolas, monospace';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Everything on the base: outline, every keycap, trackpad, hinge, ports, plus the
// design-tool extras (dimension lines, Bezier handles on the corners, floor grid)
function useBaseSketch() {
  return useMemo(() => {
    const top = BASE.h + 0.0015;
    const keyTop = BASE.h + KEY.h - 0.004 + 0.0015;
    const floor = 0.002;
    const xz = (y) => (u, v) => [u, y, v];
    const W = BASE.w;
    const D = BASE.d;

    const outline = [
      ...roundedRect(W, D, 0.06, xz(top)),
      ...roundedRect(W, D, 0.06, xz(0.004)),
      // vertical corner edges
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => [
        [sx * (W / 2 - 0.018), 0.004, sz * (D / 2 - 0.018)],
        [sx * (W / 2 - 0.018), top, sz * (D / 2 - 0.018)],
      ]).flat(),
    ];

    const layout = keyLayout();
    const keys = [];
    layout.keys.forEach((k) => keys.push(...roundedRect(k.w, k.d, 0.012, (u, v) => [k.x + u, keyTop, k.z + v], 2)));

    const details = [
      ...roundedRect(1.15, 0.72, 0.03, (u, v) => [u, top, 0.62 + v]), // trackpad
      ...roundedRect(2.3, 0.07, 0.03, (u, v) => [u, HINGE.y + v, HINGE.z + 0.036]), // hinge
      ...[-0.62, -0.46].flatMap((z) =>
        roundedRect(0.085, 0.026, 0.008, (u, v) => [-W / 2 - 0.001, BASE.h / 2 + v, z + u], 2)
      ),
      ...circle(0.013, (u, v) => [W / 2 + 0.001, BASE.h / 2 + v, -0.55 + u], 12),
    ];

    // dimension lines on the floor: width along the front, depth along the right side
    const fz = D / 2 + 0.38;
    const rx = W / 2 + 0.38;
    const tick = 0.07;
    const dims = [
      [[-W / 2, floor, D / 2 + 0.06], [-W / 2, floor, fz + 0.1]],
      [[W / 2, floor, D / 2 + 0.06], [W / 2, floor, fz + 0.1]],
      [[-W / 2, floor, fz], [W / 2, floor, fz]],
      [[-W / 2 - tick, floor, fz + tick], [-W / 2 + tick, floor, fz - tick]],
      [[W / 2 - tick, floor, fz + tick], [W / 2 + tick, floor, fz - tick]],
      [[W / 2 + 0.06, floor, -D / 2], [rx + 0.1, floor, -D / 2]],
      [[W / 2 + 0.06, floor, D / 2], [rx + 0.1, floor, D / 2]],
      [[rx, floor, -D / 2], [rx, floor, D / 2]],
      [[rx - tick, floor, -D / 2 + tick], [rx + tick, floor, -D / 2 - tick]],
      [[rx - tick, floor, D / 2 + tick], [rx + tick, floor, D / 2 - tick]],
    ];

    // Bezier handles on the four top corners: anchor square, handle line, end dots
    const handles = [];
    const sq = 0.035;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz]) => {
      const cx = sx * (W / 2 - 0.06);
      const cz = sz * (D / 2);
      handles.push(...roundedRect(sq * 2, sq * 2, 0.001, (u, v) => [cx + u, top + 0.002, cz + v], 1));
      const a = [cx - sx * 0.42, top + 0.002, cz];
      const b = [cx + sx * 0.0, top + 0.002, cz];
      handles.push([a, b]);
      handles.push(...circle(0.022, (u, v) => [a[0] + u, a[1], a[2] + v], 12));
      const c2 = [sx * (W / 2), top + 0.002, sz * (D / 2 - 0.06)];
      const d2 = [sx * (W / 2), top + 0.002, sz * (D / 2 - 0.06) - sz * 0.42];
      handles.push([c2, d2]);
      handles.push(...circle(0.022, (u, v) => [d2[0] + u, d2[1], d2[2] + v], 12));
    });

    return {
      outline: lineGeo(outline),
      keys: lineGeo(keys),
      details: lineGeo(details),
      dims: lineGeo(dims),
      handles: lineGeo(handles),
      labels: [
        { tex: floorLabel('300 mm'), pos: [0, floor, fz + 0.24], rot: [-Math.PI / 2, 0, 0] },
        { tex: floorLabel('210 mm'), pos: [rx + 0.24, floor, 0], rot: [-Math.PI / 2, 0, -Math.PI / 2] },
      ],
    };
  }, []);
}

// The lid's own lines (outline, bezel, screen, camera), drawn in the lid's frame
function useLidSketch() {
  return useMemo(() => {
    const front = 0.006;
    const xy = (z) => (u, v) => [u, LID.h / 2 + v, z];
    return {
      outline: lineGeo([
        ...roundedRect(LID.w, LID.h, 0.05, xy(front)),
        ...roundedRect(LID.w, LID.h, 0.05, xy(-LID.t)),
      ]),
      inner: lineGeo([
        ...roundedRect(LID.w - 0.08, LID.h - 0.08, 0.03, xy(front)),
        ...roundedRect(SCREEN.w, SCREEN.h, 0.005, (u, v) => [u, SCREEN.y + v, front]),
        ...circle(0.016, (u, v) => [u, LID.h - 0.05 + v, front], 16),
      ]),
    };
  }, []);
}

// ------------------------------------------------------------------ layers (architecture scene)

function labelTexture({ name, tech, color }) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 200;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 40, 10, 120);
  ctx.font = '600 72px Poppins, "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(name, 40, 112);
  ctx.font = '36px "JetBrains Mono", Consolas, monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.fillText(tech, 42, 168);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function Layers({ api }) {
  const items = useMemo(
    () =>
      LAYERS.map((l) => {
        const plane = new THREE.PlaneGeometry(SCREEN.w * 0.92, SCREEN.h * 0.92);
        return {
          ...l,
          fill: new THREE.MeshPhysicalMaterial({
            color: l.color,
            transparent: true,
            opacity: 0,
            roughness: 0.15,
            metalness: 0,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
          line: new THREE.LineBasicMaterial({ color: l.color, transparent: true, opacity: 0 }),
          label: new THREE.MeshBasicMaterial({
            map: labelTexture(l),
            transparent: true,
            opacity: 0,
            toneMapped: false,
            depthWrite: false,
          }),
          plane,
          frame: edges(plane),
        };
      }),
    []
  );
  const groups = useRef([]);
  const pulses = useRef([]);
  const pulseMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffd7a3', toneMapped: false, transparent: true }),
    []
  );

  api.current.layers = (spread, time) => {
    const e = spread;
    items.forEach((it, i) => {
      const g = groups.current[i];
      if (!g) return;
      const back = LAYERS.length - 1 - i; // UI is front-most
      g.position.set(0, SCREEN.y + e * (0.12 + back * 0.05), 0.03 + e * (0.28 + back * 0.55));
      g.rotation.set(-e * 0.05, 0, 0);
      g.visible = e > 0.001;
      it.fill.opacity = 0.1 + 0.08 * e;
      it.fill.opacity *= e;
      it.line.opacity = 0.95 * e;
      it.label.opacity = smooth(0.4, 0.9, e);
    });
    // requests travel down the stack and responses come back up
    pulses.current.forEach((m, k) => {
      if (!m) return;
      const u = (time * 0.45 + k / pulses.current.length) % 1;
      const down = u < 0.5;
      const f = down ? u * 2 : (1 - u) * 2; // 0 = UI, 1 = Data
      const zFront = 0.03 + e * (0.28 + 3 * 0.55);
      const zBack = 0.03 + e * 0.28;
      m.position.set(-0.7 + k * 0.7, SCREEN.y + 0.15 - k * 0.12 + e * 0.1, zFront + (zBack - zFront) * f);
      m.visible = e > 0.6;
      pulseMat.opacity = smooth(0.6, 0.9, e);
    });
  };

  return (
    <group>
      {items.map((it, i) => (
        <group key={it.name} ref={(el) => (groups.current[i] = el)} visible={false}>
          <mesh geometry={it.plane} material={it.fill} renderOrder={5} />
          <lineSegments geometry={it.frame} material={it.line} renderOrder={6} />
          <mesh
            position={[-SCREEN.w * 0.46 + 0.62, SCREEN.h * 0.46 - 0.2, 0.002]}
            material={it.label}
            renderOrder={7}
          >
            <planeGeometry args={[1.2, 0.234]} />
          </mesh>
        </group>
      ))}
      {[0, 1, 2].map((k) => (
        <mesh key={k} ref={(el) => (pulses.current[k] = el)} material={pulseMat} visible={false}>
          <sphereGeometry args={[0.035, 16, 12]} />
        </mesh>
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ laptop

function Laptop({ state, assets, lite }) {
  const clip = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 10), []);
  const mats = useMaterials(clip);
  const root = useRef();
  const lid = useRef();
  const screenLight = useRef();
  const sketch = useRef({});
  const grid = useRef();
  const bs = useBaseSketch();
  const ls = useLidSketch();
  const labelMats = useMemo(
    () =>
      bs.labels.map(
        (l) =>
          new THREE.MeshBasicMaterial({
            map: l.tex,
            color: '#f0c48c',
            transparent: true,
            depthWrite: false,
            toneMapped: false,
          })
      ),
    [bs]
  );
  const logoMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#e6e9ed',
        metalness: 1,
        roughness: 0.06,
        alphaMap: logoAlpha(),
        alphaTest: 0.5,
        clippingPlanes: [clip],
      }),
    [clip]
  );
  const api = useRef({});
  const { camera, size } = useThree();

  const geo = useMemo(
    () => ({
      base: new RoundedBoxGeometry(BASE.w, BASE.h, BASE.d, 4, 0.035),
      lid: new RoundedBoxGeometry(LID.w, LID.h, LID.t, 4, 0.03),
      pad: new RoundedBoxGeometry(1.15, 0.006, 0.72, 2, 0.003),
      hinge: new RoundedBoxGeometry(2.3, 0.07, 0.07, 3, 0.03),
      port: new RoundedBoxGeometry(0.01, 0.026, 0.085, 2, 0.008),
    }),
    []
  );

  // the display: a 2D canvas redrawn when what it shows changes
  const screen = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = TEX.w;
    canvas.height = TEX.h;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    // slightly below full white so bright pages don't bloom into haze
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: '#e4e4e4', toneMapped: false, clippingPlanes: [clip] });
    return { canvas, ctx: canvas.getContext('2d'), tex, mat, key: '' };
  }, [clip]);

  const pose = useMemo(
    () => ({ pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30, rotY: 0 }),
    []
  );
  const look = useMemo(() => new THREE.Vector3(), []);
  const centre = useMemo(() => new THREE.Vector3(), []);
  const offset = useMemo(() => new THREE.Vector3(), []);
  const par = useRef({ x: 0, y: 0 });

  // screen centre and facing direction when the lid is fully open
  const { center, normal } = useMemo(() => {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2 - OPEN);
    const c = new THREE.Vector3(0, SCREEN.y, 0).applyQuaternion(q).add(HINGE);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    return { center: c, normal: n };
  }, []);
  const coreFrom = useMemo(() => center.toArray(), [center]);

  const keys = useMemo(
    () => keyframes(size.width / size.height, intoScreenPose(size.width / size.height, center, normal)),
    [size.width, size.height, center, normal]
  );

  useFrame((s, dt) => {
    const p = clamp01(state.p);
    const sIdx = Math.min(N - 1, Math.max(0, Math.floor(p * N)));
    const local = clamp01(p * N - sIdx);
    const t0 = clamp01(p * N); // progress through the first scene

    // 1. blank file: sketch -> lid opens -> materialises bottom to top
    const open = smooth(0.02, 0.4, t0);
    if (lid.current) lid.current.rotation.x = Math.PI / 2 - (CLOSED + (OPEN - CLOSED) * open);
    clip.constant = -0.05 + smooth(0.3, 0.8, t0) * 2.6;
    // the sketch draws itself on at load (and also as you start scrolling), then fades
    const draw = Math.max(smooth(0.2, 2.4, s.clock.elapsedTime), smooth(0, 0.12, t0));
    const fade = 1 - smooth(0.55, 0.88, t0);
    const parts = sketch.current;
    const reveal = (line, a, b) => {
      if (!line) return;
      const n = line.geometry.attributes.position.count;
      line.geometry.setDrawRange(0, Math.floor((n * smooth(a, b, draw)) / 2) * 2);
    };
    reveal(parts.outline, 0, 0.45);
    reveal(parts.lid, 0.05, 0.5);
    reveal(parts.lidInner, 0.3, 0.7);
    reveal(parts.keys, 0.25, 0.85);
    reveal(parts.details, 0.45, 0.9);
    reveal(parts.dims, 0.6, 1);
    reveal(parts.handles, 0.55, 1);
    mats.wire.opacity = fade;
    mats.guide.opacity = 0.8 * fade;
    mats.grid.opacity = 0.05 * fade * smooth(0, 0.5, draw);
    labelMats.forEach((m) => (m.opacity = 0.9 * fade * smooth(0.75, 1, draw)));
    if (grid.current) grid.current.visible = fade > 0.001;
    const shadow = state.shadow?.children?.[0]?.material;
    if (shadow) shadow.opacity = 0.6 * smooth(0.45, 0.85, t0);

    // 3. layers float out of the screen, then slot back for the deploy
    const sp = p * N;
    const spread = smooth(2.05, 2.4, sp) * (1 - smooth(2.82, 3.08, sp));
    api.current.layers?.(spread, s.clock.elapsedTime);

    // camera and laptop turn
    sample(keys, p, pose);
    const aspect = size.width / size.height;
    const k = Math.min(2.1, Math.max(1, 1.05 / aspect)); // portrait screens: step back
    const last = smooth((N - 1 + 0.2) / N, 1, p); // the fly-in into the screen keeps its own fit
    offset.copy(pose.pos).sub(pose.target).multiplyScalar(k + (1 - k) * last);
    const portrait = aspect < 1 ? 1 - last : 0;
    offset.x *= 1 - 0.45 * portrait; // less side-on on tall screens
    centre.copy(pose.target);
    centre.x *= 1 - portrait; // and aim at the laptop's middle
    if (state.pointer && !state.touch) {
      par.current.x += (state.pointer.x - par.current.x) * Math.min(1, dt * 3);
      par.current.y += (state.pointer.y - par.current.y) * Math.min(1, dt * 3);
      const amt = 1 - last;
      offset.x += par.current.x * 0.35 * amt;
      offset.y += par.current.y * 0.2 * amt;
    }
    camera.position.copy(centre).add(offset);
    look.copy(centre);
    camera.lookAt(look);
    if (Math.abs(camera.fov - pose.fov) > 0.01) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    if (root.current) root.current.rotation.y = pose.rotY;

    // the display, and how much light it throws on the keyboard
    const kind = SCENES[sIdx].screen;
    if (screenLight.current) {
      const bright = SCREEN_GLOW[kind] ?? 0.5;
      const want = bright * smooth(0.55, 0.9, t0);
      const L = screenLight.current;
      L.intensity += (want - L.intensity) * Math.min(1, dt * 4);
      L.color.lerp(bright > 1 ? WHITE : COOL, Math.min(1, dt * 4));
    }
    const blink = Math.floor(s.clock.elapsedTime * 1.8) % 2;
    const key = `${kind}|${Math.round(local * 800)}|${blink}|${assets.version}`;
    if (key !== screen.key) {
      screen.key = key;
      drawScreen(screen.ctx, kind, local, s.clock.elapsedTime, assets.images);
      screen.tex.needsUpdate = true;
    }
  });

  return (
    <group ref={root}>
      {/* base */}
      <mesh geometry={geo.base} material={mats.alu} position={[0, BASE.h / 2, 0]} castShadow />
      <mesh material={mats.well} position={[0, BASE.h + 0.0005, -0.3]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.86, 1.2]} />
      </mesh>
      <Keyboard mats={mats} clip={clip} />
      {/* AI scene: the holographic core rises out of the screen and hovers beside it */}
      <AICore state={state} from={coreFrom} hover={CORE_HOVER} lite={lite} />
      <mesh geometry={geo.pad} material={mats.pad} position={[0, BASE.h + 0.002, 0.62]} />
      <mesh geometry={geo.hinge} material={mats.aluDark} position={HINGE.toArray()} />
      {/* ports: two USB-C on the left, headphone jack on the right */}
      {[-0.62, -0.46].map((z) => (
        <mesh key={z} geometry={geo.port} material={mats.port} position={[-BASE.w / 2 + 0.003, BASE.h / 2, z]} />
      ))}
      <mesh material={mats.port} position={[BASE.w / 2 - 0.002, BASE.h / 2, -0.55]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.013, 0.013, 0.01, 20]} />
      </mesh>
      {/* the design sketch: drawn on at load, fades as the laptop turns solid */}
      <lineSegments ref={(el) => (sketch.current.outline = el)} geometry={bs.outline} material={mats.wire} />
      <lineSegments ref={(el) => (sketch.current.keys = el)} geometry={bs.keys} material={mats.wire} />
      <lineSegments ref={(el) => (sketch.current.details = el)} geometry={bs.details} material={mats.wire} />
      <lineSegments ref={(el) => (sketch.current.dims = el)} geometry={bs.dims} material={mats.guide} />
      <lineSegments ref={(el) => (sketch.current.handles = el)} geometry={bs.handles} material={mats.guide} />
      {bs.labels.map((l, i) => (
        <mesh key={i} position={l.pos} rotation={l.rot} material={labelMats[i]}>
          <planeGeometry args={[1.2, 0.3]} />
        </mesh>
      ))}
      <gridHelper ref={grid} args={[6.4, 32]} material={mats.grid} position={[0, 0.0005, 0]} />
      {/* lid, hinged at the back edge; built upright, rotated open */}
      <group ref={lid} position={HINGE.toArray()}>
        <mesh geometry={geo.lid} material={mats.alu} position={[0, LID.h / 2, -LID.t / 2]} castShadow />
        <mesh material={mats.bezel} position={[0, LID.h / 2, 0.0015]}>
          <planeGeometry args={[LID.w - 0.08, LID.h - 0.08]} />
        </mesh>
        <mesh material={screen.mat} position={[0, SCREEN.y, 0.003]}>
          <planeGeometry args={[SCREEN.w, SCREEN.h]} />
        </mesh>
        {/* no glass reflection layer: the studio's softboxes are far brighter than white in
            the HDRI, so even a faint reflection washed bright pages out (worst on phones) */}
        <mesh material={mats.lens} position={[0, LID.h - 0.05, 0.0025]}>
          <circleGeometry args={[0.016, 24]} />
        </mesh>
        <mesh material={logoMat} position={[0, LID.h * 0.55, -LID.t - 0.0012]} rotation-y={Math.PI}>
          <planeGeometry args={[0.34, 0.34]} />
        </mesh>
        {/* light from the display falling on the keyboard (emits along -z, so flip it) */}
        <rectAreaLight
          ref={screenLight}
          args={['#ffffff', 0, SCREEN.w, SCREEN.h]}
          position={[0, SCREEN.y, -0.004]} /* behind the screen so it can't wash out the glass */
          rotation-y={Math.PI}
        />
        <lineSegments ref={(el) => (sketch.current.lid = el)} geometry={ls.outline} material={mats.wire} />
        <lineSegments ref={(el) => (sketch.current.lidInner = el)} geometry={ls.inner} material={mats.wire} />
        <Layers api={api} />
      </group>
    </group>
  );
}

// ------------------------------------------------------------------ studio

function LightRig() {
  return (
    <Environment resolution={256} frames={1}>
        {/* soft box overhead, warm key on the left, cool rim on the right, low front fill */}
        <Lightformer intensity={2.2} position={[0, 6, -1]} rotation-x={Math.PI / 2} scale={[10, 6, 1]} />
        <Lightformer intensity={3} color="#ffd9b0" position={[-6, 2.5, 2]} rotation-y={Math.PI / 2} scale={[4, 6, 1]} />
        <Lightformer intensity={2.2} color="#a9c8ff" position={[6, 2, -2]} rotation-y={-Math.PI / 2} scale={[3, 5, 1]} />
        <Lightformer intensity={0.8} position={[0, 1, 8]} scale={[10, 2, 1]} />
    </Environment>
  );
}

function Studio({ lite, state }) {
  return (
    <>
      {/* a real photo studio lights the laptop; the light rig stands in while it loads */}
      <Suspense fallback={<LightRig />}>
        <Environment files={HDRI} environmentIntensity={0.95} environmentRotation={[0, Math.PI * 0.35, 0]} />
      </Suspense>
      <directionalLight position={[-3, 6, 4]} intensity={1.1} color="#fff2e2" />
      <ContactShadows
        ref={(g) => (state.shadow = g)}
        position={[0, 0.001, 0]}
        scale={9}
        blur={2.6}
        far={3}
        opacity={0.6}
        resolution={lite ? 256 : 512}
        color="#000000"
      />
    </>
  );
}

export default function StoryScene({ state, assets, lite, active }) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={lite ? [1, 1.25] : [1, 1.75]}
      gl={{ antialias: lite, alpha: true, powerPreference: 'high-performance' }}
      camera={{ position: START.pos, fov: 30, near: 0.05, far: 60 }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
        gl.toneMapping = THREE.AgXToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <Studio lite={lite} state={state} />
      <Laptop state={state} assets={assets} lite={lite} />
      {!lite && (
        <EffectComposer multisampling={4}>
          <N8AO aoRadius={0.3} distanceFalloff={0.5} intensity={2.2} quality="medium" halfRes />
          <Bloom mipmapBlur intensity={0.22} luminanceThreshold={0.92} luminanceSmoothing={0.15} />
          <Vignette offset={0.25} darkness={0.55} />
          <Noise opacity={0.028} premultiply />
          <ToneMapping mode={ToneMappingMode.AGX} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
