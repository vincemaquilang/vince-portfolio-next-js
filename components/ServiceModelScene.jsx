'use client';

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';

// The Full-Stack card's 3D scene: data travels from the database to the laptop, the code
// types itself, then the chart and the form fill in. The model is built by
// blender/services_scene.py; the names used below are the object names in that script.
// webp files are cached for a year, so give a new export a new number.
const MODEL = '/models/services-1.glb';
const SHADE = '/models/services-1-shade.webp';

const ORANGE = new THREE.Color('#f2720c');
const OFF = new THREE.Color('#8d8782');
const CENTRE = new THREE.Vector3(0.02, 1.02, 0);
const PITCH = 0.42; // camera angle above the scene, in radians
const FRAME = { w: 7.4, h: 5.2 }; // what must always fit in view
const RUN_SECONDS = 3.4;
const TAP = 6; // px a pointer may move and still count as a press

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => 1 - (1 - clamp(v)) ** 3;
const pop = (v) => {
  const t = clamp(v) - 1;
  return 1 + 2.4 * t ** 3 + 1.4 * t ** 2;
};

const curve = (...points) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
const TO_LAPTOP = curve([-2.3, 1.25, 0.7], [-1.7, 1.85, 1.1], [-0.95, 1.2, 1.2], [-0.5, 0, 0.9]);
const TO_CHART = curve([-0.3, 2, 0.1], [-0.75, 2.75, 0.5], [-1.4, 2.95, 0.4], [-1.75, 2.5, 0]);
const TO_FORM = curve([0.9, 1.9, 0], [1.3, 2.75, 0.4], [1.95, 2.8, 0.4], [2.3, 2.2, 0]);

const draco = new DRACOLoader().setDecoderPath('/draco/');

function buildRig(source, shade) {
  shade.flipY = false;
  shade.colorSpace = THREE.SRGBColorSpace;
  shade.generateMipmaps = false; // smaller mip levels would bleed neighbouring pieces together
  shade.minFilter = THREE.LinearFilter;
  shade.needsUpdate = true;

  const scene = source.clone(true);
  const node = (name) => scene.getObjectByName(name);
  const clay = new THREE.MeshStandardMaterial({ vertexColors: true, map: shade, roughness: 0.5 });
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.material = clay;
    o.castShadow = o.receiveShadow = true;
  });

  const parts = ['laptop', 'db', 'chart', 'form', 'toggle'].map((name, i) => {
    const g = node(name);
    g.userData = { home: g.position.clone(), rx: g.rotation.x, ry: g.rotation.y, hover: 0, phase: i * 1.7 };
    return g;
  });
  const [laptop, db, chart, form, toggle] = parts;

  const layers = [0, 1, 2, 3, 4].map((i) => node(`db_layer_${i}`));
  const rings = [1, 3].map((i) => {
    const mesh = layers[i].children[0];
    mesh.material = clay.clone();
    mesh.material.emissive.copy(ORANGE);
    return mesh.material;
  });

  const code = [];
  laptop.traverse((o) => {
    if (!o.name.startsWith('code_')) return;
    o.material = clay.clone();
    o.material.emissive.fromBufferAttribute(o.geometry.attributes.color, 0);
    o.material.emissiveIntensity = 0.3;
    o.castShadow = false;
    o.userData.at = Number(o.name.split('_')[1]) + (o.position.x + 1) * 0.35;
    code.push(o);
  });

  // these two turn grey when the laptop is off
  const button = node('send_button');
  const track = node('track');
  for (const o of [button, track]) {
    o.material = new THREE.MeshStandardMaterial({ color: ORANGE, map: shade, roughness: 0.45 });
  }

  const dotGeometry = new THREE.SphereGeometry(0.075, 16, 12);
  const dotMaterial = new THREE.MeshStandardMaterial({
    color: ORANGE,
    roughness: 0.4,
    emissive: ORANGE,
    emissiveIntensity: 0.35,
  });
  const dots = Array.from({ length: 12 }, () => {
    const dot = new THREE.Mesh(dotGeometry, dotMaterial);
    dot.castShadow = true;
    return dot;
  });

  const send = node('send');
  const knob = node('knob');
  const bars = [0, 1, 2, 3].map((i) => node(`bar_${i}`));

  const root = new THREE.Group();
  root.add(...parts, ...dots); // moves the parts out of `scene`, so find everything before this
  return {
    root, parts, laptop, db, chart, form, toggle, layers, rings, code, button, track, dots, send, knob, bars,
    layerGap: layers[1].position.y,
    sendZ: send.position.z,
  };
}

