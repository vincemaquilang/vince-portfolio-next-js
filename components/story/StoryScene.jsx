'use client';

import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import {
  BASE,
  CORNER,
  FOOT,
  HINGE,
  KEY,
  KEY_TOP,
  LID,
  PAD,
  PORTS,
  PORT_Y,
  SCREEN,
  buildLaptop,
  contactTexture,
  grainTexture,
  keyLayout,
  legendTexture,
  logoAlpha,
  speakerTexture,
} from './laptopModel';
import Desk from './Desk';
import { LAYERS, SCENES } from './storyData';
import { drawScreen } from './screen';

// The laptop for the "From blank file to production" scroll story. DevStory owns the
// scroll; this reads `state.p` (0..1, smoothed) every frame and poses everything from it.
// The laptop's shape lives in laptopModel.js, the surface it stands on in Desk.jsx.
//
// No post-processing on purpose: ambient occlusion + bloom held integrated graphics to
// ~12 fps. Shading between keys, the contact shadow and the vignette are baked instead.

const N = SCENES.length;
const DEG = Math.PI / 180;

const OPEN = 105 * DEG;
const CLOSED = 1.2 * DEG;
const TEX = { w: 1600, h: 1000 };
const CAMERA_Y = LID.h - 0.036; // webcam, in the middle of the top bezel
const SPEAKER = { w: 0.075, x: 1.4125 }; // strips either side of the keyboard
const CONTACT_MARGIN = 0.9; // how far the baked contact shadow reaches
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
  { pos: [0.14, 2.15, 7.2], target: [0.14, 0.95, -0.7], fov: 30, rotY: -0.27 }, // ai: the laptop turns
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
    const c = { clippingPlanes: [clip], clipShadows: true };
    const grain = grainTexture();
    const metal = { metalness: 1, roughnessMap: grain, bumpMap: grain, bumpScale: 0.12, ...c };
    return {
      // bead-blasted, anodised aluminium
      alu: new THREE.MeshStandardMaterial({ color: '#8d8b87', roughness: 0.46, ...metal }),
      hinge: new THREE.MeshStandardMaterial({ color: '#2a2b2e', metalness: 0.8, roughness: 0.45, ...c }),
      port: new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.6, ...c }),
      rubber: new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.9, ...c }),
      key: new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: 0.52, vertexColors: true, ...c }),
      // the floor of the keyboard, lit from below by the key backlight
      well: new THREE.MeshStandardMaterial({ color: '#060607', roughness: 0.8, emissive: '#ffe9d0', emissiveIntensity: 0, ...c }),
      legend: new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        clippingPlanes: [clip],
      }),
      // glass trackpad with a satin finish (a mirror finish blows out under studio light)
      pad: new THREE.MeshStandardMaterial({ color: '#7e7d7c', metalness: 0.85, roughness: 0.36, ...c }),
      speaker: new THREE.MeshBasicMaterial({
        color: '#08080a',
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        clippingPlanes: [clip],
      }),
      // edge-to-edge black glass around the display (toned down: the softboxes would
      // otherwise show up in it as hard white bars)
      bezel: new THREE.MeshStandardMaterial({ color: '#030304', roughness: 0.2, envMapIntensity: 0.3, ...c }),
      lens: new THREE.MeshStandardMaterial({ color: '#101a2a', roughness: 0.05, metalness: 0.4, ...c }),
      logo: new THREE.MeshStandardMaterial({
        color: '#e6e9ed',
        metalness: 1,
        roughness: 0.08,
        alphaMap: logoAlpha(),
        alphaTest: 0.5,
        ...c,
      }),
      wire: new THREE.LineBasicMaterial({ color: '#e2983d', transparent: true, opacity: 1 }),
      guide: new THREE.LineBasicMaterial({ color: '#f0c48c', transparent: true, opacity: 0.8 }),
      grid: new THREE.LineBasicMaterial({ color: '#e2983d', transparent: true, opacity: 0.05 }),
    };
  }, [clip]);
}

