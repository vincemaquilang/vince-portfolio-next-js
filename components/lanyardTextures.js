import * as THREE from 'three';

// Artwork for the 3D lanyard, drawn on canvases so it matches the CSS badge.
// Sizes are in CSS px of the desktop badge (250 x 380); SCALE sharpens the texture.

export const BADGE_W = 250;
export const BADGE_H = 380;
const SCALE = 4;

const MONO = 'ui-monospace, "Courier New", monospace';
const ORANGE = '#e2983d';
// Same deterministic barcode as the CSS badge
const BARS = Array.from({ length: 34 }, (_, i) =>
  (i * 7 + 3) % 5 === 0 ? 3 : (i * 13) % 3 === 0 ? 2 : 1
);

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w * SCALE;
  c.height = h * SCALE;
  const ctx = c.getContext('2d');
  ctx.scale(SCALE, SCALE);
  return [c, ctx];
}

function texture(c, maxAnisotropy) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAnisotropy;
  return t;
}

function text(ctx, str, x, y, { font, color = '#fff', alpha = 1, align = 'left', spacing = 0 }) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function measure(ctx, str, font, spacing = 0) {
  ctx.save();
  ctx.font = font;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

function background(ctx, mirrored) {
  ctx.fillStyle = '#141416';
  ctx.fillRect(0, 0, BADGE_W, BADGE_H);
  const glows = mirrored
    ? [[0.15, 1, 0.55, 0.62], [1, 0.3, 0.22, 0.5]]
    : [[0.85, 1, 0.55, 0.62], [0, 0.6, 0.25, 0.5]];
  for (const [gx, gy, a, r] of glows) {
    const g = ctx.createRadialGradient(gx * BADGE_W, gy * BADGE_H, 0, gx * BADGE_W, gy * BADGE_H, r * BADGE_H);
    g.addColorStop(0, `rgba(226, 152, 61, ${a})`);
    g.addColorStop(1, 'rgba(226, 152, 61, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, BADGE_W, BADGE_H);
  }
  // hole for the split ring
  ctx.beginPath();
  ctx.arc(BADGE_W / 2, 21, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#050506';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.stroke();
}

function header(ctx, right) {
  text(ctx, 'Vince Portfolio', 16, 16, { font: '500 12px Poppins, sans-serif' });
  text(ctx, right, BADGE_W - 16, 18, { font: `9px ${MONO}`, alpha: 0.6, align: 'right' });
}

function footer(ctx, label) {
  const y = BADGE_H - 14 - 14;
  text(ctx, label, 16, y + 6, { font: `7px ${MONO}`, alpha: 0.85, spacing: 0.5 });
  const total = BARS.reduce((s, b) => s + b + 1, -1);
  let x = BADGE_W - 16 - total;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const b of BARS) {
    ctx.fillRect(x, y, b, 14);
    x += b + 1;
  }
}

function drawFront(ctx, photo) {
  background(ctx, false);
  header(ctx, String(new Date().getFullYear()));

  // photo, object-fit: cover, positioned 50% 20%
  const [px, py, pw, ph] = [16, 38, BADGE_W - 32, 205];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 10);
  ctx.clip();
  ctx.fillStyle = '#000';
  ctx.fillRect(px, py, pw, ph);
  if (photo) {
    const s = Math.max(pw / photo.width, ph / photo.height);
    const w = photo.width * s;
    const h = photo.height * s;
    ctx.drawImage(photo, px + (pw - w) * 0.5, py + (ph - h) * 0.2, w, h);
  }
  ctx.restore();

  const pill = 'OPEN FOR FREELANCE';
  const pillFont = `700 8px ${MONO}`;
  const pw2 = measure(ctx, pill, pillFont, 1) + 16;
  ctx.beginPath();
  ctx.roundRect(16, 257, pw2, 16, 8);
  ctx.fillStyle = ORANGE;
  ctx.fill();
  text(ctx, pill, 24, 261, { font: pillFont, color: '#1a1a1a', spacing: 1 });

  text(ctx, 'Vince', 16, 279, { font: '600 28px Poppins, sans-serif' });
  text(ctx, 'FULL STACK DEVELOPER', 16, 314, { font: `9px ${MONO}`, alpha: 0.65, spacing: 2 });
  footer(ctx, 'vincemaquilang.web.app');
}

function drawBack(ctx) {
  background(ctx, true);
  header(ctx, 'ID 1998-1028');

  const cx = BADGE_W / 2;
  ctx.beginPath();
  ctx.arc(cx, 102, 49, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(226, 152, 61, 0.2)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, 102, 46, 0, Math.PI * 2);
  ctx.fillStyle = ORANGE;
  ctx.fill();
  ctx.save();
  ctx.font = '700 52px Poppins, sans-serif';
  ctx.fillStyle = '#141416';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('V', cx, 105);
  ctx.restore();

  text(ctx, 'Vince Vincent Maquilang', cx, 164, { font: '600 17px Poppins, sans-serif', align: 'center' });
  text(ctx, 'FULL STACK DEVELOPER · CEBU, PH', cx, 188, {
    font: `9px ${MONO}`,
    alpha: 0.65,
    align: 'center',
    spacing: 2,
  });

  // skill chips, centered rows
  const chips = ['C# / .NET', 'SQL SERVER', 'ANGULAR', 'AI / LLMS'];
  const chipFont = `8px ${MONO}`;
  const widths = chips.map((c) => measure(ctx, c, chipFont, 1) + 16);
  const rows = [[]];
  let rowW = 0;
  widths.forEach((w, i) => {
    if (rowW + w > BADGE_W - 32 && rows[rows.length - 1].length) {
      rows.push([]);
      rowW = 0;
    }
    rows[rows.length - 1].push(i);
    rowW += w + 6;
  });
  rows.forEach((row, r) => {
    const total = row.reduce((s, i) => s + widths[i], 0) + (row.length - 1) * 6;
    let x = cx - total / 2;
    const y = 214 + r * 22;
    for (const i of row) {
      ctx.beginPath();
      ctx.roundRect(x + 0.5, y + 0.5, widths[i] - 1, 16, 8);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.stroke();
      text(ctx, chips[i], x + 8, y + 4, { font: chipFont, spacing: 1 });
      x += widths[i] + 6;
    }
  });

  const ry = 214 + rows.length * 22 + 12;
  text(ctx, 'IF FOUND, PLEASE RETURN TO', cx, ry, { font: `8px ${MONO}`, alpha: 0.6, align: 'center', spacing: 1 });
  text(ctx, 'VINCEMAQUILANG.WEB.APP', cx, ry + 13, { font: `8px ${MONO}`, alpha: 0.6, align: 'center', spacing: 1 });
  footer(ctx, 'github.com/vincemaquilang');
}

// Strap artwork: one repeat of the band, the name running along it.
export const STRAP_W = 26; // px across
export const STRAP_PERIOD = 190; // px along, one name per repeat

function drawStrap() {
  const [c, ctx] = canvas(STRAP_W, STRAP_PERIOD);
  ctx.fillStyle = '#9c5f1c';
  ctx.fillRect(0, 0, STRAP_W, STRAP_PERIOD);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(1.5, 0, STRAP_W - 3, STRAP_PERIOD);
  ctx.save();
  ctx.translate(STRAP_W / 2, 34);
  ctx.rotate(Math.PI / 2);
  ctx.font = `700 9px ${MONO}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.fillText('VINCE MAQUILANG', 0, 0);
  ctx.restore();
  return c;
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function makeLanyardTextures(maxAnisotropy = 8) {
  const [photo] = await Promise.all([
    loadImage('/images/about.jpg'),
    document.fonts
      ? Promise.all([
          document.fonts.load('500 12px Poppins'),
          document.fonts.load('600 28px Poppins'),
          document.fonts.load('700 52px Poppins'),
        ]).catch(() => {})
      : null,
  ]);

  const [front, fctx] = canvas(BADGE_W, BADGE_H);
  drawFront(fctx, photo);
  const [back, bctx] = canvas(BADGE_W, BADGE_H);
  drawBack(bctx);

  const strap = texture(drawStrap(), maxAnisotropy);
  strap.wrapS = THREE.ClampToEdgeWrapping;
  strap.wrapT = THREE.RepeatWrapping;

  return {
    front: texture(front, maxAnisotropy),
    back: texture(back, maxAnisotropy),
    strap,
  };
}
