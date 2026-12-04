'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  applySky,
  fireflyFragment,
  fireflyVertex,
  glowFragment,
  glowVertex,
  HILL_LAYERS,
  hillFragment,
  hillVertex,
  landFragment,
  landVertex,
  lanternFragment,
  lanternVertex,
  MAX_LIGHTS,
  MAX_RIPPLES,
  skyAt,
  skyFragment,
  skyUniforms,
  skyVertex,
  waterFragment,
  waterVertex,
} from './introShaders';
import {
  ENTER_SPOT,
  EXPLORE,
  exploreFov,
  LANTERN_SPOTS,
  panLimit,
  PHOTO,
  SHORE_DIR,
  SHORE_POINT,
} from './introLayout';

// Dusk Lanterns: a procedural golden-hour lake. The gate (IntroGate.jsx) owns all text
// and buttons; this canvas only draws, and positions the gate's lantern buttons over
// the 3D lanterns through `bridge`.

const EXIT_SECONDS = 2.6;
const MAX_FIREFLIES = 200;

export const TIERS = {
  high: { dpr: 1.5, fireflies: 200, ripples: true },
  mid: { dpr: 1.25, fireflies: 60, ripples: true },
  low: { dpr: 1, fireflies: 40, ripples: false },
};
const STEP_DOWN = { high: 'mid', mid: 'low', low: 'low' };

const PAPER = ['#ffb766', '#ffa851', '#ffc07a', '#ffb05e', '#ffbd70', '#ffa95a', '#ffc585'];
const PAROL = ['#ff4d42', '#ffc23d', '#ff7a3d', '#ff5fa2', '#4fd17a', '#5aa8ff', '#fff1d0'];
const ENTER_COLOR = '#ffb04a';

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const damp = (dt, rate) => 1 - Math.exp(-dt * rate);

// ---------------------------------------------------------------------------

function Sky({ uniforms }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [uniforms]
  );
  const ref = useRef(null);
  useFrame(({ camera }) => ref.current?.position.copy(camera.position));
  return (
    <mesh ref={ref} material={mat} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[600, 32, 16]} />
    </mesh>
  );
}

function Hills({ sky }) {
  const layers = useMemo(() => {
    const fog = sky.horizon.clone().lerp(sky.low, 0.5);
    const near = new THREE.Color('#06070b').lerp(new THREE.Color('#1b2414'), sky.day);
    const far = new THREE.Color('#0b0d18').lerp(new THREE.Color('#3a4a5a'), sky.day);
    return HILL_LAYERS.map((l, i) => {
      const base = i === 0 ? near : near.clone().lerp(far, i / (HILL_LAYERS.length - 1));
      const color = base.clone().lerp(fog, l.fog);
      const width = 900 + i * 500;
      const geo = new THREE.PlaneGeometry(width, 90, 1, 1);
      geo.translate(0, 45, 0);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: color },
          uRim: { value: sky.low.clone().lerp(sky.horizon, 0.5) },
          uSeed: { value: l.seed },
          uHeight: { value: l.height },
          uBase: { value: l.base },
          uFreq: { value: l.freq },
        },
        vertexShader: hillVertex,
        fragmentShader: hillFragment,
      });
      return { geo, mat, z: l.z };
    });
  }, [sky]);
  useEffect(() => () => layers.forEach((l) => (l.geo.dispose(), l.mat.dispose())), [layers]);
  return layers.map((l, i) => <mesh key={i} geometry={l.geo} material={l.mat} position={[0, -1, l.z]} />);
}

function Water({ skyU, sky, lights, ripples, tier }) {
  const mat = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        ...skyU,
        uDeep: { value: new THREE.Color('#0d0b0c').lerp(new THREE.Color('#221d1a'), sky.day) },
        uShallow: { value: new THREE.Color('#15110f').lerp(new THREE.Color('#3a2c22'), sky.day) },
        uHillColor: { value: new THREE.Color('#06070b').lerp(new THREE.Color('#1b2414'), sky.day) },
        uLightPos: { value: lights.pos },
        uLightColor: { value: lights.color },
        uRipples: { value: ripples.list },
        uRippleOn: { value: 1 },
      },
      vertexShader: waterVertex,
      fragmentShader: waterFragment,
    });
    return m;
  }, [skyU, sky, lights, ripples]);
  useEffect(() => {
    mat.uniforms.uRippleOn.value = TIERS[tier].ripples ? 1 : 0;
  }, [mat, tier]);
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -150]}>
      <planeGeometry args={[1400, 1400, 1, 1]} />
    </mesh>
  );
}

