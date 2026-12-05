'use client';

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

// Holographic AI core for the "Putting AI to work" scene: rises out of the laptop screen,
// hovers beside it, turns toward the cursor and "thinks" (pulses, swirls faster, glows
// brighter) while the chat answer streams in, then sinks back into the screen.
// Everything is drawn with shaders and additive light, so it costs no downloads.

const CYAN = new THREE.Color('#7fd8ff');
const ORANGE = new THREE.Color('#f0a24a');
const WHITE = new THREE.Color('#ffffff');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};

// The AI scene is scene index 4 of 7 (see storyData.js); `sp` is scroll progress in scenes
const AI_SCENE = 4;

// ------------------------------------------------------------------ shaders

const shellVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vPos;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    vPos = position;
    gl_Position = projectionMatrix * mv;
  }
`;

// translucent shell: bright at the edges (fresnel), with slow swirling bands of light
const shellFragment = /* glsl */ `
  uniform float uTime;
  uniform float uThink;
  uniform float uAlpha;
  uniform vec3 uCyan;
  uniform vec3 uOrange;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vPos;
  void main() {
    vec3 n = normalize(vNormal + vec3(1e-5));
    float fres = pow(clamp(1.0 - abs(dot(n, normalize(vView))), 0.0, 1.0), 2.2);
    float t = uTime * (0.6 + uThink * 1.6);
    vec3 p = vPos * 7.0;
    float bands = sin(p.x + t) + sin(p.y * 1.3 - t * 1.2) + sin(p.z * 0.8 + t * 0.7);
    bands = smoothstep(0.6, 2.4, bands);
    vec3 col = mix(uCyan, uOrange, bands * 0.55);
    float glow = fres * (1.1 + uThink * 0.9) + bands * (0.25 + uThink * 0.35);
    gl_FragColor = vec4(col * glow * uAlpha, clamp(glow * uAlpha, 0.0, 1.0));
  }
`;

// particles: each orbits the core on its own tilted path, breathing in and out
const particleVertex = /* glsl */ `
  uniform float uTime;
  uniform float uThink;
  uniform float uSize;
  attribute vec3 aAxis;
  attribute vec3 aStart;
  attribute float aSeed;
  varying float vMix;
  varying float vFade;

  vec3 rotateAround(vec3 v, vec3 k, float a) {
    float c = cos(a), s = sin(a);
    return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
  }

  void main() {
    float speed = (0.25 + aSeed * 0.6) * (1.0 + uThink * 2.2);
    vec3 pos = rotateAround(aStart, normalize(aAxis), uTime * speed + aSeed * 6.2831);
    float breathe = 1.0 + sin(uTime * (1.5 + uThink * 3.0) + aSeed * 12.0) * (0.08 + uThink * 0.12);
    pos *= breathe;
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = uSize * (0.55 + aSeed * 0.9) / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
    vMix = step(0.82, aSeed);
    vFade = 0.55 + 0.45 * sin(uTime * 2.0 + aSeed * 20.0);
  }
`;

const particleFragment = /* glsl */ `
  uniform float uAlpha;
  uniform vec3 uCyan;
  uniform vec3 uOrange;
  varying float vMix;
  varying float vFade;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d);
    if (r > 0.5) discard;
    float a = smoothstep(0.5, 0.0, r);
    vec3 col = mix(uCyan, uOrange, vMix) * 1.6;
    gl_FragColor = vec4(col * a, a * vFade * uAlpha);
  }
