// Draws what the laptop's display shows, onto a 2D canvas. Used as the 3D screen's
// texture and, as-is, by the no-3D fallback. All drawing happens in a 1280x800 design
// space that is scaled to the canvas size.

import { AI_CHAT, AI_LOCAL, CODE_FILES, STORY_PROJECTS, TERMINAL_LINES } from './storyData';

export const DESIGN_W = 1280;
export const DESIGN_H = 800;

const MONO = '"JetBrains Mono", Consolas, "Courier New", monospace';
const SANS = 'Poppins, "Segoe UI", Arial, sans-serif';
const HERO_IMAGE = '/images/upper-bg.jpg';

const C = {
  bg: '#1b1c21',
  panel: '#22232a',
  bar: '#15161a',
  line: '#2c2e36',
  text: '#d6d7de',
  dim: '#7c7f8c',
  orange: '#e2983d',
  green: '#4fd1a5',
  blue: '#5fb3ff',
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => v * v * (3 - 2 * v);

// ---------------------------------------------------------------- assets

export function loadScreenAssets() {
  const images = new Map();
  const srcs = [HERO_IMAGE, ...STORY_PROJECTS.map((p) => p.image)];
  const loads = srcs.map(
    (src) =>
      new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          images.set(src, img);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = src;
      })
  );
  const fonts =
    typeof document !== 'undefined' && document.fonts
      ? Promise.all([
          document.fonts.load(`400 20px ${MONO}`),
          document.fonts.load(`600 20px ${SANS}`),
        ]).catch(() => {})
      : Promise.resolve();
  return { images, ready: Promise.all([...loads, fonts]) };
}

// ---------------------------------------------------------------- helpers

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cover(ctx, img, x, y, w, h, alignY = 0) {
  const s = Math.max(w / img.width, h / img.height);
  const iw = img.width * s;
  const ih = img.height * s;
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) * alignY, iw, ih);
}

