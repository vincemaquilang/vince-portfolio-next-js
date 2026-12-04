// Shared numbers for the Dusk Lanterns intro. No three.js here: the gate reads these
// (to draw the typed horizon before the 3D chunk arrives) and so does the scene.
// World: water is the y = 0 plane, the camera looks toward -z, units are roughly metres.

// Explore pose: eye height above the water, looking across the lake.
export const EXPLORE = {
  pos: [0, 2.4, 14],
  target: [0, -0.33, -12],
};

// Vertical field of view for a viewport aspect. Portrait phones get a wider view so a
// few lanterns fit; the rest is reached by dragging along the lake.
export function exploreFov(aspect) {
  const fit = (2 * Math.atan(Math.tan((20 * Math.PI) / 180) / aspect) * 180) / Math.PI;
  return Math.min(70, Math.max(50, fit));
}

// Where the horizon sits, as a fraction of the viewport height from the top.
export function horizonFraction(aspect) {
  const [, py, pz] = EXPLORE.pos;
  const [, ty, tz] = EXPLORE.target;
  const pitch = Math.atan2(py - ty, pz - tz); // looking down by this much
  const half = ((exploreFov(aspect) / 2) * Math.PI) / 180;
  return 0.5 - (0.5 * Math.tan(pitch)) / Math.tan(half);
}

// How far the camera may pan sideways (drag on phones, keyboard focus everywhere).
export function panLimit(aspect) {
  return aspect < 1 ? 7 : 3;
}

// One lantern per portfolio item, in lib/data.js order, then the "Enter portfolio" lantern.
// [x, y, z, scale]. Client sites sit nearer and are a little larger.
export const LANTERN_SPOTS = [
  [-3.4, 1.9, -5, 1.25],
  [5, 2.3, -8.5, 1.2],
  [-9.7, 2.6, -13, 1],
  [-0.9, 3.0, -17.5, 1],
  [12.4, 2.8, -21, 1],
  [-20, 2.3, -25, 1],
  [3.2, 3.7, -31, 0.95],
  [-6.2, 7, -36, 0.95],
  [11, 6.6, -38, 0.95],
];
export const ENTER_SPOT = [4.4, 1.5, 6, 1.35];

// Near bank on the right: land lies to the right of the line through SHORE_POINT
// running along SHORE_DIR (x, z), receding toward the far side of the lake.
export const SHORE_POINT = [3.4, 14];
export const SHORE_DIR = [0.35, -1];

// Final camera pose of the exit glide, framed to match public/images/upper-bg.jpg
// (1600 x 1066, shown with background-size: cover from the top-left corner).
export const PHOTO = {
  width: 1600,
  height: 1066,
  pos: [5.7, 4.2, 12.5],
  target: [5.5, 0, 2.2],
  fov: 52,
};

// Manila has no daylight saving: UTC+8 all year.
export function manilaHours(now = Date.now()) {
  return (((now / 3600000 + 8) % 24) + 24) % 24;
}

export function formatManila(hours) {
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

// December turns the paper lanterns into parols (Filipino Christmas star lanterns).
export function isParolSeason(now = Date.now()) {
  return new Date(now + 8 * 3600000).getUTCMonth() === 11;
}