// The cover glass over the display: two soft window reflections that slide as the camera
// moves. Drawn by hand because the studio HDRI's softboxes are far brighter than white, and
// even a faint real reflection of them washed bright pages out.
const glassShader = {
  vertexShader: /* glsl */ `
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uAmount;
    varying vec3 vWorld;
    varying vec3 vNormalW;
    varying vec2 vUv;
    float box(vec2 p, vec2 c, vec2 half_, float soft) {
      vec2 d = smoothstep(half_ + soft, half_ - soft, abs(p - c));
      return d.x * d.y;
    }
    void main() {
      vec3 view = normalize(vWorld - cameraPosition);
      vec3 r = reflect(view, normalize(vNormalW));
      vec2 p = r.xy / max(0.2, abs(r.z));
      p.x += p.y * 0.35; // lean the windows, like light through a tilted blind
      float light = box(p, vec2(-0.62, 0.5), vec2(0.2, 0.5), 0.09) + 0.6 * box(p, vec2(-0.18, 0.5), vec2(0.12, 0.5), 0.09);
      float fresnel = 0.35 + 0.65 * pow(1.0 - clamp(dot(-view, normalize(vNormalW)), 0.0, 1.0), 3.0);
      float sheen = 0.012 * smoothstep(0.0, 1.0, vUv.y);
      gl_FragColor = vec4(vec3(0.86, 0.93, 1.0) * (light * fresnel * 0.16 + sheen) * uAmount, 0.0);
    }
  `,
};

// How strongly each kind of screen lights the keyboard (dark editors glow a little,
// bright pages a lot)
const SCREEN_GLOW = { blank: 0.35, code: 0.55, app: 2.2, terminal: 0.45, ai: 0.7, browser: 2, hello: 2.2 };
const WHITE = new THREE.Color('#ffffff');
const COOL = new THREE.Color('#9db8ff');

