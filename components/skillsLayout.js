// Star-map layout for the Skills constellation (components/SkillsConstellation.jsx).
// Pure and deterministic, so the server HTML and the client agree. Works in a
// W x H unit space; the stage scales it to the container width and the labels
// scale with it (font sizes are in cqw), so the layout looks the same at any width.

export const W = 1000;
const H = 680; // working height; the result is cropped to what's used
const CORE = { x: W / 2, y: 236, r: 76 };

// One entry per category, in data order (Back-End, Front-End, AI Tools, AI Techniques,
// DevOps): where its hub sits and the block its skills flow into. dir: the block grows
// up or down from the hub, cx / maxW: the block's centre line and width.
// AI Techniques has the longest labels, so it gets the tall space at the top right.
const CLUSTERS = [
  { hub: [200, 290], cx: 190, maxW: 380, dir: -1 },
  { hub: [195, 420], cx: 180, maxW: 340, dir: 1 },
  { hub: [805, 420], cx: 820, maxW: 350, dir: 1 },
  { hub: [800, 290], cx: 785, maxW: 450, dir: -1 },
  { hub: [500, 400], cx: 500, maxW: 300, dir: 1 },
];
const ROW_H = 38;
const FIRST_ROW = 50; // distance from the hub to the first row of skills

const CHAR_W = 7; // average Poppins 500 glyph width at the 13-unit label size
const PILL_PAD = 34;
const PILL_H = 30;
const HUB_H = 40;
const GAP = 9;

const pillWidth = (text) => text.length * CHAR_W + PILL_PAD;
const hubWidth = (text) => text.length * 7.4 + 105;

export function slug(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function layoutSkills(groups) {
  const rects = []; // every box, used for collision; fixed boxes never move

  rects.push({ x: CORE.x, y: CORE.y, w: CORE.r * 2 + 20, h: CORE.r * 2 + 20, fixed: true });

  const clusters = groups.map((group, gi) => {
    const spec = CLUSTERS[gi % CLUSTERS.length];
    const hub = {
      x: spec.hub[0],
      y: spec.hub[1],
      w: hubWidth(group.title),
      h: HUB_H,
      fixed: true,
    };
    rects.push(hub);

    // flow the skills into rows, then stagger the rows and nudge each pill a little
    // so the block reads as a cluster of stars rather than a grid
    const rows = [[]];
    let used = 0;
    group.items.forEach((label) => {
      const w = pillWidth(label);
      const row = rows[rows.length - 1];
      if (row.length && used + GAP + w > spec.maxW) {
        rows.push([]);
        used = 0;
      }
      rows[rows.length - 1].push({ label, w });
      used += (used ? GAP : 0) + w;
    });

    const items = [];
    rows.forEach((row, r) => {
      const total = row.reduce((sum, it) => sum + it.w, 0) + GAP * 1.6 * (row.length - 1);
      let x = spec.cx - total / 2 + (r % 2 ? 18 : -18);
      const y = hub.y + spec.dir * (FIRST_ROW + r * ROW_H);
      row.forEach(({ label, w }) => {
        const n = items.length;
        const box = { x: x + w / 2, y: y + (((n * 37 + gi * 11) % 9) - 4), w, h: PILL_H };
        box.ax = box.x;
        box.ay = box.y;
        rects.push(box);
        items.push({ label, id: slug(`${group.title}-${label}`), box });
        x += w + GAP * 1.6;
      });
    });

    return { group, gi, hub, items };
  });

  relax(rects);

  // crop the empty space above and below the map
  const PAD = 14;
  const top = Math.min(...rects.map((r) => r.y - r.h / 2)) - PAD;
  const bottom = Math.max(...rects.map((r) => r.y + r.h / 2)) + PAD;
  const round = (v) => Math.round(v * 10) / 10;
  const y = (v) => round(v - top);

  return {
    W,
    H: round(bottom - top),
    core: { x: CORE.x, y: y(CORE.y) },
    clusters: clusters.map(({ group, gi, hub, items }) => ({
      title: group.title,
      id: slug(group.title),
      index: gi,
      hub: { x: round(hub.x), y: y(hub.y) },
      items: items.map(({ label, id, box }) => ({ label, id, x: round(box.x), y: y(box.y) })),
    })),
  };
}

// push overlapping boxes apart, pull each one gently back to where it was aimed,
// and keep everything inside the stage
function relax(rects) {
  const movable = rects.filter((r) => !r.fixed);
  for (let iter = 0; iter < 400; iter++) {
    let moved = false;
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const A = rects[i];
        const B = rects[j];
        if (A.fixed && B.fixed) continue;
        const dx = B.x - A.x;
        const dy = B.y - A.y;
        const ox = (A.w + B.w) / 2 + GAP - Math.abs(dx);
        const oy = (A.h + B.h) / 2 + GAP - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        // move along the axis that needs the smaller push (y is cheaper: pills are wide)
        const alongY = oy < ox * 1.6;
        const sign = (d, fallback) => (d === 0 ? fallback : Math.sign(d));
        const push = (alongY ? oy : ox) + 0.5;
        const sa = A.fixed ? 0 : B.fixed ? 1 : 0.5;
        const sb = 1 - sa;
        if (alongY) {
          const s = sign(dy, i % 2 ? 1 : -1);
          A.y -= s * push * sa;
          B.y += s * push * sb;
        } else {
          const s = sign(dx, i % 2 ? 1 : -1);
          A.x -= s * push * sa;
          B.x += s * push * sb;
        }
      }
    }
    for (const r of movable) {
      if (iter < 300) {
        r.x += (r.ax - r.x) * 0.02;
        r.y += (r.ay - r.y) * 0.02;
      }
      r.x = Math.min(W - r.w / 2 - 4, Math.max(r.w / 2 + 4, r.x));
      r.y = Math.min(H - r.h / 2 - 4, Math.max(r.h / 2 + 4, r.y));
    }
    if (!moved && iter > 300) break;
  }
}
