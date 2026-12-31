import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// The five smaller Services cards in 3D. One hidden WebGL canvas draws them all; each card
// shows a copy on its own 2D canvas, so a card that isn't moving costs nothing. The models
// come from blender/services_cards.py and the names used below are the names in that script.
// webp files are cached for a year, so give a new export a new number.
const MODEL = '/models/services-cards-1.glb';
const SHADE = '/models/services-cards-1-shade.webp';

const PITCH = 0.3; // camera angle above the model, in radians
const FRAME = { w: 5.3, h: 4.7 }; // what must always fit in view
const DPR = [1.5, 2]; // the drawings are small, so sharpen them on ordinary screens too

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const pop = (v) => {
  const t = clamp(v) - 1;
  return 1 + 2.4 * t ** 3 + 1.4 * t ** 2;
};
const mix = (a, b, k) => a + (b - a) * k;
// 0 -> 1 -> 0 bump around `at`, `w` wide on each side
const bump = (v, at, w) => Math.max(0, 1 - Math.abs(v - at) / w);

let shared; // renderer, lights and models, made once

async function load() {
  const draco = new DRACOLoader().setDecoderPath('/draco/');
  const [gltf, shade] = await Promise.all([
    new GLTFLoader().setDRACOLoader(draco).loadAsync(MODEL),
    new THREE.TextureLoader().loadAsync(SHADE),
  ]);
  draco.dispose();
  shade.flipY = false;
  shade.colorSpace = THREE.SRGBColorSpace;
  shade.generateMipmaps = false; // smaller mip levels would bleed neighbouring pieces together
  shade.minFilter = THREE.LinearFilter;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const sun = new THREE.DirectionalLight('#fff1de', 2.1);
  sun.position.set(-3.5, 7, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 18 });
  scene.add(sun);

  const spot = document.createElement('canvas');
  spot.width = spot.height = 128;
  const g = spot.getContext('2d');
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.45, 'rgba(0,0,0,.45)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 2.4),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(spot),
      color: '#2a1705',
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.1;
  scene.add(floor);

  const clay = new THREE.MeshStandardMaterial({ vertexColors: true, map: shade, roughness: 0.5 });
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.material = clay;
    o.castShadow = o.receiveShadow = true;
  });
  const cards = Object.fromEntries(Object.keys(CARDS).map((name) => [name, gltf.scene.getObjectByName(`card_${name}`)]));
  return { renderer, scene, sun, floor, cards, camera: new THREE.PerspectiveCamera(24, 1, 1, 60) };
}

// ---------- helpers the cards share ----------

// A copy of a mesh's material that can glow in the mesh's own colour
function glow(mesh, amount) {
  mesh.material = mesh.material.clone();
  mesh.material.emissive.fromBufferAttribute(mesh.geometry.attributes.color, 0);
  mesh.material.emissiveIntensity = amount;
  return mesh.material;
}

// Little balls that run along cables exported with their path
function runners(parent, count, color, size) {
  const geometry = new THREE.SphereGeometry(size, 14, 10);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.4, emissive: color, emissiveIntensity: 0.5 });
  return Array.from({ length: count }, () => {
    const ball = new THREE.Mesh(geometry, material);
    ball.visible = false;
    parent.add(ball);
    return ball;
  });
}

function pathOf(mesh) {
  const flat = mesh.userData.path;
  const points = [];
  for (let i = 0; i < flat.length; i += 3) points.push(new THREE.Vector3(flat[i], flat[i + 1], flat[i + 2]));
  return new THREE.CatmullRomCurve3(points);
}

// Put a ball at u (0..1) along a path; it grows in, shrinks out and fades with the energy e
function ride(ball, path, u, e, size = 1) {
  ball.visible = u > 0 && u < 1 && e > 0.02;
  if (!ball.visible) return;
  path.getPoint(u, ball.position);
  ball.scale.setScalar(size * e * Math.min(1, Math.sin(u * Math.PI) * 3));
}