function edges(geo) {
  return new THREE.EdgesGeometry(geo, 25);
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
    const keyTop = KEY_TOP + 0.0015;
    const floor = 0.002;
    const xz = (y) => (u, v) => [u, y, v];
    const W = BASE.w;
    const D = BASE.d;

    const outline = [
      ...roundedRect(W, D, CORNER, xz(top), 10),
      ...roundedRect(W, D, CORNER, xz(FOOT + 0.03), 10),
      // vertical corner edges
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => [
        [sx * (W / 2 - CORNER * 0.293), FOOT + 0.03, sz * (D / 2 - CORNER * 0.293)],
        [sx * (W / 2 - CORNER * 0.293), top, sz * (D / 2 - CORNER * 0.293)],
      ]).flat(),
    ];

    const layout = keyLayout();
    const keys = [];
    layout.keys.forEach((k) => keys.push(...roundedRect(k.w, k.d, KEY.r, (u, v) => [k.x + u, keyTop, k.z + v], 2)));

    const details = [
      ...roundedRect(PAD.w, PAD.d, PAD.r, (u, v) => [u, top, PAD.z + v]), // trackpad
      ...roundedRect(2.5, 0.068, 0.03, (u, v) => [u, HINGE.y + v, HINGE.z + 0.036]), // hinge
      ...PORTS.flatMap(({ side, z, w }) =>
        roundedRect(w, 0.026, 0.0125, (u, v) => [side * (W / 2 + 0.002), PORT_Y + v, z + u], 3)
      ),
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
        ...roundedRect(LID.w, LID.h, CORNER, xy(front), 10),
        ...roundedRect(LID.w, LID.h, CORNER, xy(-LID.t), 10),
      ]),
      inner: lineGeo([
        ...roundedRect(SCREEN.w, SCREEN.h, SCREEN.r, (u, v) => [u, SCREEN.y + v, front]),
        ...circle(0.014, (u, v) => [u, CAMERA_Y + v, front], 16),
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
  const contact = useRef();
  const screenLight = useRef();
  const posed = useRef(''); // the pose the shadow map was last drawn for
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
  const api = useRef({});
  const { camera, size, gl } = useThree();

  const geo = useMemo(() => {
    const g = buildLaptop();
    mats.legend.map = legendTexture(g.layout);
    mats.speaker.map = speakerTexture(SPEAKER.w, g.well.d);
    return g;
  }, [mats]);
  const contactMap = useMemo(() => contactTexture(CONTACT_MARGIN), []);
  const glass = useMemo(
    () =>
      new THREE.ShaderMaterial({
        ...glassShader,
        uniforms: { uAmount: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        premultipliedAlpha: true, // adds light only; never makes the see-through canvas opaque
        toneMapped: false,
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
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: '#f4f4f4', toneMapped: false, clippingPlanes: [clip] });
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
    for (const line of Object.values(parts)) if (line) line.visible = fade > 0.001;
    const solid = smooth(0.4, 0.8, t0);
    if (contact.current) contact.current.opacity = solid;
    state.solid = solid; // the desk fades in with the laptop

    // key backlight comes on once the keyboard is there
    const lit = smooth(0.6, 0.95, t0);
    mats.legend.color.setRGB(0.92, 0.86, 0.78).multiplyScalar(lit);
    mats.legend.opacity = lit;
    mats.well.emissiveIntensity = 0.05 * lit;

    // 3. layers float out of the screen, then slot back for the deploy
    const sp = p * N;
    const spread = smooth(2.05, 2.4, sp) * (1 - smooth(2.82, 3.08, sp));
    api.current.layers?.(spread, s.clock.elapsedTime);

    // camera and laptop turn
    sample(keys, p, pose);
    const aspect = size.width / size.height;
    // step back on portrait screens, and enough on squarer desktops that the display
    // stays clear of the text on either side
    const k = aspect < 1 ? Math.min(2.25, Math.max(1, 1.05 / aspect)) : Math.max(1, 1.76 / aspect);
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
    glass.uniforms.uAmount.value = solid * (1 - last);

    // the shadow map only needs redrawing when the laptop itself has moved
    const now = `${open.toFixed(4)}|${pose.rotY.toFixed(4)}|${clip.constant.toFixed(3)}`;
    if (now !== posed.current) {
      posed.current = now;
      gl.shadowMap.needsUpdate = true;
    }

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
      {/* where it meets the desk */}
      <mesh position={[0, 0.0015, 0]} rotation-x={-Math.PI / 2} renderOrder={-1}>
        <planeGeometry args={[BASE.w + CONTACT_MARGIN * 2, BASE.d + CONTACT_MARGIN * 2]} />
        <meshBasicMaterial ref={contact} map={contactMap} transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* base */}
      <mesh geometry={geo.feet} material={mats.rubber} />
      <mesh geometry={geo.body} material={mats.alu} castShadow receiveShadow />
      <mesh geometry={geo.ports} material={mats.port} />
      <mesh material={mats.well} position={[0, BASE.h - 0.0215, geo.well.z]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[geo.well.w, geo.well.d]} />
      </mesh>
      <mesh material={mats.port} position={[0, BASE.h - 0.0135, PAD.z]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[PAD.w + 0.012, PAD.d + 0.012]} />
      </mesh>
      <mesh geometry={geo.keys} material={mats.key} receiveShadow />
      <mesh material={mats.legend} position={[0, KEY_TOP + 0.0008, geo.well.z]} rotation-x={-Math.PI / 2} renderOrder={2}>
        <planeGeometry args={[geo.layout.total, geo.layout.zMax - geo.layout.zMin]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={mats.speaker} position={[s * SPEAKER.x, BASE.h + 0.0006, geo.well.z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[SPEAKER.w, geo.well.d - 0.03]} />
        </mesh>
      ))}
      <mesh geometry={geo.pad} material={mats.pad} receiveShadow />
      <mesh geometry={geo.hinge} material={mats.hinge} position={HINGE.toArray()} />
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
        <mesh geometry={geo.lid} material={mats.alu} castShadow />
        <mesh geometry={geo.glass} material={mats.bezel} position={[0, (LID.h + 0.015) / 2, 0.001]} />
        <mesh geometry={geo.screen} material={screen.mat} position={[0, SCREEN.y, 0.0025]} />
        <mesh material={mats.lens} position={[0, CAMERA_Y, 0.0025]}>
          <circleGeometry args={[0.012, 24]} />
        </mesh>
        <mesh geometry={geo.glass} material={glass} position={[0, (LID.h + 0.015) / 2, 0.004]} renderOrder={3} />
        <mesh material={mats.logo} position={[0, LID.h * 0.55, -LID.t - 0.0012]} rotation-y={Math.PI}>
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
      <directionalLight
        position={[-3, 6, 4]}
        intensity={1.6}
        color="#fff2e2"
        castShadow
        shadow-mapSize={lite ? [1024, 1024] : [2048, 2048]}
        shadow-radius={5}
        shadow-bias={-0.0004}
        shadow-normalBias={0.012}
      >
        <orthographicCamera attach="shadow-camera" args={[-3, 3, 3, -3, 1, 14]} />
      </directionalLight>
      <Desk state={state} lite={lite} />
    </>
  );
}

export default function StoryScene({ state, assets, lite, active }) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={lite ? [1, 1.25] : [1, 1.75]}
      shadows="percentage"
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ position: START.pos, fov: 30, near: 0.05, far: 60 }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
        gl.shadowMap.autoUpdate = false; // Laptop asks for an update when it moves
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1;
      }}
    >
      <Laptop state={state} assets={assets} lite={lite} />
      <Studio lite={lite} state={state} />
    </Canvas>
  );
}
