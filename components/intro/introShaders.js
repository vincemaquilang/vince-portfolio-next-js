// GLSL and the Manila-time palette for the Dusk Lanterns intro.
// Everything is procedural: no textures, no downloads.

import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Sky palette keyed to the hour in Cebu
// ---------------------------------------------------------------------------

// [hour, zenith, mid, low, horizon, sun elevation (deg), stars, lantern boost, fireflies]
const KEYS = [
  [0, '#05070f', '#0d1330', '#1a2148', '#2c2f55', -40, 1, 1.35, 1],
  [4.6, '#070a16', '#10173a', '#1e2448', '#33325a', -14, 1, 1.35, 1],
  [5.4, '#141c3c', '#3d3b66', '#8a6a8a', '#d79a83', -5, 0.45, 1.2, 0.7],
  [6.2, '#3a5288', '#8d8fb8', '#e6b0a0', '#f6c793', 4, 0, 1, 0.2],
  [8, '#4a78b0', '#8fb0d0', '#e8d2b0', '#f3dcb2', 22, 0, 0.8, 0],
  [12, '#3f72ad', '#79a3cc', '#c7d6df', '#e9e2cf', 70, 0, 0.75, 0],
  [16, '#4570a8', '#8aa6c4', '#e3c69a', '#f0c38a', 25, 0, 0.8, 0],
  [17.2, '#2b3463', '#6b4f70', '#d08a4e', '#eea65a', 7, 0, 1, 0.4],
  [18, '#1b1d3a', '#5b3f63', '#c9733a', '#e2983d', 1.2, 0.05, 1.1, 0.8],
  [18.7, '#111430', '#3a2f55', '#8a4f48', '#c47a45', -5, 0.4, 1.25, 1],
  [19.6, '#070a1a', '#111737', '#22264a', '#3a3558', -15, 1, 1.35, 1],
  [24, '#05070f', '#0d1330', '#1a2148', '#2c2f55', -40, 1, 1.35, 1],
].map(([h, ...rest]) => [h, ...rest.slice(0, 4).map((c) => new THREE.Color(c)), ...rest.slice(4)]);

const SUN_AZIMUTH = -0.32; // radians, a little left of straight ahead

export function skyAt(hours) {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= hours) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = THREE.MathUtils.smoothstep(hours, a[0], b[0]);
  const col = (k) => a[k].clone().lerp(b[k], t);
  const num = (k) => a[k] + (b[k] - a[k]) * t;
  const elev = THREE.MathUtils.degToRad(num(5));
  const sunDir = new THREE.Vector3(
    Math.sin(SUN_AZIMUTH) * Math.cos(elev),
    Math.sin(elev),
    -Math.cos(SUN_AZIMUTH) * Math.cos(elev)
  );
  const low = THREE.MathUtils.clamp(1 - num(5) / 25, 0, 1);
  const sunColor = new THREE.Color('#fff1d6').lerp(new THREE.Color('#ff8a3c'), low);
  const day = THREE.MathUtils.smoothstep(num(5), -8, 15);
  return {
    zenith: col(1),
    mid: col(2),
    low: col(3),
    horizon: col(4),
    sunDir,
    sunColor,
    sunVisible: THREE.MathUtils.smoothstep(num(5), -3, 1),
    stars: num(6),
    lantern: num(7),
    fireflies: num(8),
    day,
  };
}

// ---------------------------------------------------------------------------
// Shared GLSL
// ---------------------------------------------------------------------------

const NOISE = /* glsl */ `
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
               mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + 17.1;
      a *= 0.5;
    }
    return v;
  }
`;

const SKY_UNIFORMS = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uLow;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunVisible;
  uniform float uStars;
  uniform float uTime;
`;

// Sky colour for a view direction (shared by the sky dome and the water's reflection).
const SKY_FN = /* glsl */ `
  vec3 skyColor(vec3 dir, bool withStars) {
    float h = dir.y;
    vec3 col = mix(uHorizon, uLow, smoothstep(0.0, 0.07, h));
    col = mix(col, uMid, smoothstep(0.05, 0.24, h));
    col = mix(col, uZenith, smoothstep(0.2, 0.75, h));
    float sd = max(dot(dir, uSunDir), 0.0);
    col += uSunColor * (pow(sd, 6.0) * 0.22 + pow(sd, 60.0) * 0.45) * (0.35 + 0.65 * uSunVisible);
    col += uSunColor * smoothstep(0.99935, 0.9997, sd) * 1.6 * uSunVisible;
    if (withStars && uStars > 0.01 && h > 0.02) {
      vec3 p = dir * 160.0;
      vec3 cell = floor(p);
      float r = hash13(cell);
      if (r > 0.975) {
        vec3 c = cell + 0.5 + (vec3(hash13(cell + 1.7), hash13(cell + 3.1), hash13(cell + 5.3)) - 0.5) * 0.6;
        float d = length(p - c);
        float tw = 0.6 + 0.4 * sin(uTime * (1.5 + r * 4.0) + r * 40.0);
        col += vec3(1.0, 0.95, 0.85) * smoothstep(0.24, 0.0, d) * tw * 1.4 * uStars * smoothstep(0.02, 0.2, h);
      }
      // moon
      vec3 moonDir = normalize(vec3(0.3, 0.24, -0.92));
      float md = dot(dir, moonDir);
      col += vec3(0.95, 0.92, 0.82) * (smoothstep(0.99955, 0.99975, md) * 0.9 + pow(max(md, 0.0), 200.0) * 0.12) * uStars;
    }
    return col;
  }