function Land({ sky }) {
  const { geo, mat } = useMemo(() => {
    const [px, pz] = SHORE_POINT;
    const [dx, dz] = SHORE_DIR;
    const len = Math.hypot(dx, dz);
    const ux = dx / len;
    const uz = dz / len;
    const at = (t) => [px + ux * t, pz + uz * t];
    // a wobbly shoreline so the edge doesn't look ruled
    const pts = [];
    for (let t = -14; t <= 90; t += 2) {
      const [x, z] = at(t);
      const wob = Math.sin(t * 0.37) * 0.5 + Math.sin(t * 0.11 + 1) * 0.9;
      pts.push([x + wob, z]);
    }
    const shape = new THREE.Shape();
    pts.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
    const [fx, fz] = at(90);
    const [bx, bz] = at(-14);
    shape.lineTo(fx + 140, -fz);
    shape.lineTo(bx + 140, -bz);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 1.2,
      bevelEnabled: true,
      bevelThickness: 0.5,
      bevelSize: 0.9,
      bevelSegments: 3,
      curveSegments: 4,
    });
    g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uGrass: { value: new THREE.Color('#3a4a18') },
        uGrassLit: { value: new THREE.Color('#7d8f2e') },
        uDirt: { value: new THREE.Color('#6a5434') },
        uSunColor: { value: sky.sunColor.clone() },
        uSunDir: { value: sky.sunDir.clone() },
        uDay: { value: sky.day },
        uFog: { value: sky.horizon.clone().lerp(sky.low, 0.5) },
      },
      vertexShader: landVertex,
      fragmentShader: landFragment,
    });
    return { geo: g, mat: m };
  }, [sky]);
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat]);
  return <mesh geometry={geo} material={mat} position={[0, -0.9, 0]} />;
}

function lanternGeometry() {
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const y = t - 0.5;
    const r = 0.06 + 0.3 * Math.pow(Math.sin(Math.PI * t), 0.75);
    pts.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(pts, 18);
}

function parolGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.2 : 0.5;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i) s.lineTo(x, y);
    else s.moveTo(x, y);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  g.translate(0, 0, -0.04);
  return g;
}

function instanced(base, count) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  Object.entries(base.attributes).forEach(([k, a]) => g.setAttribute(k, a));
  g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('aParams', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4));
  g.setAttribute('aColor', new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3));
  g.instanceCount = count;
  return g;
}

