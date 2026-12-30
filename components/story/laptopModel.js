import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The laptop's dimensions and hand-built geometry for the scroll story (StoryScene.jsx).
// World units: roughly 1 = 10 cm. The feet sit on y = 0, the screen faces +z.

export const CORNER = 0.13; // corner radius seen from above
export const FOOT = 0.018; // gap under the body, filled by the rubber feet
export const BASE = { w: 3.0, h: 0.1, d: 2.1 }; // h = top of the deck
export const LID = { w: 3.0, h: 2.0, t: 0.035 };
export const SCREEN = { w: 2.86, h: 1.7875, y: 1.035, r: 0.035 }; // 16:10 with thin bezels
export const PAD = { w: 1.3, d: 0.63, z: 0.645, r: 0.045 };
export const HINGE = new THREE.Vector3(0, BASE.h, -BASE.d / 2 + 0.03);
export const PORT_Y = 0.071; // middle of the body's straight side
export const PORTS = [
  { side: -1, z: -0.74, w: 0.125 }, // charging
  { side: -1, z: -0.52, w: 0.085 }, // USB-C
  { side: -1, z: -0.38, w: 0.085 },
  { side: 1, z: -0.72, w: 0.14 }, // HDMI
  { side: 1, z: -0.5, w: 0.085 }, // USB-C
  { side: 1, z: -0.36, w: 0.026 }, // headphones
];

const smooth = (a, b, v) => {
  const x = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

// ------------------------------------------------------------------ building blocks

// Points around a rounded rectangle on the floor plane. Each one knows which way is
// "out", so the same outline can be shrunk by any inset and stay correctly rounded.
function outline(w, d, r, arc, front) {
  const pts = [];
  const corners = [
    [w / 2 - r, d / 2 - r, 0],
    [-w / 2 + r, d / 2 - r, Math.PI / 2],
    [-w / 2 + r, -d / 2 + r, Math.PI],
    [w / 2 - r, -d / 2 + r, (3 * Math.PI) / 2],
  ];
  corners.forEach(([x, z, a0], c) => {
    for (let i = 0; i <= arc; i++) {
      const a = a0 + (i / arc) * (Math.PI / 2);
      pts.push({ x, z, dx: Math.cos(a), dz: Math.sin(a) });
    }
    // extra points along the front edge, for the finger notch
    if (c === 0) {
      for (let i = 1; i < front; i++) pts.push({ x: x - (i / front) * (w - 2 * r), z, dx: 0, dz: 1 });
    }
  });
  return pts;
}

// A closed wall through a stack of rings. `profile` is [[inset, y], ...] from bottom to
// top; `dent(point, y)` can push parts of it inwards; `inward` flips it for holes.
function wall(w, d, r, profile, { arc = 8, front = 0, dent, inward = false } = {}) {
  const pts = outline(w, d, r, arc, front);
  const n = pts.length;
  const pos = [];
  const uv = [];
  profile.forEach(([inset, y]) => {
    pts.forEach((p) => {
      const k = r - inset - (dent ? dent(p, y) : 0);
      const x = p.x + p.dx * k;
      const z = p.z + p.dz * k;
      pos.push(x, y, z);
      uv.push(x + y, y - z); // include the height, or the grain smears down the sides
    });
  });
  const index = [];
  for (let j = 0; j < profile.length - 1; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * n + i;
      const b = j * n + ((i + 1) % n);
      if (inward) index.push(a, b, a + n, b, b + n, a + n);
      else index.push(a, a + n, b, b, a + n, b + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // the last ring meets a flat top: point its normals straight up so no seam shows
  if (!inward) {
    const nor = g.attributes.normal;
    for (let i = nor.count - n; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0);
  }
  const top = profile[profile.length - 1];
  const ring = pts.map((p) => {
    const k = r - top[0] - (dent ? dent(p, top[1]) : 0);
    return new THREE.Vector2(p.x + p.dx * k, -(p.z + p.dz * k));
  });
  return { g, ring };
}

// A flat, upward-facing cap at height y; `holes` are rings cut out of it
function cap(ring, y, holes = []) {
  const shape = new THREE.Shape(ring);
  holes.forEach((h) => shape.holes.push(new THREE.Path(h)));
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0);
}

const moveRing = (ring, x, z) => ring.map((p) => new THREE.Vector2(p.x + x, p.y - z));

// A quarter-circle bevel ending at height `top`, as profile steps
function bevel(radius, top, steps = 4) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * (Math.PI / 2);
    return [radius * (1 - Math.cos(a)), top - radius + radius * Math.sin(a)];
  });
}

