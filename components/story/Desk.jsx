'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { useFrame } from '@react-three/fiber';

// The dark satin desk the laptop stands on: a pool of warm light, a soft reflection and the
// laptop's shadow, all fading out into the page background.
//
// The reflection is a small mirrored render of the scene. Its blur comes from sampling the
// image's own mipmaps, so it needs no extra blur passes.

const SIZE = 14;

const shader = {
  name: 'DeskShader',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uAmount: { value: 0 },
    uLod: { value: 2 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vMirror;
    varying vec3 vWorld;
    void main() {
      vMirror = textureMatrix * vec4(position, 1.0);
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uAmount;
    uniform float uLod;
    varying vec4 vMirror;
    varying vec3 vWorld;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      float r = length(vWorld.xz * vec2(0.8, 1.0));
      float fade = 1.0 - smoothstep(1.6, 5.6, r);
      if (fade <= 0.0) discard;

      // reflection: a few taps of a blurred mip, spread a little so the mips don't look blocky
      vec2 uv = vMirror.xy / vMirror.w;
      vec2 s = vec2(0.0045, 0.007);
      vec4 m = textureLod(tDiffuse, uv, uLod) * 0.28;
      m += textureLod(tDiffuse, uv + s * vec2(1.0, 0.4), uLod) * 0.18;
      m += textureLod(tDiffuse, uv + s * vec2(-1.0, -0.4), uLod) * 0.18;
      m += textureLod(tDiffuse, uv + s * vec2(-0.4, 1.0), uLod) * 0.18;
      m += textureLod(tDiffuse, uv + s * vec2(0.4, -1.0), uLod) * 0.18;

      // surfaces reflect more the flatter you look at them
      vec3 view = normalize(cameraPosition - vWorld);
      float fresnel = 0.1 + 0.6 * pow(1.0 - clamp(view.y, 0.0, 1.0), 2.5);

      float pool = exp(-dot(vWorld.xz, vWorld.xz) * 0.16);
      vec3 mirrored = m.rgb / (1.0 + 0.9 * max(m.r, max(m.g, m.b))); // keep bright spots from flaring
      vec3 col = color * (0.1 + 1.5 * pool) + mirrored * fresnel * 1.3;
      col = 1.0 - exp(-max(col, vec3(0.0))); // soft limit; the scene's tone mapping crushes darks this deep
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (hash(gl_FragCoord.xy) - 0.5) * 0.007; // dither: no banding in the dark falloff
      // premultiplied: mostly see-through, so the page's own glow still shows on the desk
      gl_FragColor = vec4(gl_FragColor.rgb, 0.45) * fade * uAmount;
    }
  `,
};

export default function Desk({ state, lite }) {
  const mirror = useMemo(() => {
    const size = lite ? 256 : 512;
    const m = new Reflector(new THREE.PlaneGeometry(SIZE, SIZE), {
      shader,
      color: '#1a1512',
      textureWidth: size,
      textureHeight: size,
      multisample: 0,
      clipBias: 0.001,
    });
    const tex = m.getRenderTarget().texture;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    m.material.transparent = true;
    m.material.premultipliedAlpha = true;
    m.material.depthWrite = false;
    m.material.uniforms.uLod.value = lite ? 1.4 : 2.4;
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = -3;
    return m;
  }, [lite]);
  const shadow = useMemo(() => new THREE.ShadowMaterial({ color: '#000000', opacity: 0, depthWrite: false }), []);

  useEffect(
    () => () => {
      mirror.geometry.dispose();
      mirror.dispose();
      shadow.dispose();
    },
    [mirror, shadow]
  );

  useFrame(() => {
    const solid = state.solid || 0;
    mirror.visible = solid > 0.001;
    mirror.material.uniforms.uAmount.value = solid;
    shadow.opacity = 0.5 * solid;
  });

  return (
    <>
      <primitive object={mirror} />
      <mesh material={shadow} position={[0, 0.0008, 0]} rotation-x={-Math.PI / 2} renderOrder={-2} receiveShadow>
        <planeGeometry args={[7, 7]} />
      </mesh>
    </>
  );
}
