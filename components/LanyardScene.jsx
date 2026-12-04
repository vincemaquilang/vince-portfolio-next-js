'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  BallCollider,
  CuboidCollider,
  Physics,
  RigidBody,
  useRopeJoint,
  useSphericalJoint,
} from '@react-three/rapier';
import { makeLanyardTextures, STRAP_PERIOD, STRAP_W } from './lanyardTextures';
import { whenRevealed } from './siteReveal';

// 3D ID badge on a lanyard: a physics rope (Rapier) holding a card you can grab, fling
// and click to flip. World units are 100 CSS px, with (0, 0) at the stage's top-left
// corner and y pointing up, so sizes match the page exactly.

export const PX = 100;
export const CLASP = 0.3; // strap end to badge top, world units
const FOV = 25;
const THICKNESS = 0.035;
const RADIUS = 0.16;
const START_DELAY = 1200; // let the preloader fade out first (no intro)
const AFTER_INTRO = 350; // drop in just after the intro dissolves into the hero
const RIBBON_POINTS = 48;

// Camera straight on, placed so one world unit is exactly PX pixels at z = 0.
function StageCamera() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(() => {
    const w = size.width / PX;
    const h = size.height / PX;
    camera.fov = FOV;
    camera.aspect = size.width / size.height;
    camera.position.set(w / 2, -h / 2, h / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    camera.rotation.set(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function useCardGeometry(w, h) {
  return useMemo(() => {
    const shape = roundedRect(w, h, RADIUS * (w / 2.5));
    const face = new THREE.ShapeGeometry(shape, 10);
    const pos = face.attributes.position;
    const uv = face.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
    const body = new THREE.ExtrudeGeometry(shape, { depth: THICKNESS, bevelEnabled: false, curveSegments: 10 });
    body.translate(0, 0, -THICKNESS / 2);
    return { face, body };
  }, [w, h]);
}

// Flat strap that always faces the camera, rebuilt along the rope every frame.
function useRibbon() {
  return useMemo(() => {
    const n = RIBBON_POINTS;
    const g = new THREE.BufferGeometry();
    const normals = new Float32Array(n * 6);
    for (let i = 0; i < n * 2; i++) normals[i * 3 + 2] = 1;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 4), 2));
    const index = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(index);
    return g;
  }, []);
}

const tmp = {
  ray: new THREE.Vector3(),
  dir: new THREE.Vector3(),
  side: new THREE.Vector3(),
  tangent: new THREE.Vector3(),
  quat: new THREE.Quaternion(),
  fwd: new THREE.Vector3(),
  top: new THREE.Vector3(),
};

function setCursor(state) {
  const root = document.documentElement;
  root.classList.toggle('lanyard3d-grab', state === 'grab');
  root.classList.toggle('lanyard3d-grabbing', state === 'grabbing');
}

function Band({ layout, textures, controls }) {
  const { anchor, seg, w, h } = layout;
  const fixed = useRef(null);
  const j1 = useRef(null);
  const j2 = useRef(null);
  const j3 = useRef(null);
  const card = useRef(null);
  const ribbonGeo = useRibbon();
  const { face, body } = useCardGeometry(w, h);
  const [dragged, setDragged] = useState(null);
  const hovered = useRef(false);
  const target = useRef(0); // yaw the badge settles to: 0 = front, PI = back
  const press = useRef(null);

  const curve = useMemo(() => {
    const c = new THREE.CatmullRomCurve3(Array.from({ length: 5 }, () => new THREE.Vector3()));
    c.curveType = 'chordal';
    return c;
  }, []);
  const points = useMemo(() => Array.from({ length: RIBBON_POINTS }, () => new THREE.Vector3()), []);

  useRopeJoint(fixed, j1, [[0, 0, 0], [0, 0, 0], seg]);
  useRopeJoint(j1, j2, [[0, 0, 0], [0, 0, 0], seg]);
  useRopeJoint(j2, j3, [[0, 0, 0], [0, 0, 0], seg]);
  useSphericalJoint(j3, card, [[0, 0, 0], [0, h / 2 + CLASP, 0]]);

  useEffect(() => {
    controls.current = {
      flip() {
        target.current = target.current ? 0 : Math.PI;
        card.current?.wakeUp();
      },
    };
    return () => {
      controls.current = null;
      setCursor(null);
    };
  }, [controls]);

  useFrame((state, delta) => {
    const c = card.current;
    if (!c || !j1.current || !j2.current || !j3.current || !fixed.current) return;

    if (dragged) {
      // where the pointer meets the z = 0 plane
      const { ray, dir } = tmp;
      ray.set(state.pointer.x, state.pointer.y, 0.5).unproject(state.camera);
      dir.copy(ray).sub(state.camera.position).normalize();
      ray.copy(state.camera.position).addScaledVector(dir, -state.camera.position.z / dir.z);
      let x = ray.x - dragged.x;
      let y = ray.y - dragged.y;
      // keep the card within reach of the strap so the rope never over-stretches
      const reach = seg * 3 * 1.04;
      const dx = x - anchor.x;
      const dy = y + h / 2 + CLASP - anchor.y;
      const d = Math.hypot(dx, dy);
      if (d > reach) {
        x = anchor.x + (dx / d) * reach;
        y = anchor.y + (dy / d) * reach - h / 2 - CLASP;
      }
      [fixed, j1, j2, j3, card].forEach((r) => r.current.wakeUp());
      c.setNextKinematicTranslation({ x, y, z: 0 });
    } else {
      // turn back to the chosen face (sideways throws spin it)
      const r = c.rotation();
      tmp.quat.set(r.x, r.y, r.z, r.w);
      tmp.fwd.set(0, 0, 1).applyQuaternion(tmp.quat);
      const yaw = Math.atan2(tmp.fwd.x, tmp.fwd.z);
      const err = Math.atan2(Math.sin(yaw - target.current), Math.cos(yaw - target.current));
      if (!c.isSleeping() || Math.abs(err) > 0.05) {
        const av = c.angvel();
        c.setAngvel({ x: av.x, y: av.y - err * 0.22, z: av.z }, true);
      }
    }

    // smooth the middle links so the strap doesn't jitter
    for (const ref of [j1, j2]) {
      const t = ref.current.translation();
      if (!ref.current.lerped) ref.current.lerped = new THREE.Vector3(t.x, t.y, t.z);
      const gap = Math.max(0.1, Math.min(1, ref.current.lerped.distanceTo(t)));
      ref.current.lerped.lerp(t, Math.min(1, delta * (10 + gap * 40)));
    }

    // strap: clasp -> links -> anchor -> straight on up off the stage
    const f = fixed.current.translation();
    curve.points[0].copy(j3.current.translation());
    curve.points[1].copy(j2.current.lerped);
    curve.points[2].copy(j1.current.lerped);
    curve.points[3].set(f.x, f.y, f.z);
    curve.points[4].set(f.x, f.y + 3, f.z);
    for (let i = 0; i < RIBBON_POINTS; i++) curve.getPoint(i / (RIBBON_POINTS - 1), points[i]);

    const pos = ribbonGeo.attributes.position.array;
    const uv = ribbonGeo.attributes.uv.array;
    const half = STRAP_W / PX / 2;
    const period = STRAP_PERIOD / PX;
    let dist = 0;
    for (let i = 0; i < RIBBON_POINTS; i++) {
      const p = points[i];
      if (i > 0) dist += p.distanceTo(points[i - 1]);
      tmp.tangent
        .copy(points[Math.min(i + 1, RIBBON_POINTS - 1)])
        .sub(points[Math.max(i - 1, 0)])
        .normalize();
      tmp.side.set(tmp.tangent.y, -tmp.tangent.x, 0).normalize().multiplyScalar(half);
      pos.set([p.x - tmp.side.x, p.y - tmp.side.y, p.z - 0.01, p.x + tmp.side.x, p.y + tmp.side.y, p.z - 0.01], i * 6);
      uv.set([0, dist / period, 1, dist / period], i * 4);
    }
    ribbonGeo.attributes.position.needsUpdate = true;
    ribbonGeo.attributes.uv.needsUpdate = true;
  });

  const linkProps = { type: 'dynamic', canSleep: true, colliders: false, angularDamping: 2, linearDamping: 2 };
  // start with the strap laid out sideways so the badge drops in with a swing
  const at = (i) => [anchor.x + i * seg * 0.9, anchor.y, 0];

  function onDown(e) {
    e.stopPropagation();
    try {
      e.target.setPointerCapture(e.pointerId);
    } catch {
      // pointer already gone; the drag still works while it stays over the hero
    }
    const t = card.current.translation();
    press.current = { x: e.clientX, y: e.clientY, at: performance.now() };
    setDragged({ x: e.point.x - t.x, y: e.point.y - t.y });
    setCursor('grabbing');
  }

  function onUp(e) {
    if (!dragged) return;
    try {
      e.target.releasePointerCapture?.(e.pointerId);
    } catch {
      // not captured
    }
    setDragged(null);
    setCursor(hovered.current ? 'grab' : null);
    // a click without a real drag flips the badge over
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 5 && performance.now() - p.at < 450) {
      controls.current?.flip();
    }
  }

  const metal = { color: '#25252a', metalness: 0.7, roughness: 0.35 };

  return (
    <>
      <RigidBody ref={fixed} type="fixed" position={[anchor.x, anchor.y, 0]} colliders={false} />
      <RigidBody ref={j1} position={at(1)} {...linkProps}>
        <BallCollider args={[0.1]} />
      </RigidBody>
      <RigidBody ref={j2} position={at(2)} {...linkProps}>
        <BallCollider args={[0.1]} />
      </RigidBody>
      <RigidBody ref={j3} position={at(3)} {...linkProps}>
        <BallCollider args={[0.1]} />
      </RigidBody>
      <RigidBody
        ref={card}
        position={[anchor.x + 3 * seg * 0.9, anchor.y - h / 2 - CLASP, 0]}
        {...linkProps}
        type={dragged ? 'kinematicPosition' : 'dynamic'}
      >
        <CuboidCollider args={[w / 2, h / 2, THICKNESS / 2]} />
        <group
          onPointerOver={(e) => {
            e.stopPropagation();
            hovered.current = true;
            if (!dragged) setCursor('grab');
          }}
          onPointerOut={() => {
            hovered.current = false;
            if (!dragged) setCursor(null);
          }}
          onPointerDown={onDown}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <mesh geometry={body}>
            <meshStandardMaterial color="#141416" roughness={0.5} metalness={0.1} />
          </mesh>
          <mesh geometry={face} position={[0, 0, THICKNESS / 2 + 0.002]}>
            <meshStandardMaterial
              map={textures.front}
              emissive="#ffffff"
              emissiveMap={textures.front}
              emissiveIntensity={0.55}
              roughness={0.32}
              metalness={0.05}
            />
          </mesh>
          <mesh geometry={face} position={[0, 0, -THICKNESS / 2 - 0.002]} rotation={[0, Math.PI, 0]}>
            <meshStandardMaterial
              map={textures.back}
              emissive="#ffffff"
              emissiveMap={textures.back}
              emissiveIntensity={0.55}
              roughness={0.32}
              metalness={0.05}
            />
          </mesh>
          {/* clasp: end cap on the strap, swivel hook, split ring through the hole */}
          <mesh position={[0, h / 2 + CLASP - 0.04, 0]}>
            <boxGeometry args={[0.28, 0.12, 0.07]} />
            <meshStandardMaterial {...metal} />
          </mesh>
          <mesh position={[0, h / 2 + 0.15, 0]} scale={[1, 2.1, 1]}>
            <torusGeometry args={[0.05, 0.014, 10, 28]} />
            <meshStandardMaterial {...metal} />
          </mesh>
          <mesh position={[0, h / 2 - 0.08, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.13, 0.016, 10, 36]} />
            <meshStandardMaterial {...metal} />
          </mesh>
        </group>
      </RigidBody>
      <mesh geometry={ribbonGeo} frustumCulled={false}>
        <meshStandardMaterial map={textures.strap} side={THREE.DoubleSide} roughness={0.85} emissive="#ffffff" emissiveMap={textures.strap} emissiveIntensity={0.45} />
      </mesh>
    </>
  );
}