`;

// ------------------------------------------------------------------ component

export default function AICore({ state, from, hover, lite }) {
  const group = useRef();
  const spin = useRef();
  const pupil = useRef();
  const light = useRef();
  const look = useRef({ x: 0, y: 0 });

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uThink: { value: 0 },
      uAlpha: { value: 0 },
      uSize: { value: lite ? 30 : 38 },
      uCyan: { value: CYAN.clone() },
      uOrange: { value: ORANGE.clone() },
    }),
    [lite]
  );

  const parts = useMemo(() => {
    const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
    const shell = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: shellVertex,
      fragmentShader: shellFragment,
      ...additive,
    });

    // particles on tilted orbits around the core
    const count = lite ? 260 : 650;
    const start = new Float32Array(count * 3);
    const axis = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      v.randomDirection().multiplyScalar(0.36 + Math.random() * 0.34);
      start.set([v.x, v.y, v.z], i * 3);
      v.randomDirection();
      axis.set([v.x, v.y, v.z], i * 3);
      seed[i] = Math.random();
    }
    const pgeo = new THREE.BufferGeometry();
    pgeo.setAttribute('position', new THREE.Float32BufferAttribute(start, 3));
    pgeo.setAttribute('aStart', new THREE.Float32BufferAttribute(start, 3));
    pgeo.setAttribute('aAxis', new THREE.Float32BufferAttribute(axis, 3));
    pgeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    const pmat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: particleVertex,
      fragmentShader: particleFragment,
      ...additive,
    });

    return {
      shell,
      particles: { geo: pgeo, mat: pmat },
      wire: new THREE.LineBasicMaterial({ color: CYAN, opacity: 0, ...additive }),
      wireGeo: new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.42, 1)),
      ring: new THREE.MeshBasicMaterial({ color: CYAN, opacity: 0, side: THREE.DoubleSide, ...additive }),
      core: new THREE.MeshBasicMaterial({ color: WHITE, opacity: 0, ...additive }),
      coreGlow: new THREE.MeshBasicMaterial({ color: CYAN, opacity: 0, ...additive }),
      eye: new THREE.MeshBasicMaterial({ color: WHITE, opacity: 0, ...additive }),
    };
  }, [uniforms, lite]);

  const fromV = useMemo(() => new THREE.Vector3(...from), [from]);
  const hoverV = useMemo(() => new THREE.Vector3(...hover), [hover]);

  useFrame((s, dt) => {
    const g = group.current;
    if (!g) return;
    const sp = state.p * 7;
    const time = s.clock.elapsedTime;

    // rise out of the screen at the start of the scene, sink back at the end
    const rise = smooth(AI_SCENE + 0.02, AI_SCENE + 0.3, sp);
    const sink = smooth(AI_SCENE + 0.86, AI_SCENE + 1.04, sp);
    const out = rise * (1 - sink);
    // only draw once it has a real size: a near-zero scale breaks the shading maths (NaN),
    // which the glow/AO passes then smear into a black blob
    g.visible = out > 0.03;
    if (!g.visible) {
      if (light.current) light.current.intensity = 0;
      return;
    }

    // "thinking" while the chat answer streams in (the first ~60% of the scene)
    const think = smooth(AI_SCENE + 0.06, AI_SCENE + 0.16, sp) * (1 - smooth(AI_SCENE + 0.58, AI_SCENE + 0.7, sp));
    uniforms.uTime.value = time;
    uniforms.uThink.value += (think - uniforms.uThink.value) * Math.min(1, dt * 4);
    uniforms.uAlpha.value = out;
    const th = uniforms.uThink.value;

    g.position.lerpVectors(fromV, hoverV, out);
    g.position.y += Math.sin(time * 1.3) * 0.035 * out;
    const pulse = 1 + Math.sin(time * (2 + th * 6)) * (0.02 + th * 0.05);
    g.scale.setScalar(Math.max(0.03, out * pulse));

    // turn toward the cursor
    const ptr = state.touch ? null : state.pointer;
    const tx = ptr ? ptr.x : Math.sin(time * 0.4) * 0.3;
    const ty = ptr ? ptr.y : Math.cos(time * 0.3) * 0.2;
    look.current.x += (tx - look.current.x) * Math.min(1, dt * 3);
    look.current.y += (ty - look.current.y) * Math.min(1, dt * 3);
    g.rotation.y = look.current.x * 0.55;
    g.rotation.x = -look.current.y * 0.4;
    if (pupil.current) pupil.current.position.set(look.current.x * 0.07, look.current.y * 0.05, 0.13);

    if (spin.current) {
      spin.current.rotation.y += dt * (0.25 + th * 1.4);
      spin.current.rotation.z += dt * (0.12 + th * 0.6);
    }

    parts.wire.opacity = 0.32 * out * (0.8 + th * 0.6);
    parts.ring.opacity = 0.45 * out;
    parts.core.opacity = out;
    parts.coreGlow.opacity = (0.35 + th * 0.3) * out;
    parts.eye.opacity = out;

    if (light.current) light.current.intensity = (1.4 + th * 1.6) * out;
  });

  return (
    <group ref={group} visible={false}>
      {/* soft cyan light from the core onto the laptop */}
      <pointLight ref={light} color="#8fdcff" intensity={0} distance={4.5} decay={2} />
      <group ref={spin}>
        <lineSegments geometry={parts.wireGeo} material={parts.wire} />
        {[
          [0.56, [Math.PI / 2.4, 0, 0]],
          [0.62, [0, Math.PI / 3, Math.PI / 5]],
          [0.5, [Math.PI / 1.7, Math.PI / 4, 0]],
        ].map(([r, rot], i) => (
          <mesh key={i} rotation={rot} material={parts.ring}>
            <torusGeometry args={[r, 0.0045, 6, 96]} />
          </mesh>
        ))}
        <points geometry={parts.particles.geo} material={parts.particles.mat} frustumCulled={false} />
      </group>
      <mesh material={parts.shell}>
        <sphereGeometry args={[0.3, 48, 32]} />
      </mesh>
      <mesh material={parts.coreGlow}>
        <sphereGeometry args={[0.17, 32, 24]} />
      </mesh>
      <mesh material={parts.core}>
        <sphereGeometry args={[0.09, 24, 16]} />
      </mesh>
      {/* a bright "pupil" that shifts toward the cursor, so it feels like it's looking at you */}
      <mesh ref={pupil} material={parts.eye} position={[0, 0, 0.13]}>
        <sphereGeometry args={[0.035, 16, 12]} />
      </mesh>
    </group>
  );
}
