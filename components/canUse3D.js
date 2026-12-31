let webgl; // checked once: every try opens a WebGL context, and a page only gets about 16

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // give it back
    return !!gl;
  } catch {
    return false;
  }
}

// True when the browser can and should run a WebGL scene: no reduced-motion
// preference and a working WebGL context. Shared by all the 3D on the page.
export default function canUse3D() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  webgl ??= hasWebGL();
  return webgl;
}