// ---------- what each card does ----------
// Each returns (t, e, dt): t = seconds it has been moving, e = energy, 0 at rest to 1 moving.
// With e = 0 every part must be exactly where Blender put it.
const CARDS = {
  ai({ node, all }) {
    const brain = node('brain');
    const nodes = all('node_').map((m) => ({ m, light: glow(m, 0.55) }));
    const wires = all('wire_');
    wires.forEach((w) => glow(w, 0.4));
    const paths = wires.map(pathOf);
    const signals = runners(brain, 6, '#ffd27a', 0.055);
    const bits = [...all('cube_'), ...all('orb_')].map((m, i) => ({ m, home: m.position.clone(), rot: m.rotation.clone(), i }));
    const turn = brain.rotation.y;
    return (t, e) => {
      brain.rotation.y = turn + Math.sin(t * 0.9) * 0.38 * e;
      nodes.forEach(({ m, light }, i) => {
        const beat = Math.max(0, Math.sin(t * 3 - i * 0.75)) * e;
        light.emissiveIntensity = 0.55 + beat * 1.1;
        m.scale.setScalar(1 + beat * 0.28);
      });
      signals.forEach((ball, i) => {
        const trip = t * 0.8 + i * 0.37;
        ride(ball, paths[(Math.floor(trip) * 5 + i * 3) % paths.length], trip % 1, e);
      });
      bits.forEach(({ m, home, rot, i }) => {
        m.position.set(home.x + Math.sin(t * 0.8 + i) * 0.07 * e, home.y + Math.sin(t * 1.3 + i * 1.9) * 0.14 * e, home.z);
        m.rotation.set(rot.x + Math.sin(t * 0.7 + i) * 0.5 * e, rot.y + Math.sin(t * 0.5 + i * 2) * 0.9 * e, rot.z);
      });
    };
  },

  automation({ root, node, all }) {
    const gear = node('gear');
    const arrow = node('arrow');
    const check = node('check');
    const paths = all('cable_').map(pathOf);
    const packets = runners(node('cable_0').parent, 4, '#f7a21b', 0.125);
    const windows = ['win_a', 'win_b', 'win_c'].map((n) => ({ g: node(n), y: node(n).position.y }));
    const LOOP = 2.4;
    return (t, e) => {
      const u = (t % LOOP) / LOOP;
      gear.rotation.z = -Math.sin(t * 1.1) * 1.6 * e;
      arrow.position.x = Math.sin(t * 5.2) * 0.05 * e;
      // both source windows send at once; the packets pass the badges and reach the last window
      ride(packets[0], paths[0], u / 0.35, e);
      ride(packets[1], paths[1], (u - 0.42) / 0.35, e);
      ride(packets[2], paths[2], u / 0.35, e);
      ride(packets[3], paths[3], (u - 0.42) / 0.35, e);
      check.scale.setScalar(1 + bump(u, 0.82, 0.1) * 0.32 * e);
      windows.forEach(({ g, y }, i) => {
        g.position.y = y + Math.sin(t * 1.6 + i * 2.1) * 0.05 * e;
      });
      root.rotation.y = Math.sin(t * 0.7) * 0.1 * e;
    };
  },

  frontend({ root, node, all }) {
    const devices = ['monitor', 'tablet', 'phone'].map((name) => ({
      g: node(name),
      y: node(name).position.y,
      blocks: all(`block_${name}_`).filter((o) => !o.isMesh),
    }));
    const LOOP = 4.2;
    return (t, e) => {
      const u = t % LOOP;
      devices.forEach(({ g, y, blocks }, d) => {
        g.position.y = y + Math.sin(t * 1.4 + d * 1.5) * 0.05 * e;
        blocks.forEach((b, i) => {
          // the page clears, then builds itself again: monitor first, phone last
          const out = 1 - smooth(0.25 + d * 0.12, 0.55 + d * 0.12, u);
          const back = pop((u - 0.8 - d * 0.55 - i * 0.16) / 0.45);
          b.scale.setScalar(Math.max(0.001, mix(1, u < 0.8 + d * 0.55 + i * 0.16 ? out : back, e)));
        });
      });
      root.rotation.y = Math.sin(t * 0.7) * 0.12 * e;
    };
  },

  domain({ node, all }) {
    const spin = node('spin');
    const link = node('link');
    const site = node('site');
    const siteY = site.position.y;
    const linkZ = link.rotation.z;
    const paths = all('route_').map(pathOf);
    const dots = runners(spin, 6, '#ffd27a', 0.085);
    let angle = 0;
    return (t, e, dt, active) => {
      // spins freely, then carries on to the nearest full turn so it stops as it started
      if (active) angle += dt * 0.9;
      else angle += (Math.round(angle / (Math.PI * 2)) * Math.PI * 2 - angle) * (1 - Math.exp(-dt * 5));
      spin.rotation.y = angle;
      dots.forEach((ball, i) => {
        const trip = t * 0.75 + i * 0.41;
        ride(ball, paths[(Math.floor(trip) * 7 + i * 3) % paths.length], trip % 1, e);
      });
      site.position.y = siteY + Math.sin(t * 1.7) * 0.09 * e;
      link.rotation.z = linkZ + Math.sin(t * 3) * 0.16 * e;
      link.scale.setScalar(1 + Math.max(0, Math.sin(t * 3)) * 0.1 * e);
      return Math.abs(angle % (Math.PI * 2)) > 0.002; // still settling
    };
  },

  cloud({ node, all }) {
    const rocket = node('rocket');
    const home = rocket.position.clone();
    const tiltZ = rocket.rotation.z;
    const way = new THREE.Vector3(-Math.sin(tiltZ), Math.cos(tiltZ), 0);
    const flame = node('flame');
    const fire = glow(node('fire'), 0.7);
    const lights = all('led_').map((m) => ({ m, light: glow(m, 0.25) }));
    const paths = [pathOf(node('cable_l')), pathOf(node('cable_r'))];
    const drops = runners(node('cable_l').parent, 6, '#ffd27a', 0.13);
    const mark = node('shield_check');
    const cloud = node('cloud');
    const cloudY = cloud.position.y;
    const LOOP = 3.6;
    return (t, e) => {
      const u = (t % LOOP) / LOOP;
      // shake, lift off and shrink into the distance, then come back in from below
      const shake = bump(u, 0.12, 0.1) * Math.sin(t * 60) * 0.025;
      const up = smooth(0.16, 0.5, u) ** 2 * 1.5;
      const back = smooth(0.62, 0.92, u);
      const away = u < 0.56;
      const along = away ? up : (back - 1) * 1.1;
      const size = away ? 1 - smooth(0.36, 0.52, u) : back;
      rocket.position.copy(home).addScaledVector(way, along * e);
      rocket.position.x += shake * e;
      rocket.scale.setScalar(Math.max(0.001, mix(1, size, e)));
      const push = away ? smooth(0.05, 0.2, u) : 1 - back;
      flame.scale.set(1 + push * 0.25 * e, 1 + (push * 0.7 + Math.sin(t * 34) * 0.12) * e, 1 + push * 0.25 * e);
      fire.emissiveIntensity = 0.7 + push * 0.8 * e;
      lights.forEach(({ light }, i) => {
        light.emissiveIntensity = 0.25 + (Math.sin(t * 7 + i * 2.3) > 0.1 ? 1.3 : 0) * e;
      });
      drops.forEach((ball, i) => ride(ball, paths[i % 2], (t * 0.7 + i / 6) % 1, e, 0.95));
      mark.scale.setScalar(1 + Math.max(0, Math.sin(t * 2.6)) * 0.13 * e);
      cloud.position.y = cloudY + Math.sin(t * 1.3) * 0.05 * e;
    };
  },
};