function Lanterns({ world, parol }) {
  const { count, colors, cur, glow } = world.lanterns;
  const { shells, glows, shellMat, glowMat } = useMemo(() => {
    const base = parol ? parolGeometry() : lanternGeometry();
    const sh = instanced(base, count);
    const quad = new THREE.PlaneGeometry(2, 2);
    const gl = instanced(quad, count);
    for (let i = 0; i < count; i++) {
      colors[i].toArray(sh.attributes.aColor.array, i * 3);
      colors[i].toArray(gl.attributes.aColor.array, i * 3);
    }
    const sm = new THREE.ShaderMaterial({
      uniforms: { uParol: { value: parol ? 1 : 0 } },
      vertexShader: lanternVertex,
      fragmentShader: lanternFragment,
    });
    const gm = new THREE.ShaderMaterial({
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { shells: sh, glows: gl, shellMat: sm, glowMat: gm };
  }, [count, colors, parol]);

  useEffect(
    () => () => {
      shells.dispose();
      glows.dispose();
      shellMat.dispose();
      glowMat.dispose();
    },
    [shells, glows, shellMat, glowMat]
  );

  useFrame(({ camera }) => {
    const so = shells.attributes.aOffset.array;
    const sp = shells.attributes.aParams.array;
    const go = glows.attributes.aOffset.array;
    const gp = glows.attributes.aParams.array;
    for (let i = 0; i < count; i++) {
      const p = cur[i];
      so[i * 3] = go[i * 3] = p.x;
      so[i * 3 + 1] = go[i * 3 + 1] = p.y;
      so[i * 3 + 2] = go[i * 3 + 2] = p.z;
      const s = world.lanterns.scale[i] * world.lanterns.vis;
      const yaw = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
      sp[i * 4] = s;
      sp[i * 4 + 1] = 0.55 + glow[i] * 0.75;
      sp[i * 4 + 2] = yaw;
      sp[i * 4 + 3] = world.lanterns.roll[i];
      gp[i * 4] = s * (parol ? 1.5 : 1.25);
      gp[i * 4 + 1] = glow[i] * 0.85 * world.lanterns.vis;
    }
    shells.attributes.aOffset.needsUpdate = true;
    shells.attributes.aParams.needsUpdate = true;
    glows.attributes.aOffset.needsUpdate = true;
    glows.attributes.aParams.needsUpdate = true;
  });

  return (
    <>
      <mesh geometry={shells} material={shellMat} frustumCulled={false} />
      <mesh geometry={glows} material={glowMat} frustumCulled={false} renderOrder={2} />
    </>
  );
}

function Fireflies({ amount, tier, time }) {
  const pixelRatio = useThree((s) => s.viewport.dpr);
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_FIREFLIES * 3);
    const seed = new Float32Array(MAX_FIREFLIES * 4);
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < MAX_FIREFLIES; i++) {
      // most hang around the near bank, the rest over the water
      const nearBank = i % 3 !== 0;
      pos[i * 3] = nearBank ? 4 + rnd() * 14 : -14 + rnd() * 28;
      pos[i * 3 + 1] = 0.4 + rnd() * (nearBank ? 2.2 : 3);
      pos[i * 3 + 2] = nearBank ? -8 + rnd() * 22 : -26 + rnd() * 36;
      for (let k = 0; k < 4; k++) seed[i * 4 + k] = rnd();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: time, uPixelRatio: { value: 1 }, uAmount: { value: amount } },
      vertexShader: fireflyVertex,
      fragmentShader: fireflyFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geo: g, mat: m };
  }, [amount, time]);
  useEffect(() => {
    geo.setDrawRange(0, TIERS[tier].fireflies);
  }, [geo, tier]);
  useEffect(() => {
    mat.uniforms.uPixelRatio.value = pixelRatio;
  }, [mat, pixelRatio]);
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat]);
  if (amount < 0.02) return null;
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

// ---------------------------------------------------------------------------
// Camera, lantern motion, pointer input and the DOM bridge
// ---------------------------------------------------------------------------