`;

export function skyUniforms() {
  return {
    uZenith: { value: new THREE.Color() },
    uMid: { value: new THREE.Color() },
    uLow: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 0.1, -1) },
    uSunColor: { value: new THREE.Color() },
    uSunVisible: { value: 1 },
    uStars: { value: 0 },
    uTime: { value: 0 },
  };
}

export function applySky(uniforms, sky) {
  uniforms.uZenith.value.copy(sky.zenith);
  uniforms.uMid.value.copy(sky.mid);
  uniforms.uLow.value.copy(sky.low);
  uniforms.uHorizon.value.copy(sky.horizon);
  uniforms.uSunDir.value.copy(sky.sunDir);
  uniforms.uSunColor.value.copy(sky.sunColor);
  uniforms.uSunVisible.value = sky.sunVisible;
  uniforms.uStars.value = sky.stars;
}

// ---------------------------------------------------------------------------
// Sky dome
// ---------------------------------------------------------------------------

export const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww; // always at the far plane
  }
`;

export const skyFragment = /* glsl */ `
  ${SKY_UNIFORMS}
  varying vec3 vDir;
  ${NOISE}
  ${SKY_FN}
  void main() {
    vec3 dir = normalize(vDir);
    vec3 col = skyColor(dir, true);
    // soft haze bands
    col += uHorizon * 0.05 * fbm(vec2(atan(dir.x, -dir.z) * 3.0, dir.y * 18.0 + uTime * 0.01)) * smoothstep(0.3, 0.02, dir.y);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// ---------------------------------------------------------------------------
// Hills: vertical strips with a noise ridgeline, faded toward the sky with distance
// ---------------------------------------------------------------------------

export const hillVertex = /* glsl */ `
  varying vec2 vLocal;
  void main() {
    vLocal = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const hillFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uRim;
  uniform float uSeed;
  uniform float uHeight;
  uniform float uBase;
  uniform float uFreq;
  varying vec2 vLocal;
  ${NOISE}
  void main() {
    float x = vLocal.x * uFreq + uSeed;
    float ridge = uBase + uHeight * (fbm(vec2(x, uSeed)) * 0.85 + 0.15 * vnoise(vec2(x * 6.0, 1.0)));
    if (vLocal.y > ridge) discard;
    float edge = smoothstep(ridge - 0.9, ridge, vLocal.y);
    vec3 col = mix(uColor, uRim, edge * 0.35);
    // treeline texture near the top
    col *= 0.88 + 0.12 * vnoise(vLocal * vec2(1.4, 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

// Ridge height in world units for a hill strip at local x (mirrors hillFragment),
// so the water can reflect the hills' silhouette.
export const HILL_LAYERS = [
  // z, base, height, freq, seed, fog (0 = own colour, 1 = sky)
  { z: -46, base: 0.4, height: 9.5, freq: 0.035, seed: 3.1, fog: 0.08 },
  { z: -80, base: 3, height: 15, freq: 0.02, seed: 11.7, fog: 0.42 },
  { z: -130, base: 5, height: 24, freq: 0.012, seed: 27.3, fog: 0.64 },
  { z: -210, base: 10, height: 34, freq: 0.008, seed: 41.9, fog: 0.8 },
];

// ---------------------------------------------------------------------------
// Water: noise waves, Fresnel to the sky, analytic lantern reflections, ripples
// ---------------------------------------------------------------------------

export const MAX_LIGHTS = 10;
export const MAX_RIPPLES = 4;

export const waterVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const waterFragment = /* glsl */ `
  ${SKY_UNIFORMS}
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uHillColor;
  uniform vec3 uLightPos[${MAX_LIGHTS}];
  uniform vec3 uLightColor[${MAX_LIGHTS}];
  uniform vec4 uRipples[${MAX_RIPPLES}];
  uniform float uRippleOn;
  varying vec3 vWorld;
  ${NOISE}
  ${SKY_FN}

  float waves(vec2 p) {
    float t = uTime;
    p *= vec2(1.0, 2.4); // ripples run sideways across the view, like wind on a lake
    float h = vnoise(p * 0.9 + vec2(t * 0.12, t * 0.05)) * 0.5;
    h += vnoise(p * 2.1 - vec2(t * 0.16, -t * 0.09)) * 0.3;
    h += vnoise(p * 4.7 + vec2(-t * 0.25, t * 0.2)) * 0.14;
    return h;
  }

  void main() {
    vec3 P = vWorld;
    vec3 V = normalize(P - cameraPosition);
    float dist = length(P - cameraPosition);

    // wave normal by finite differences; flatten with distance to avoid shimmer
    float e = 0.08;
    float h0 = waves(P.xz);
    float hx = waves(P.xz + vec2(e, 0.0));
    float hz = waves(P.xz + vec2(0.0, e));
    float strength = 0.16 / (1.0 + dist * 0.035);
    vec2 slope = vec2(hx - h0, hz - h0) / e * strength;

    // pointer ripples: expanding rings
    if (uRippleOn > 0.5) {
      for (int i = 0; i < ${MAX_RIPPLES}; i++) {
        vec4 r = uRipples[i];
        float age = uTime - r.z;
        if (age < 0.0 || age > 3.5) continue;
        vec2 d = P.xz - r.xy;
        float len = length(d) + 1e-4;
        float front = age * 1.8;
        float ring = sin((len - front) * 7.0) * exp(-abs(len - front) * 2.2) * exp(-age * 1.1) * r.w;
        slope += d / len * ring * 0.35;
      }
    }

    vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
    vec3 R = reflect(V, N);
    R.y = abs(R.y);
    float fres = 0.03 + 0.97 * pow(1.0 - max(dot(-V, N), 0.0), 5.0);

    vec3 refl = skyColor(normalize(R), false);
    // hills' silhouette in the reflection (an angle threshold per direction)
    float az = atan(R.x, -R.z);
    float hillTop = 0.035 + 0.11 * fbm(vec2(az * 2.2 + 3.0, 1.0));
    refl = mix(refl, uHillColor, 0.9 * smoothstep(hillTop + 0.05, hillTop - 0.03, R.y));

    vec3 base = mix(uShallow, uDeep, smoothstep(4.0, 40.0, dist));
    vec3 col = mix(base, refl, clamp(fres, 0.0, 1.0) * 0.92);

    // lanterns: a shimmering column on the water under each light, plus a warm pool
    float sparkle = 0.45 + 2.2 * length(slope);
    vec2 cam2 = cameraPosition.xz;
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      vec3 L = uLightPos[i];
      vec3 c = uLightColor[i];
      vec2 toL = L.xz - cam2;
      float Ld = length(toL) + 1e-3;
      vec2 dir = toL / Ld;
      vec2 rel = P.xz - cam2;
      float along = dot(rel, dir);
      float lat = length(rel - dir * along);
      // where the mirror image of the light meets the water, seen from the camera
      float ac = Ld * cameraPosition.y / (cameraPosition.y + L.y);
      float w = 0.1 + 0.012 * Ld;
      float len = 0.35 + 0.09 * Ld;
      float col_ = exp(-(lat * lat) / (w * w)) * exp(-pow((along - ac) / len, 2.0));
      col += c * col_ * sparkle * 1.4;
      vec2 dp = P.xz - L.xz;
      col += c * 0.07 * exp(-dot(dp, dp) / (0.8 + L.y * L.y * 0.6));
    }

    // haze toward the horizon hides the plane's edge
    col = mix(col, mix(uHorizon, uLow, 0.4) * 0.8, smoothstep(70.0, 260.0, dist));
    gl_FragColor = vec4(col, 1.0);
  }
`;

// ---------------------------------------------------------------------------
// Near bank (the grassy shore the camera lands on)
// ---------------------------------------------------------------------------

export const landVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const landFragment = /* glsl */ `
  uniform vec3 uGrass;
  uniform vec3 uGrassLit;
  uniform vec3 uDirt;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uDay;
  uniform vec3 uFog;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  ${NOISE}
  void main() {
    vec2 p = vWorld.xz;
    float n = fbm(p * 0.35);
    float tuft = vnoise(p * 4.0);
    vec3 col = mix(uGrass, uGrassLit, smoothstep(0.35, 0.75, n));
    col = mix(col, uDirt, smoothstep(0.62, 0.8, fbm(p * 0.18 + 9.0)) * 0.7);
    col *= 0.8 + 0.35 * tuft;
    // the steep lip down to the water is darker earth
    float side = 1.0 - smoothstep(0.55, 0.9, vNormalW.y);
    col = mix(col, uDirt * 0.55, side);
    float light = 0.28 + 0.72 * uDay;
    float sun = max(dot(normalize(vNormalW), normalize(uSunDir + vec3(0.0, 0.25, 0.0))), 0.0);
    col *= light * (0.75 + 0.5 * sun * uSunColor);
    float dist = length(vWorld - cameraPosition);
    col = mix(col, uFog, smoothstep(40.0, 140.0, dist));
    gl_FragColor = vec4(col, 1.0);
  }
`;

// ---------------------------------------------------------------------------
// Lanterns: instanced paper shells (or parol stars) lit from inside
// ---------------------------------------------------------------------------

export const lanternVertex = /* glsl */ `
  attribute vec3 aOffset;
  attribute vec4 aParams; // scale, glow, yaw, roll
  attribute vec3 aColor;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec3 vColor;
  varying vec3 vNormalL;
  varying float vGlow;
  void main() {
    float s = aParams.x;
    float cy = cos(aParams.z), sy = sin(aParams.z);
    float cr = cos(aParams.w), sr = sin(aParams.w);
    mat3 yaw = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
    mat3 roll = mat3(cr, sr, 0.0, -sr, cr, 0.0, 0.0, 0.0, 1.0);
    mat3 rot = yaw * roll;
    vec3 p = rot * (position * s) + aOffset;
    vLocal = position;
    vNormalW = normalize(rot * normal);
    vNormalL = normal;
    vWorld = p;
    vColor = aColor;
    vGlow = aParams.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

export const lanternFragment = /* glsl */ `
  uniform float uParol;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec3 vColor;
  varying vec3 vNormalL;
  varying float vGlow;
  void main() {
    vec3 V = normalize(cameraPosition - vWorld);
    float facing = abs(dot(normalize(vNormalW), V));
    vec3 col;
    if (uParol > 0.5) {
      // star lantern: bright centre, coloured paper, dark frame along the edges
      float r = length(vLocal.xy);
      col = mix(vec3(1.0, 0.93, 0.75), vColor, smoothstep(0.05, 0.42, r));
      col *= 0.55 + 0.6 * facing;
      float side = 1.0 - abs(normalize(vNormalL).z);
      col = mix(col, vColor * 0.3, smoothstep(0.5, 0.9, side) * 0.7);
    } else {
      // paper shell: brightest where it faces you, ribs, dark caps top and bottom
      float ang = atan(vLocal.x, vLocal.z);
      float ribs = 0.86 + 0.14 * smoothstep(0.0, 0.3, abs(sin(ang * 6.0)));
      col = mix(vColor * 0.6, vec3(1.0, 0.84, 0.58), pow(facing, 1.6));
      col *= ribs;
      float cap = smoothstep(0.4, 0.47, abs(vLocal.y));
      col = mix(col, vec3(0.18, 0.06, 0.03), cap);
    }
    // soft exposure curve so bright lanterns keep their colour instead of clipping to white
    gl_FragColor = vec4(1.0 - exp(-col * vGlow * 1.25), 1.0);
  }
`;

// Additive camera-facing glow sprites (no bloom pass needed)
export const glowVertex = /* glsl */ `
  attribute vec3 aOffset;
  attribute vec4 aParams; // size, intensity, unused, unused
  attribute vec3 aColor;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vIntensity;
  void main() {
    vUv = position.xy;
    vColor = aColor;
    vIntensity = aParams.y;
    vec4 mv = viewMatrix * vec4(aOffset, 1.0);
    mv.xy += position.xy * aParams.x;
    gl_Position = projectionMatrix * mv;
  }
`;

export const glowFragment = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vIntensity;
  void main() {
    float d = length(vUv);
    float g = exp(-d * d * 7.0) * 0.8 + exp(-d * 22.0) * 0.6;
    g *= smoothstep(1.0, 0.7, d);
    gl_FragColor = vec4(vColor * g * vIntensity, 1.0);
  }
`;

// ---------------------------------------------------------------------------
// Fireflies: points drifting over the water and the bank
// ---------------------------------------------------------------------------

export const fireflyVertex = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vBlink;
  void main() {
    vec3 p = position;
    float t = uTime * (0.25 + aSeed.x * 0.35) + aSeed.y * 6.283;
    p.x += sin(t) * 0.9 + sin(t * 2.3) * 0.25;
    p.y += sin(t * 1.3 + aSeed.z * 4.0) * 0.35;
    p.z += cos(t * 0.8) * 0.9;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp((26.0 + aSeed.w * 18.0) * uPixelRatio / -mv.z, 1.5, 22.0);
    vBlink = smoothstep(0.2, 1.0, sin(uTime * (0.8 + aSeed.w) + aSeed.z * 30.0) * 0.5 + 0.5);
  }
`;

export const fireflyFragment = /* glsl */ `
  uniform float uAmount;
  varying float vBlink;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float g = smoothstep(0.5, 0.0, d);
    g = g * g;
    gl_FragColor = vec4(vec3(1.0, 0.82, 0.42) * g * vBlink * uAmount, 1.0);
  }
`;