// p is how far the run has got: 0 = off, 1 = everything running
function animate(rig, s, t, dt, on) {
  const k = 1 - Math.exp(-dt * 7);
  s.p = clamp(s.p + (on ? dt / RUN_SECONDS : -dt / 0.8));
  s.power += (Number(on) - s.power) * (1 - Math.exp(-dt * 14));
  const { p } = s;

  // turn with the mouse or a drag, then ease back
  if (!s.drag && t - s.releasedAt > 1.2) s.spinTo *= Math.exp(-dt * 1.6);
  s.spin += (s.spinTo + (s.drag ? 0 : s.look * 0.24) - s.spin) * k;
  s.tilt += (s.tiltTo - s.tilt) * k;
  rig.root.rotation.set(s.tilt, s.spin + Math.sin(t * 0.5) * 0.05, 0);

  for (const g of rig.parts) {
    const u = g.userData;
    const big = g === rig.laptop;
    u.hover += (Number(g === s.over) - u.hover) * k;
    const bob = Math.sin(t * 1.15 + u.phase) * (big ? 0.04 : 0.075);
    g.position.set(u.home.x, u.home.y + bob + u.hover * 0.08, u.home.z + u.hover * 0.12);
    g.rotation.set(u.rx, u.ry, Math.cos(t * 0.9 + u.phase) * 0.018);
    g.scale.setScalar(1 + u.hover * (big ? 0.02 : 0.07));
  }

  rig.layers.forEach((layer, i) => {
    layer.position.y = i * (rig.layerGap + rig.db.userData.hover * 0.09);
  });
  rig.rings.forEach((material, i) => {
    material.emissiveIntensity = 0.6 * Math.max(0, Math.sin(clamp((p - 0.03 - i * 0.06) / 0.3) * Math.PI));
  });
  for (const line of rig.code) {
    line.scale.x = Math.max(0.001, ease((p - 0.24 - line.userData.at * 0.052) / 0.08));
    line.visible = line.scale.x > 0.01;
  }
  rig.bars.forEach((bar, i) => {
    const wave = rig.chart.userData.hover * 0.12 * Math.sin(t * 5 + i * 1.3);
    bar.scale.y = 0.22 + 0.78 * pop((p - 0.66 - i * 0.045) / 0.16) + wave;
  });
  rig.button.material.color.lerpColors(OFF, ORANGE, ease((p - 0.8) / 0.14));
  rig.send.scale.setScalar(0.86 + 0.14 * pop((p - 0.8) / 0.16));
  rig.send.position.z = rig.sendZ - rig.form.userData.hover * 0.045 * (0.5 + 0.5 * Math.sin(t * 6));
  rig.track.material.color.lerpColors(OFF, ORANGE, s.power);
  rig.knob.position.x = -0.25 + 0.5 * s.power;

  rig.dots.forEach((dot, i) => {
    let path;
    let u;
    if (p === 1) {
      path = [TO_LAPTOP, TO_CHART, TO_FORM][i % 3]; // a slow trickle while it runs
      u = i < 3 ? ((t * 0.16 + i * 0.33) % 1) * 2.4 : -1;
    } else if (i < 6) {
      path = TO_LAPTOP;
      u = (p - 0.04 - i * 0.045) / 0.22;
    } else {
      path = i % 2 ? TO_FORM : TO_CHART;
      u = (p - 0.56 - ((i - 6) >> 1) * 0.05) / 0.2;
    }
    dot.visible = on && u > 0 && u < 1;
    if (!dot.visible) return;
    path.getPoint(u, dot.position);
    dot.scale.setScalar(Math.sqrt(Math.sin(u * Math.PI)));
  });
}