function Director({ world, bridge, phase, focus, stageEl, tier, setTier, onReady, onExitDone, debugPose }) {
  const { camera, size, gl, setDpr } = useThree();
  const st = useRef(null);
  if (!st.current) {
    st.current = {
      pos: v3(EXPLORE.pos).add(new THREE.Vector3(0, 0.6, 4)),
      target: v3(EXPLORE.target),
      fov: exploreFov(size.width / size.height),
      crop: 0,
      pan: 0,
      panTarget: 0,
      look: new THREE.Vector2(),
      lookTarget: new THREE.Vector2(),
      exit: null,
      frames: 0,
      probe: { n: 0, sum: 0, done: false },
      ready: false,
      done: false,
      ripple: { i: 0, last: 0, lx: 1e9, lz: 1e9 },
      drag: null,
    };
  }
  const tmp = useMemo(
    () => ({
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      c: new THREE.Vector3(),
      fwd: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(),
      ray: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
      plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
      hit: new THREE.Vector3(),
    }),
    []
  );

  // pointer: parallax and ripples on mouse, drag to pan on touch (and mouse)
  useEffect(() => {
    if (!stageEl) return;
    const s = st.current;
    const rippleAt = (clientX, clientY, force) => {
      if (!TIERS[world.tier].ripples) return;
      const r = gl.domElement.getBoundingClientRect();
      tmp.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      tmp.ray.setFromCamera(tmp.ndc, camera);
      if (!tmp.ray.ray.intersectPlane(tmp.plane, tmp.hit)) return;
      if (tmp.hit.distanceTo(camera.position) > 70) return;
      const now = world.time.value;
      const rp = s.ripple;
      if (!force && (now - rp.last < 0.14 || Math.hypot(tmp.hit.x - rp.lx, tmp.hit.z - rp.lz) < 0.9)) return;
      rp.last = now;
      rp.lx = tmp.hit.x;
      rp.lz = tmp.hit.z;
      world.ripples.list[rp.i].set(tmp.hit.x, tmp.hit.z, now, force ? 1.3 : 0.8);
      rp.i = (rp.i + 1) % MAX_RIPPLES;
    };
    const down = (e) => {
      bridge.dragMoved = false;
      s.drag = { id: e.pointerId, x: e.clientX, pan: s.panTarget };
      if (e.pointerType !== 'mouse') rippleAt(e.clientX, e.clientY, true);
    };
    const move = (e) => {
      if (e.pointerType === 'mouse' && !(s.drag && bridge.dragMoved)) {
        s.lookTarget.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
        rippleAt(e.clientX, e.clientY, false);
      }
      const d = s.drag;
      if (d && d.id === e.pointerId) {
        const dx = e.clientX - d.x;
        if (Math.abs(dx) > 8) bridge.dragMoved = true;
        if (bridge.dragMoved) {
          const lim = panLimit(window.innerWidth / window.innerHeight);
          s.panTarget = THREE.MathUtils.clamp(d.pan - dx * (16 / window.innerWidth), -lim, lim);
        }
      }
    };
    const up = (e) => {
      if (s.drag && s.drag.id === e.pointerId) s.drag = null;
    };
    const leave = () => s.lookTarget.set(0, 0);
    stageEl.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    document.addEventListener('pointerleave', leave);
    return () => {
      stageEl.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.removeEventListener('pointerleave', leave);
    };
  }, [stageEl, bridge, camera, gl, tmp, world]);

  // exit glide starts from wherever the camera is now
  useEffect(() => {
    const s = st.current;
    if (phase === 'exit' && !s.exit) {
      const f = bridge.photoFrame || { width: window.innerWidth, height: window.innerHeight };
      const k = Math.max(f.width / PHOTO.width, f.height / PHOTO.height);
      const from = s.pos.clone();
      const to = v3(PHOTO.pos);
      const mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 1.6, 0));
      s.exit = {
        t: 0,
        curve: new THREE.QuadraticBezierCurve3(from, mid, to),
        fromTarget: s.target.clone(),
        fromFov: s.fov,
        full: [PHOTO.width * k, PHOTO.height * k],
      };
    }
  }, [phase, bridge]);

  useEffect(() => {
    setDpr(Math.min(window.devicePixelRatio || 1, TIERS[tier].dpr));
  }, [tier, setDpr]);

  useFrame((state, rawDt) => {
    const s = st.current;
    const dt = Math.min(rawDt, 1 / 20);
    const t = (world.time.value += dt);
    const aspect = size.width / size.height;
    const L = world.lanterns;

    // frame-time probe: step the quality down once if the first seconds run slow
    if (s.ready && !s.probe.done) {
      s.probe.n++;
      s.probe.sum += rawDt;
      if (s.probe.n >= 90) {
        s.probe.done = true;
        const avg = s.probe.sum / s.probe.n;
        world.fps = 1 / avg;
        if (avg > 1 / 40 && tier !== 'low') setTier(STEP_DOWN[tier]);
      }
    }

    // lanterns bob, roll and flicker; focus dims the others, hover brightens.
    // On the exit glide they rise like released sky lanterns and fade away.
    const release = s.exit && !s.exit.done ? s.crop : 0;
    L.vis = 1 - THREE.MathUtils.smoothstep(release, 0.5, 0.92);
    for (let i = 0; i < L.count; i++) {
      const b = L.base[i];
      const p = L.cur[i];
      p.set(
        b.x + Math.sin(t * 0.13 + i * 1.3) * 0.25,
        b.y + Math.sin(t * 0.6 + i * 1.7) * 0.13 + release * release * (4 + (i % 3)),
        b.z + Math.sin(t * 0.09 + i * 2.1) * 0.2
      );
      L.roll[i] = Math.sin(t * 0.9 + i) * 0.06;
      const flick = 0.9 + 0.07 * Math.sin(t * 7.1 + i * 3.3) + 0.05 * Math.sin(t * 13.7 + i);
      const hot = bridge.hover === i || bridge.attention === i || focus === i;
      const dim = focus != null && focus !== i ? 0.6 : 1;
      const want = L.power[i] * world.sky.lantern * flick * dim * (hot ? 1.45 : 1);
      L.glow[i] += (want - L.glow[i]) * damp(dt, 8);
      if (i < MAX_LIGHTS) {
        world.lights.pos[i].copy(p);
        world.lights.color[i].copy(L.colors[i]).multiplyScalar(L.glow[i] * 0.55 * L.vis);
      }
    }

    // ---- camera
    const fovE = exploreFov(aspect);
    const lim = panLimit(aspect);
    if (bridge.attention >= 0 && bridge.attention < L.count && !s.drag) {
      s.panTarget = THREE.MathUtils.clamp(L.base[bridge.attention].x * 0.6, -lim, lim);
    }
    s.pan += (s.panTarget - s.pan) * damp(dt, 3);
    s.look.lerp(s.lookTarget, damp(dt, 2.5));

    const want = tmp.a.set(EXPLORE.pos[0] + s.pan, EXPLORE.pos[1], EXPLORE.pos[2]);
    const wantT = tmp.b.set(EXPLORE.target[0] + s.pan, EXPLORE.target[1], EXPLORE.target[2]);
    let rate = phase === 'opening' ? 0.9 : 2.2;

    if (focus != null && L.cur[focus]) {
      const lp = L.cur[focus];
      want.lerp(lp, 0.2);
      wantT.copy(lp);
      const dist = want.distanceTo(lp);
      if (aspect > 1.1) wantT.x += dist * 0.22; // card on the right: lantern sits left
      else wantT.y -= dist * 0.2; // bottom sheet: lantern sits high
      rate = 2.4;
    }

    // ±4° / ±2° parallax from the mouse
    const dist = want.distanceTo(wantT);
    wantT.x += Math.tan(0.07) * dist * s.look.x;
    wantT.y -= Math.tan(0.035) * dist * s.look.y;

    if (debugPose === 'photo') {
      s.pos.set(...PHOTO.pos);
      s.target.set(...PHOTO.target);
      s.fov = PHOTO.fov;
      s.crop = 1;
      if (!s.exit) {
        const k = Math.max(size.width / PHOTO.width, size.height / PHOTO.height);
        s.exit = { done: true, full: [PHOTO.width * k, PHOTO.height * k] };
      }
    } else if (s.exit && !s.exit.done) {
      const e = s.exit;
      e.t = Math.min(1, e.t + dt / EXIT_SECONDS);
      const k = e.t < 0.5 ? 4 * e.t ** 3 : 1 - (-2 * e.t + 2) ** 3 / 2; // ease in-out cubic
      e.curve.getPoint(k, s.pos);
      s.target.copy(e.fromTarget).lerp(tmp.c.set(...PHOTO.target), Math.min(1, k * 1.15));
      s.fov = e.fromFov + (PHOTO.fov - e.fromFov) * k;
      s.crop = k;
      if (e.t >= 1 && !s.done) {
        s.done = true;
        onExitDone?.();
      }
    } else if (!s.exit) {
      s.pos.lerp(want, damp(dt, rate));
      s.target.lerp(wantT, damp(dt, rate));
      s.fov += (fovE - s.fov) * damp(dt, 3);
    }

    camera.position.copy(s.pos);
    camera.lookAt(s.target);
    camera.fov = s.fov;
    camera.near = 0.1;
    camera.far = 1400;
    if (s.crop > 0 && s.exit) {
      // mimic background-size: cover from the top-left corner, as the hero shows the photo
      const fw = size.width + (s.exit.full[0] - size.width) * s.crop;
      const fh = size.height + (s.exit.full[1] - size.height) * s.crop;
      camera.aspect = fw / fh;
      camera.setViewOffset(fw, fh, 0, 0, size.width, size.height);
    } else {
      camera.aspect = aspect;
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();

    // ---- place the gate's lantern buttons over the lanterns
    const btns = bridge.buttons;
    let centred = -1;
    let best = Infinity;
    for (let i = 0; i < L.count; i++) {
      const el = btns[i];
      if (!el) continue;
      const p = tmp.c.copy(L.cur[i]).project(camera);
      const behind = p.z > 1;
      const x = (p.x * 0.5 + 0.5) * size.width;
      const y = (-p.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.dataset.off = behind || x < -40 || x > size.width + 40 ? '1' : '';
      // hit area and label height follow the lantern's size on screen
      const d = Math.max(0.5, L.cur[i].distanceTo(camera.position));
      const r = Math.round(((L.scale[i] * 0.55) / (d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))) * (size.height / 2));
      // portrait phones fit nine lanterns across: a smaller floor keeps taps apart (still over 44px)
      const hit = Math.max(size.width < size.height ? 48 : 64, r * 2 + 12);
      if (el._hit !== hit) {
        el._hit = hit;
        el.style.setProperty('--hit', `${hit}px`);
      }
      const off = Math.abs(x - size.width / 2);
      if (i < L.count - 1 && !behind && off < best && off < size.width * 0.3) {
        best = off;
        centred = i;
      }
    }
    // on touch screens only the lantern nearest the middle shows its name
    // (re-applied when React re-renders a button's className)
    if (centred !== bridge.centred) btns[bridge.centred]?.classList.remove('is-centred');
    if (centred >= 0 && !btns[centred]?.classList.contains('is-centred')) btns[centred]?.classList.add('is-centred');
    bridge.centred = centred;

    s.frames++;
    if (s.frames === 3 && !s.ready) {
      s.ready = true;
      onReady?.();
    }
  });

  return null;
}