// ---------- one card on the page ----------

// Prepares model `name` for a 2D canvas. Call resize() to draw its first picture.
export default async function mountCard(name, canvas) {
  shared ??= load().catch((error) => {
    shared = null; // a later card may try again
    throw error;
  });
  const { renderer, scene, sun, floor, cards, camera } = await shared;

  const root = cards[name];
  const names = [];
  root.traverse((o) => names.push(o));
  const animate = CARDS[name]({
    root,
    node: (n) => names.find((o) => o.name === n),
    all: (prefix) =>
      names
        .filter((o) => o.name.startsWith(prefix))
        .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })),
  });

  const pen = canvas.getContext('2d');
  const view = { w: 0, h: 0 };
  let raf = 0;
  let last = 0;
  let t = 0;
  let energy = 0;
  let active = false;
  let dark = false;

  function draw() {
    if (!view.w) return;
    if (renderer.domElement.width < view.w || renderer.domElement.height < view.h) {
      renderer.setSize(Math.max(renderer.domElement.width, view.w), Math.max(renderer.domElement.height, view.h), false);
    }
    camera.aspect = view.w / view.h;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(FRAME.h / 2 / half, FRAME.w / 2 / half / camera.aspect);
    camera.position.set(0, distance * Math.sin(PITCH), distance * Math.cos(PITCH));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    scene.environmentIntensity = dark ? 0.45 : 0.62;
    sun.intensity = dark ? 1.8 : 2.1;
    floor.material.opacity = dark ? 0.55 : 0.26;

    scene.add(root);
    renderer.setViewport(0, 0, view.w, view.h);
    renderer.setScissor(0, 0, view.w, view.h);
    renderer.setScissorTest(true);
    renderer.render(scene, camera);
    scene.remove(root);
    // WebGL's first row is at the bottom of its canvas
    pen.clearRect(0, 0, view.w, view.h);
    pen.drawImage(renderer.domElement, 0, renderer.domElement.height - view.h, view.w, view.h, 0, 0, view.w, view.h);
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    energy = active ? Math.min(1, energy + dt / 0.45) : Math.max(0, energy - dt / 0.6);
    if (energy > 0) t += dt;
    const settling = animate(t, energy * energy * (3 - 2 * energy), dt, active);
    draw();
    if (energy > 0 || settling) raf = requestAnimationFrame(frame);
    else t = 0;
  }

  const card = {
    move(on) {
      active = on;
      if (raf || (!on && energy === 0)) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    setDark(value) {
      dark = value;
      if (!raf) draw();
    },
    resize() {
      const dpr = Math.min(DPR[1], Math.max(DPR[0], window.devicePixelRatio || 1));
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h || (w === view.w && h === view.h)) return;
      canvas.width = view.w = w;
      canvas.height = view.h = h;
      if (!raf) draw();
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
  };
  animate(0, 0, 0, false);
  return card;
}