// ------------------------------------------------------------------ keyboard layout

export const KEY = { u: 0.16, d: 0.158, gap: 0.028, r: 0.02 };
const KEY_BOTTOM = BASE.h - 0.018;
export const KEY_TOP = BASE.h + 0.003; // caps sit just proud of the deck
const KB_Z0 = -0.78; // centre of the back (function) row

// widths in key units and what's printed on each key, one array per row, front row last
const ROWS = [
  Array(14).fill(1),
  Array(14).fill(1),
  [1.5, ...Array(12).fill(1), 1.5],
  [1.75, ...Array(11).fill(1), 2.25],
  [2.25, ...Array(10).fill(1), 2.75],
  [1, 1, 1, 1.25, 5.25, 1.25, 1, 1, 1, 1],
];
const LABELS = [
  ['esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', '⏻'],
  ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'delete'],
  ['tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
  ['caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'return'],
  ['shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'shift'],
  ['fn', 'ctrl', 'alt', 'cmd', '', 'cmd', 'alt', '◀', '▲▼', '▶'],
];

// Key positions, shared by the keycaps, their printed legends and the opening sketch
export function keyLayout() {
  const total = 14 * KEY.u + 13 * KEY.gap;
  const keys = [];
  ROWS.forEach((row, r) => {
    const units = row.reduce((a, b) => a + b, 0);
    const scale = total / (units * KEY.u + (row.length - 1) * KEY.gap); // every row the same width
    let x = -total / 2;
    const d = r === 0 ? KEY.d * 0.62 : KEY.d;
    const z = KB_Z0 + r * (KEY.d + KEY.gap) + (r === 0 ? (KEY.d - d) / 2 : 0);
    row.forEach((units1, i) => {
      const w = units1 * KEY.u * scale;
      const label = LABELS[r][i];
      const key = { x: x + w / 2, z, w, d, label, row: r };
      // arrow keys are half height, up and down stacked
      const half = (KEY.d - 0.012) / 2;
      const low = z + KEY.d / 2 - half / 2;
      if (label === '▲▼') {
        keys.push({ ...key, label: '▲', d: half, z: z - KEY.d / 2 + half / 2 });
        keys.push({ ...key, label: '▼', d: half, z: low });
      } else if (label === '◀' || label === '▶') keys.push({ ...key, d: half, z: low });
      else keys.push(key);
      x += w + KEY.gap * scale;
    });
  });
  const zMin = Math.min(...keys.map((k) => k.z - k.d / 2));
  const zMax = Math.max(...keys.map((k) => k.z + k.d / 2));
  return { keys, total, zMin, zMax };
}

// ------------------------------------------------------------------ parts

// Every keycap in one mesh. Vertex colours darken the sides towards the bottom, which
// stands in for the shading between keys (far cheaper than screen-space occlusion).
function keycaps(layout) {
  const h = KEY_TOP - KEY_BOTTOM;
  const parts = [];
  layout.keys.forEach((k) => {
    const profile = [[0, 0], [0.001, h * 0.55], ...bevel(0.006, h, 3).map(([i, y]) => [i + 0.002, y])];
    const { g, ring } = wall(k.w, k.d, KEY.r, profile, { arc: 4 });
    parts.push(mergeGeometries([g, cap(ring, h)]).translate(k.x, KEY_BOTTOM, k.z));
  });
  const geo = mergeGeometries(parts);
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    col.fill(0.15 + 0.85 * smooth(KEY_BOTTOM, KEY_TOP, p.getY(i)), i * 3, i * 3 + 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

// The aluminium body: chamfered underside, rounded top edge, a finger notch in the front,
// and real openings for the keyboard and trackpad
function body(well) {
  const top = BASE.h;
  const notch = (p, y) =>
    p.dz > 0.999 ? 0.04 * (1 - smooth(0.2, 0.31, Math.abs(p.x))) * smooth(top - 0.045, top, y) : 0;
  const shell = wall(
    BASE.w,
    BASE.d,
    CORNER,
    [[0.12, FOOT], [0.055, FOOT + 0.007], [0.018, FOOT + 0.02], [0, FOOT + 0.034], [0, top - 0.03], ...bevel(0.011, top)],
    { arc: 12, front: 96, dent: notch }
  );
  // openings get a hairline chamfer, which is what catches the light on a milled edge
  const hole = (w, d, r, depth) =>
    wall(w, d, r, [[0, top - depth], [0, top - 0.004], [-0.004, top]], { arc: 6, inward: true });
  const keys = hole(well.w, well.d, 0.035, 0.022);
  const pad = hole(PAD.w + 0.012, PAD.d + 0.012, PAD.r + 0.006, 0.014);
  return mergeGeometries([
    shell.g,
    cap(shell.ring, top, [moveRing(keys.ring, 0, well.z), moveRing(pad.ring, 0, PAD.z)]),
    keys.g.translate(0, 0, well.z),
    pad.g.translate(0, 0, PAD.z),
  ]);
}

function slab(w, d, r, y0, y1, edge, arc = 8) {
  const { g, ring } = wall(w, d, r, [[0, y0], ...bevel(edge, y1, 3)], { arc });
  return mergeGeometries([g, cap(ring, y1)]);
}

// The lid, built lying down and stood up so its glass side faces +z
function lid() {
  const w = LID.w;
  const h = LID.h - 0.015;
  const back = bevel(0.013, 0, 4).map(([i, y]) => [i, -LID.t - y]).reverse(); // soft outer edge
  const front = bevel(0.004, 0, 2);
  const opts = { arc: 12 };
  const { g, ring } = wall(w, h, CORNER - 0.01, [...back, ...front], opts);
  const n = ring.length;
  for (let i = 0; i < n; i++) g.attributes.normal.setXYZ(i, 0, -1, 0); // blend into the flat back
  const rear = cap(wall(w, h, CORNER - 0.01, [back[0]], opts).ring, 0).rotateX(Math.PI).translate(0, -LID.t, 0);
  return mergeGeometries([g, cap(ring, 0), rear])
    .rotateX(Math.PI / 2)
    .translate(0, 0.015 + h / 2, 0);
}

// A flat rounded rectangle facing +z, with 0..1 texture coordinates
export function roundedPlane(w, h, r) {
  const s = new THREE.Shape(outline(w, h, r, 8, 0).map((p) => new THREE.Vector2(p.x + p.dx * r, p.z + p.dz * r)));
  const g = new THREE.ShapeGeometry(s);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

function feet() {
  return mergeGeometries(
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) =>
      new THREE.CylinderGeometry(0.075, 0.07, FOOT + 0.004, 24).translate(
        sx * (BASE.w / 2 - 0.3),
        FOOT / 2,
        sz * (BASE.d / 2 - 0.26)
      )
    )
  );
}

function ports() {
  return mergeGeometries(
    PORTS.map(({ side, z, w }) => {
      const h = 0.026;
      const s = roundedPlane(w, h, h / 2 - 0.0005);
      return s.rotateY((side * Math.PI) / 2).translate(side * (BASE.w / 2 + 0.0006), PORT_Y, z);
    })
  );
}

export function buildLaptop() {
  const layout = keyLayout();
  const well = {
    w: layout.total + 0.05,
    d: layout.zMax - layout.zMin + 0.05,
    z: (layout.zMin + layout.zMax) / 2,
  };
  return {
    layout,
    well,
    body: body(well),
    keys: keycaps(layout),
    pad: slab(PAD.w, PAD.d, PAD.r, BASE.h - 0.014, BASE.h - 0.001, 0.003).translate(0, 0, PAD.z),
    lid: lid(),
    glass: roundedPlane(LID.w - 0.018, LID.h - 0.015 - 0.018, CORNER - 0.019),
    screen: roundedPlane(SCREEN.w, SCREEN.h, SCREEN.r),
    hinge: new THREE.CylinderGeometry(0.034, 0.034, 2.5, 20).rotateZ(Math.PI / 2),
    feet: feet(),
    ports: ports(),
  };
}

// ------------------------------------------------------------------ textures

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

// Printed key legends, drawn on one sheet that lies over the keyboard
export function legendTexture(layout) {
  const ppu = 760; // canvas pixels per world unit
  const [c, ctx] = canvas(
    Math.round(layout.total * ppu),
    Math.round((layout.zMax - layout.zMin) * ppu)
  );
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  layout.keys.forEach((k) => {
    if (!k.label) return;
    const cx = (k.x + layout.total / 2) * ppu;
    const cy = (k.z - layout.zMin) * ppu;
    const word = k.label.length > 2;
    const size = word ? 20 : '◀▶▲▼'.includes(k.label) ? 16 : k.row === 0 ? 20 : 36;
    ctx.font = `500 ${size}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
    if (word) {
      // modifier keys: small, bottom-left like real keycaps
      ctx.textAlign = 'left';
      ctx.fillText(k.label, cx - (k.w * ppu) / 2 + 14, k.row === 0 ? cy : cy + (k.d * ppu) / 2 - 24);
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

// Fine random grain, tiled over the metal: breaks up reflections like bead-blasted aluminium
export function grainTexture() {
  const [c, ctx] = canvas(256, 256);
  const img = ctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 178 + Math.random() * 77;
    img.data.set([v, v, v, 255], i);
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 8;
  return tex;
}

// Speaker holes: a small tile of dots, repeated along each side of the keyboard
export function speakerTexture(w, d) {
  const [c, ctx] = canvas(64, 64);
  ctx.fillStyle = '#000';
  [[16, 16], [48, 48]].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 9.5, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const pitch = 0.025; // one tile, in world units
  tex.repeat.set(Math.round(w / pitch), Math.round(d / pitch));
  tex.anisotropy = 8;
  return tex;
}

// The dark, soft line where the laptop meets the desk, painted once instead of being
// re-rendered every frame. Covers the footprint plus `margin` on every side.
export function contactTexture(margin) {
  const ppu = 150;
  const [c, ctx] = canvas(Math.round((BASE.w + margin * 2) * ppu), Math.round((BASE.d + margin * 2) * ppu));
  const far = 5000; // draw the shape off-canvas so only its blurred shadow lands on it
  const layer = (grow, blur, alpha) => {
    ctx.shadowColor = `rgba(0,0,0,${alpha})`;
    ctx.shadowBlur = blur * ppu;
    ctx.shadowOffsetX = far;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.roundRect(
      (margin - grow) * ppu - far,
      (margin - grow) * ppu,
      (BASE.w + grow * 2) * ppu,
      (BASE.d + grow * 2) * ppu,
      (CORNER + grow) * ppu
    );
    ctx.fill();
  };
  layer(0.05, 0.75, 0.6);
  layer(0, 0.22, 0.6);
  layer(-0.04, 0.05, 0.9);
  return new THREE.CanvasTexture(c);
}

// A polished "V" on the back of the lid
export function logoAlpha() {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#fff';
  ctx.font = '700 210px Poppins, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('V', 128, 138);
  return new THREE.CanvasTexture(c);
}
