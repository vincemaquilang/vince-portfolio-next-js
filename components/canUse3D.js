// True when the browser can and should run a WebGL scene: no reduced-motion
// preference and a working WebGL context. Shared by the lanyard and the intro.
export default function canUse3D() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