export default function LanyardScene({ layout, eventSource, controls, visible }) {
  const [textures, setTextures] = useState(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let made = null;
    makeLanyardTextures().then((t) => {
      made = t;
      if (!cancelled) setTextures(t);
    });
    const stopWaiting = whenRevealed(() => setStarted(true), START_DELAY, AFTER_INTRO);
    return () => {
      cancelled = true;
      stopWaiting();
      if (made) Object.values(made).forEach((t) => t.dispose());
    };
  }, []);

  // remount the physics when the layout really changes (strap length, anchor, card size)
  const key = `${layout.anchor.x.toFixed(2)}|${layout.seg.toFixed(3)}|${layout.w}`;

  return (
    <Canvas
      flat
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true }}
      camera={{ fov: FOV, near: 0.1, far: 500 }}
      eventSource={eventSource}
      eventPrefix="client"
      frameloop={visible ? 'always' : 'never'}
    >
      <StageCamera />
      <ambientLight intensity={1.1} />
      <directionalLight position={[4, 5, 10]} intensity={1.3} />
      <directionalLight position={[-6, -3, 6]} intensity={0.45} />
      <Suspense fallback={null}>
        {textures && (
          <Physics gravity={[0, -40, 0]} timeStep={1 / 60} interpolate paused={!started || !visible}>
            <Band key={key} layout={layout} textures={textures} controls={controls} />
          </Physics>
        )}
      </Suspense>
    </Canvas>
  );
}