function Model({ on, visible, onReady, onSwitch }) {
  const gltf = useLoader(GLTFLoader, MODEL, (loader) => loader.setDRACOLoader(draco));
  const shade = useLoader(THREE.TextureLoader, SHADE);
  const rig = useMemo(() => buildRig(gltf.scene, shade), [gltf, shade]);
  const state = useRef({
    p: 0, power: 1, spin: 0, spinTo: 0, tilt: 0, tiltTo: 0, look: 0, over: null, drag: null, releasedAt: 0, frames: 0,
  });
  const { gl, camera, clock } = useThree();
  const press = useRef(onSwitch);
  useEffect(() => {
    press.current = onSwitch;
  }, [onSwitch]);

  useEffect(() => {
    const el = gl.domElement;
    const s = state.current;
    const ray = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    el.style.touchAction = 'pan-y'; // sideways drags turn the scene, up and down still scrolls the page

    const partAt = (e) => {
      const r = el.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      ray.setFromCamera(mouse, camera);
      let o = ray.intersectObjects(rig.parts, true)[0]?.object ?? null;
      while (o && !rig.parts.includes(o)) o = o.parent;
      return o;
    };
    const setCursor = () => {
      el.style.cursor = s.drag ? 'grabbing' : s.over === rig.toggle ? 'pointer' : 'grab';
    };
    const move = (e) => {
      if (s.drag) {
        s.drag.moved += Math.abs(e.clientX - s.drag.x);
        s.spinTo += (e.clientX - s.drag.x) * 0.009;
        s.drag.x = e.clientX;
      } else {
        s.over = partAt(e);
        if (e.pointerType === 'mouse') {
          s.look = mouse.x;
          s.tiltTo = mouse.y * -0.1;
        }
      }
      setCursor();
    };
    const down = (e) => {
      if (e.button) return;
      s.over = partAt(e);
      s.drag = { x: e.clientX, moved: 0, on: s.over };
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // synthetic events have no pointer to capture
      }
      setCursor();
    };
    const up = (e) => {
      if (e.type === 'pointerup' && s.drag?.on === rig.toggle && s.drag.moved < TAP) press.current();
      if (e.pointerType !== 'mouse') s.over = null;
      s.drag = null;
      s.releasedAt = clock.elapsedTime;
      setCursor();
    };
    const leave = () => {
      if (s.drag) return;
      s.over = null;
      s.look = s.tiltTo = 0;
    };
    const events = { pointermove: move, pointerdown: down, pointerup: up, pointercancel: up, pointerleave: leave };
    for (const [name, fn] of Object.entries(events)) el.addEventListener(name, fn);
    return () => {
      for (const [name, fn] of Object.entries(events)) el.removeEventListener(name, fn);
    };
  }, [gl, camera, clock, rig]);

  useFrame(({ clock: c }, delta) => {
    const s = state.current;
    animate(rig, s, c.elapsedTime, visible ? Math.min(delta, 0.05) : 0, on);
    s.frames += 1;
    if (s.frames === 3) onReady(); // earlier frames are on screen by now
  });

  return <primitive object={rig.root} />;
}

function Studio({ dark }) {
  const { gl, scene, camera, size } = useThree();

  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  useLayoutEffect(() => {
    scene.environmentIntensity = dark ? 0.45 : 0.62;
  }, [scene, dark]);

  // keep the whole scene in view at any card size
  useLayoutEffect(() => {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(FRAME.h / 2 / t, FRAME.w / 2 / t / (size.width / size.height));
    camera.position.set(CENTRE.x, CENTRE.y + distance * Math.sin(PITCH), CENTRE.z + distance * Math.cos(PITCH));
    camera.lookAt(CENTRE);
  }, [camera, size]);

  const floor = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(0.45, 'rgba(0,0,0,.45)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);

  return (
    <>
      <directionalLight
        position={[-3.5, 7, 6]}
        intensity={dark ? 1.8 : 2.1}
        color="#fff1de"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-normalBias={0.03}
        shadow-radius={3}
      >
        <orthographicCamera attach="shadow-camera" args={[-4.5, 4.5, 4.5, -4.5, 1, 18]} />
      </directionalLight>
      <mesh position={[0.2, -1.15, 0.2]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[5.4, 3]} />
        <meshBasicMaterial
          map={floor}
          color="#2a1705"
          transparent
          depthWrite={false}
          toneMapped={false}
          opacity={dark ? 0.6 : 0.3}
        />
      </mesh>
    </>
  );
}

export default function ServiceModelScene({ on, dark, visible, live, onReady, onSwitch }) {
  return (
    <Canvas
      frameloop={visible || !live ? 'always' : 'never'}
      dpr={[1, 1.75]}
      shadows="percentage"
      gl={{ antialias: true, alpha: true }}
      camera={{ fov: 24, near: 1, far: 60 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
      }}
    >
      <Studio dark={dark} />
      <Suspense fallback={null}>
        <Model on={on} visible={visible} onReady={onReady} onSwitch={onSwitch} />
      </Suspense>
    </Canvas>
  );
}