// ---------------------------------------------------------------------------

function World({ bridge, phase, focus, hours, parol, count, clients, stageEl, tier, setTier, onReady, onExitDone, debugPose }) {
  const sky = useMemo(() => skyAt(hours), [hours]);
  const time = useMemo(() => ({ value: 0 }), []);
  const skyU = useMemo(() => {
    const u = skyUniforms();
    u.uTime = time;
    applySky(u, sky);
    return u;
  }, [sky, time]);

  const world = useMemo(() => {
    const n = count + 1; // projects, then the "Enter portfolio" lantern
    const spots = [...LANTERN_SPOTS.slice(0, count), ENTER_SPOT];
    while (spots.length < n) spots.splice(spots.length - 1, 0, [((spots.length * 7) % 20) - 10, 2.6, -18 - spots.length * 3, 1]);
    const palette = parol ? PAROL : PAPER;
    const lanterns = {
      count: n,
      base: spots.map(v3),
      cur: spots.map(v3),
      scale: spots.map((s) => s[3]),
      roll: new Array(n).fill(0),
      vis: 1,
      glow: new Array(n).fill(0),
      power: spots.map((_, i) => (i === n - 1 ? 1.5 : clients[i] ? 1.25 : 1)),
      colors: spots.map((_, i) => new THREE.Color(i === n - 1 ? ENTER_COLOR : palette[i % palette.length])),
    };
    const lights = {
      pos: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3(0, -50, 0)),
      color: Array.from({ length: MAX_LIGHTS }, () => new THREE.Color(0, 0, 0)),
    };
    const ripples = { list: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0)) };
    return { lanterns, lights, ripples, sky, time, tier: 'high', fps: 0 };
  }, [count, clients, parol, sky, time]);
  world.tier = tier;
  bridge.world = world;

  return (
    <>
      <Sky uniforms={skyU} />
      <Hills sky={sky} />
      <Water skyU={skyU} sky={sky} lights={world.lights} ripples={world.ripples} tier={tier} />
      <Land sky={sky} />
      <Lanterns world={world} parol={parol} />
      <Fireflies amount={sky.fireflies} tier={tier} time={time} />
      <Director
        world={world}
        bridge={bridge}
        phase={phase}
        focus={focus}
        stageEl={stageEl}
        tier={tier}
        setTier={setTier}
        onReady={onReady}
        onExitDone={onExitDone}
        debugPose={debugPose}
      />
    </>
  );
}

export function detectTier() {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 8;
  if (cores <= 4 || mem <= 3) return 'low';
  return coarse || window.innerWidth < 768 ? 'mid' : 'high';
}

export default function IntroScene({ initialTier, onContextLost, ...props }) {
  const [tier, setTier] = useState(initialTier || 'high');
  return (
    <Canvas
      dpr={1}
      gl={{ antialias: tier !== 'low', alpha: false, powerPreference: 'high-performance' }}
      camera={{ fov: 55, near: 0.1, far: 1400, position: EXPLORE.pos }}
      frameloop="always"
      onCreated={(state) => {
        const { gl } = state;
        if (process.env.NODE_ENV !== 'production') window.__introR3F = state;
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          onContextLost?.();
        });
      }}
    >
      <World {...props} tier={tier} setTier={setTier} />
    </Canvas>
  );
}