// Break text into lines that fit `maxW`
function wrap(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

function cursor(ctx, x, y, h, time) {
  if (Math.floor(time * 1.8) % 2 === 0) {
    ctx.fillStyle = C.orange;
    ctx.fillRect(x, y, 3, h);
  }
}

// ---------------------------------------------------------------- syntax colours

const KEYWORDS = {
  sql: /^(SELECT|FROM|JOIN|ON|WHERE|AND|OR|BETWEEN|ORDER|BY|AS|INNER|LEFT|GROUP|DATEADD)$/i,
  cs: /^(public|private|async|await|var|new|return|class|void|static|readonly|using|if|else|foreach|in|this|true|false|null|int|string|decimal|bool)$/,
  ts: /^(export|default|function|class|constructor|private|public|const|let|return|import|from)$/,
};

function tokenColor(lang, tok) {
  if (/^(--|\/\/)/.test(tok)) return '#6a9955';
  if (/^['"`]/.test(tok)) return '#ce9178';
  if (/^\d/.test(tok)) return '#b5cea8';
  if (/^@/.test(tok)) return lang === 'ts' ? '#dcdcaa' : '#9cdcfe';
  if (KEYWORDS[lang]?.test(tok)) return lang === 'sql' ? '#569cd6' : '#c586c0';
  if (/^[A-Z][A-Za-z0-9]*$/.test(tok)) return '#4ec9b0';
  if (/^[a-z_][A-Za-z0-9_]*$/.test(tok)) return '#9cdcfe';
  return C.text;
}

// Split one line into coloured tokens (comments run to the end of the line)
function tokenize(line) {
  const out = [];
  const re = /(--.*$|\/\/.*$|'[^']*'?|"[^"]*"?|`[^`]*`?|@\w+|\d[\d.]*|\w+|\s+|.)/g;
  let m;
  while ((m = re.exec(line))) out.push(m[0]);
  return out;
}

function drawCodeLine(ctx, lang, line, x, y) {
  let cx = x;
  for (const tok of tokenize(line)) {
    ctx.fillStyle = /^\s+$/.test(tok) ? C.text : tokenColor(lang, tok);
    ctx.fillText(tok, cx, y);
    cx += ctx.measureText(tok).width;
  }
  return cx;
}

// ---------------------------------------------------------------- window chrome

function editorFrame(ctx, tabs, active) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
  // title bar + tabs
  ctx.fillStyle = C.bar;
  ctx.fillRect(0, 0, DESIGN_W, 52);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(26 + i * 22, 26, 7, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.font = `15px ${MONO}`;
  let x = 110;
  tabs.forEach((t, i) => {
    const w = ctx.measureText(t).width + 40;
    ctx.fillStyle = i === active ? C.bg : C.bar;
    ctx.fillRect(x, 8, w, 44);
    if (i === active) {
      ctx.fillStyle = C.orange;
      ctx.fillRect(x, 8, w, 2);
    }
    ctx.fillStyle = i === active ? C.text : C.dim;
    ctx.fillText(t, x + 20, 36);
    x += w + 2;
  });
  // activity bar
  ctx.fillStyle = C.bar;
  ctx.fillRect(0, 52, 56, DESIGN_H - 52);
  ctx.fillStyle = C.line;
  for (let i = 0; i < 4; i++) roundRect(ctx, 16, 76 + i * 56, 24, 24, 5), ctx.fill();
  // status bar
  ctx.fillStyle = '#2a2215';
  ctx.fillRect(0, DESIGN_H - 30, DESIGN_W, 30);
  ctx.fillStyle = C.orange;
  ctx.font = `13px ${MONO}`;
  ctx.fillText('main', 72, DESIGN_H - 10);
  ctx.fillStyle = C.dim;
  ctx.fillText('UTF-8   Ln 1, Col 1   Spaces: 4', DESIGN_W - 300, DESIGN_H - 10);
}

// ---------------------------------------------------------------- scenes

function drawBlank(ctx, t, time) {
  editorFrame(ctx, ['untitled'], 0);
  ctx.font = `22px ${MONO}`;
  ctx.fillStyle = '#4a4d58';
  ctx.fillText('1', 78, 106);
  cursor(ctx, 120, 86, 28, time);
  // a quiet hint, fading in
  ctx.globalAlpha = clamp01((t - 0.35) * 3) * 0.55;
  ctx.font = `20px ${MONO}`;
  ctx.fillStyle = C.dim;
  ctx.textAlign = 'center';
  ctx.fillText('// every project starts here', DESIGN_W / 2 + 28, DESIGN_H / 2);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

function drawCode(ctx, t, time) {
  const n = CODE_FILES.length;
  const pos = clamp01(t) * n;
  const idx = Math.min(n - 1, Math.floor(pos));
  const local = clamp01((pos - idx) * 1.25); // finish typing a little before the next file
  const file = CODE_FILES[idx];
  editorFrame(
    ctx,
    CODE_FILES.map((f) => f.name),
    idx
  );
  const total = file.code.length;
  const shown = Math.floor(total * ease(local));
  const lines = file.code.slice(0, shown).split('\n');
  ctx.font = `21px ${MONO}`;
  const lh = 34;
  let lastX = 120;
  lines.forEach((line, i) => {
    const y = 106 + i * lh;
    ctx.fillStyle = '#4a4d58';
    ctx.textAlign = 'right';
    ctx.fillText(String(i + 1), 96, y);
    ctx.textAlign = 'left';
    lastX = drawCodeLine(ctx, file.lang, line, 120, y);
  });
  cursor(ctx, lastX + 2, 106 + (lines.length - 1) * lh - 22, 28, shown < total ? 0 : time);
}

function drawApp(ctx) {
  // the running app: a light dashboard
  ctx.fillStyle = '#f4f5f8';
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
  ctx.fillStyle = '#1d2433';
  ctx.fillRect(0, 0, 230, DESIGN_H);
  ctx.font = `600 22px ${SANS}`;
  ctx.fillStyle = '#fff';
  ctx.fillText('Resident Portal', 28, 52);
  ctx.font = `16px ${SANS}`;
  ['Dashboard', 'Residents', 'Leases', 'Balances', 'Reports', 'Settings'].forEach((s, i) => {
    if (i === 0) {
      ctx.fillStyle = 'rgba(226,152,61,0.18)';
      roundRect(ctx, 16, 92 + i * 48 - 26, 198, 38, 8);
      ctx.fill();
    }
    ctx.fillStyle = i === 0 ? C.orange : '#aeb6c8';
    ctx.fillText(s, 34, 92 + i * 48);
  });
  ctx.fillStyle = '#1d2433';
  ctx.font = `600 28px ${SANS}`;
  ctx.fillText('Dashboard', 270, 64);
  const cards = [
    ['Residents', '1,248', '#5fb3ff'],
    ['Due this week', '86', C.orange],
    ['Collected', '94%', '#4fd1a5'],
  ];
  cards.forEach(([k, v, c], i) => {
    const x = 270 + i * 320;
    ctx.fillStyle = '#fff';
    roundRect(ctx, x, 96, 296, 130, 14);
    ctx.fill();
    ctx.fillStyle = c;
    ctx.fillRect(x, 96, 6, 130);
    ctx.fillStyle = '#6b7385';
    ctx.font = `16px ${SANS}`;
    ctx.fillText(k, x + 28, 136);
    ctx.fillStyle = '#1d2433';
    ctx.font = `600 40px ${SANS}`;
    ctx.fillText(v, x + 28, 196);
  });
  ctx.fillStyle = '#fff';
  roundRect(ctx, 270, 256, 936, 500, 14);
  ctx.fill();
  ctx.font = `600 15px ${SANS}`;
  ctx.fillStyle = '#6b7385';
  ['Resident', 'Lot', 'Due date', 'Amount', 'Status'].forEach((h, i) => ctx.fillText(h, 300 + i * 185, 298));
  const rows = [
    ['M. Santos', '14', 'Mon', '$640', 'Due'],
    ['J. Reyes', '22', 'Tue', '$585', 'Paid'],
    ['A. Cruz', '7', 'Wed', '$610', 'Due'],
    ['L. Garcia', '31', 'Thu', '$640', 'Paid'],
    ['R. Lim', '3', 'Fri', '$555', 'Due'],
    ['K. Tan', '18', 'Sat', '$600', 'Paid'],
  ];
  ctx.font = `16px ${SANS}`;
  rows.forEach((r, j) => {
    const y = 350 + j * 62;
    ctx.fillStyle = '#eef0f4';
    ctx.fillRect(296, y - 36, 884, 1);
    r.forEach((cell, i) => {
      if (i === 4) {
        const paid = cell === 'Paid';
        ctx.fillStyle = paid ? 'rgba(79,209,165,0.16)' : 'rgba(226,152,61,0.18)';
        roundRect(ctx, 300 + i * 185 - 8, y - 22, 70, 30, 15);
        ctx.fill();
        ctx.fillStyle = paid ? '#1f9c73' : '#b06a15';
      } else ctx.fillStyle = '#2b3242';
      ctx.fillText(cell, 300 + i * 185, y);
    });
  });
}

function drawTerminal(ctx, t, time) {
  ctx.fillStyle = '#121317';
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
  ctx.fillStyle = C.bar;
  ctx.fillRect(0, 0, DESIGN_W, 44);
  ctx.font = `15px ${MONO}`;
  ctx.fillStyle = C.dim;
  ctx.textAlign = 'center';
  ctx.fillText('vince@dev: ~/resident-portal', DESIGN_W / 2, 28);
  ctx.textAlign = 'left';
  ctx.font = `21px ${MONO}`;
  const n = TERMINAL_LINES.length;
  const pos = clamp01(t * 1.08) * n;
  let y = 96;
  for (let i = 0; i < n; i++) {
    const local = clamp01(pos - i);
    if (local <= 0) break;
    const { cmd, out } = TERMINAL_LINES[i];
    ctx.fillStyle = C.green;
    ctx.fillText('❯', 40, y);
    ctx.fillStyle = C.text;
    const typed = cmd.slice(0, Math.floor(cmd.length * clamp01(local * 1.6)));
    ctx.fillText(typed, 72, y);
    if (local < 0.62) {
      cursor(ctx, 74 + ctx.measureText(typed).width, y - 22, 28, local < 0.6 ? 0 : time);
      break;
    }
    y += 38;
    ctx.fillStyle = out.startsWith('✓') ? C.green : C.dim;
    ctx.fillText(out, 72, y);
    y += 62;
  }
  // deploy progress bar fills over the last command
  const deploy = clamp01(pos - (n - 1));
  if (deploy > 0) {
    ctx.fillStyle = C.line;
    roundRect(ctx, 40, DESIGN_H - 76, DESIGN_W - 80, 12, 6);
    ctx.fill();
    ctx.fillStyle = C.orange;
    roundRect(ctx, 40, DESIGN_H - 76, (DESIGN_W - 80) * deploy, 12, 6);
    ctx.fill();
  }
}

function drawAI(ctx, t, time) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
  // left: chat
  ctx.fillStyle = C.panel;
  ctx.fillRect(0, 0, 760, DESIGN_H);
  ctx.font = `600 18px ${SANS}`;
  ctx.fillStyle = C.text;
  ctx.fillText('Assistant', 36, 46);
  ctx.fillStyle = C.line;
  ctx.fillRect(0, 70, 760, 1);
  // user bubble
  ctx.font = `18px ${SANS}`;
  const q = wrap(ctx, AI_CHAT.prompt, 420);
  const qh = q.length * 28 + 28;
  ctx.fillStyle = '#3a2d1c';
  roundRect(ctx, 760 - 36 - 470, 100, 470, qh, 16);
  ctx.fill();
  ctx.fillStyle = '#f3d9b6';
  q.forEach((l, i) => ctx.fillText(l, 760 - 36 - 446, 134 + i * 28));
  // streamed answer
  const a = clamp01(t / 0.55);
  const shown = AI_CHAT.answer.slice(0, Math.floor(AI_CHAT.answer.length * a));
  const lines = wrap(ctx, shown, 600);
  const ay = 120 + qh + 20;
  ctx.fillStyle = '#2b2d36';
  roundRect(ctx, 36, ay, 650, Math.max(1, lines.length) * 30 + 30, 16);
  ctx.fill();
  ctx.fillStyle = C.text;
  lines.forEach((l, i) => ctx.fillText(l, 60, ay + 38 + i * 30));
  if (a < 1) {
    const last = lines[lines.length - 1] || '';
    cursor(ctx, 62 + ctx.measureText(last).width, ay + 18 + (Math.max(1, lines.length) - 1) * 30, 24, 0);
  }
  // message box
  ctx.fillStyle = C.bg;
  roundRect(ctx, 36, DESIGN_H - 92, 688, 56, 28);
  ctx.fill();
  ctx.strokeStyle = '#3a3c46';
  ctx.stroke();
  ctx.fillStyle = C.dim;
  ctx.fillText('Message the assistant…', 64, DESIGN_H - 58);
  ctx.fillStyle = C.orange;
  ctx.beginPath();
  ctx.arc(696, DESIGN_H - 64, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(689, DESIGN_H - 65);
  ctx.lineTo(696, DESIGN_H - 72);
  ctx.lineTo(703, DESIGN_H - 65);
  ctx.moveTo(696, DESIGN_H - 72);
  ctx.lineTo(696, DESIGN_H - 56);
  ctx.stroke();
  ctx.lineWidth = 1;
  // right: local model terminal, running while the answer streams in
  ctx.fillStyle = '#121317';
  ctx.fillRect(760, 0, DESIGN_W - 760, DESIGN_H);
  ctx.font = `15px ${MONO}`;
  ctx.fillStyle = C.dim;
  ctx.fillText('local model', 790, 46);
  const b = clamp01((t - 0.2) / 0.5);
  ctx.font = `16px ${MONO}`;
  let y = 110;
  ctx.fillStyle = C.green;
  ctx.fillText('❯', 790, y);
  ctx.fillStyle = C.text;
  ctx.fillText(AI_LOCAL.cmd.slice(0, Math.floor(AI_LOCAL.cmd.length * clamp01(b * 3))), 814, y);
  if (b > 0.33) {
    y += 46;
    ctx.fillStyle = C.dim;
    wrap(ctx, AI_LOCAL.prompt, 440).forEach((l) => {
      ctx.fillText(l, 790, y);
      y += 26;
    });
  }
  if (b > 0.66) {
    y += 24;
    ctx.fillStyle = C.orange;
    const json = AI_LOCAL.json.slice(0, Math.floor(AI_LOCAL.json.length * clamp01((b - 0.66) * 3)));
    wrap(ctx, json, 440).forEach((l) => {
      ctx.fillText(l, 790, y);
      y += 26;
    });
  } else if (b > 0) cursor(ctx, 790, y + 14, 22, time);
}

// Which project the Work scene shows at local progress t, and how far through it
export function projectAt(t) {
  const n = STORY_PROJECTS.length;
  const pos = clamp01(t) * n;
  const idx = Math.min(n - 1, Math.floor(pos));
  return { idx, local: pos - idx, n };
}

function drawBrowser(ctx, t, images) {
  const { idx, local } = projectAt(t);
  const p = STORY_PROJECTS[idx];
  ctx.fillStyle = '#e9eaee';
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
  ctx.fillStyle = '#dfe1e6';
  ctx.fillRect(0, 0, DESIGN_W, 84);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(26 + i * 22, 24, 7, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#fff';
  roundRect(ctx, 120, 42, DESIGN_W - 240, 32, 16);
  ctx.fill();
  ctx.font = `15px ${SANS}`;
  ctx.fillStyle = '#3b4150';
  ctx.fillText(`🔒  ${p?.url || ''}`, 144, 64);
  const img = p && images.get(p.image);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 84, DESIGN_W, DESIGN_H - 84);
  ctx.clip();
  if (img) {
    // gentle scroll down the page while it's on screen, like someone browsing it
    const s = DESIGN_W / img.width;
    const ih = img.height * s;
    const maxScroll = Math.max(0, ih - (DESIGN_H - 84));
    ctx.drawImage(img, 0, 84 - maxScroll * ease(clamp01(local)) * 0.6, DESIGN_W, ih);
  } else {
    ctx.fillStyle = '#c9ccd4';
    ctx.fillRect(0, 84, DESIGN_W, DESIGN_H - 84);
  }
  ctx.restore();
  // fade between projects
  const edge = Math.min(local, 1 - local);
  if (edge < 0.08) {
    ctx.fillStyle = `rgba(233,234,238,${1 - edge / 0.08})`;
    ctx.fillRect(0, 84, DESIGN_W, DESIGN_H - 84);
  }
}

function drawHello(ctx, images) {
  const img = images.get(HERO_IMAGE);
  if (img) cover(ctx, img, 0, 0, DESIGN_W, DESIGN_H, 0.5);
  else {
    ctx.fillStyle = '#9aa08f';
    ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
  ctx.fillStyle = '#343a40';
  ctx.font = `600 54px ${SANS}`;
  ctx.fillText('I’m Vince Vincent Maquilang', 120, 360);
  ctx.font = `26px ${SANS}`;
  ctx.fillText('Full Stack Developer.', 122, 420);
  ctx.fillStyle = C.orange;
  roundRect(ctx, 122, 470, 210, 58, 29);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.font = `500 21px ${SANS}`;
  ctx.fillText('Download CV', 162, 507);
}

// ---------------------------------------------------------------- entry

// kind: one of the scene `screen` values. t: 0..1 progress through that scene.
// time: seconds, for the blinking cursor.
export function drawScreen(ctx, kind, t, time, images) {
  const sx = ctx.canvas.width / DESIGN_W;
  const sy = ctx.canvas.height / DESIGN_H;
  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
  switch (kind) {
    case 'code':
      return drawCode(ctx, t, time);
    case 'app':
      return drawApp(ctx);
    case 'terminal':
      return drawTerminal(ctx, t, time);
    case 'ai':
      return drawAI(ctx, t, time);
    case 'browser':
      return drawBrowser(ctx, t, images);
    case 'hello':
      return drawHello(ctx, images);
    default:
      return drawBlank(ctx, t, time);
  }
}
