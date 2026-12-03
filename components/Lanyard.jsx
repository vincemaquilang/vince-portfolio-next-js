'use client';

import { useEffect, useId, useRef } from 'react';

// ID badge hanging from a lanyard strap: drops in, swings, and can be
// grabbed and flung. Plain verlet physics, no 3D library.

const SEGMENTS = 12; // strap links
const GRAVITY = 0.55;
const DAMPING = 0.955; // lower = settles sooner
const MAX_SPEED = 28; // px per step, caps how hard it can be thrown
const ITERATIONS = 14;
// Twist on the strap (turning around its vertical axis), shows the back of the badge
const TWIST_DRIVE = 0.35; // how much sideways motion spins it
const TWIST_SPRING = 0.012; // pull back toward the face it should show
const TWIST_DAMPING = 0.95;
const REST_TOP = 8; // where the clasp hangs at rest (px from the wrapper top) when there's no alignTo
const START_DELAY = 1200; // let the preloader fade out first
// Laid out from the clip end upward, so a full name always sits just above the clip
const STRAP_NAME = 'VINCE MAQUILANG';
const STRAP_TEXT =
  Array(30).fill(STRAP_NAME).join('        ') + '  ';
// The strap carries on straight up this far past its anchor, so it always runs off the top of the screen
const STRAP_LEAD = 2000;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Deterministic barcode bars so server and client render the same thing.
const BARS = Array.from({ length: 34 }, (_, i) => ((i * 7 + 3) % 5 === 0 ? 3 : (i * 13) % 3 === 0 ? 2 : 1));

// alignTo: optional CSS selector; the badge's top edge hangs level with that element's top
export default function Lanyard({ alignTo }) {
  const strapId = useId().replace(/:/g, '');
  const wrapRef = useRef(null);
  const strapRef = useRef(null);
  const edgeRef = useRef(null);
  const cardRef = useRef(null);
  const nameRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const card = cardRef.current;
    const strap = strapRef.current;
    const edge = edgeRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // pts[0] = anchor (pinned), pts[SEGMENTS] = clasp / card top, pts[SEGMENTS + 1] = card bottom
    let pts = [];
    const anchor = { x: 0, y: 0 };
    let segLen = 20;
    let cardLen = 400;
    let ready = false;
    let running = false;
    let visible = true;
    let raf = 0;
    let last = 0;
    let acc = 0;
    let still = 0;
    let yaw = 0; // degrees around the vertical axis, 180 = back facing
    let spin = 0; // yaw speed
    let face = 0; // yaw the badge settles to: multiple of 360 = front, +180 = back (click flips it)
    let rotX = 0;
    let drag = null; // { id, t, ox, oy, x, y, sx, sy, at }

    function measure() {
      const w = wrap.getBoundingClientRect();
      if (w.width === 0) return false;
      const section = wrap.closest('.section');
      const top = section ? section.getBoundingClientRect().top : w.top - 240;
      anchor.x = w.width / 2;
      anchor.y = Math.min(-80, top - w.top);
      cardLen = card.offsetHeight;

      // hang the badge so its top edge lines up with the alignTo element (e.g. the heading),
      // but only when that element sits beside the badge; on small screens it's stacked below
      let restTop = REST_TOP;
      const target = alignTo && document.querySelector(alignTo);
      const t = target && target.getBoundingClientRect();
      const beside = t && t.width > 0 && t.left >= w.right - 4;
      if (beside) {
        const clasp = card.querySelector('.lanyard-faces').offsetTop; // clasp height above the badge
        restTop = t.top - w.top - clasp;
      }

      // keep enough strap showing for the whole name: below the top of the section, or below
      // the header when it's a solid bar (phones), even if the badge then hangs a bit lower
      const header = document.querySelector('header');
      const solidHeader =
        header && getComputedStyle(header).backgroundColor.replace(/\s/g, '') !== 'rgba(0,0,0,0)';
      const visibleTop = top + (solidHeader ? header.offsetHeight : 0);
      const nameLen = nameRef.current ? nameRef.current.getComputedTextLength() : 130;
      restTop = Math.max(restTop, visibleTop - w.top + nameLen + 8);
      segLen = Math.max(4, (restTop - anchor.y) / SEGMENTS);

      // stacked layout: make room for the whole badge so it doesn't hang over the heading
      const height = beside ? '' : `${Math.ceil(restTop + cardLen + 24)}px`;
      if (wrap.style.height !== height) wrap.style.height = height;
      return true;
    }

    function init(hanging) {
      pts = [];
      for (let i = 0; i <= SEGMENTS + 1; i++) {
        const clasp = hanging ? anchor.y + SEGMENTS * segLen : anchor.y - SEGMENTS * 6;
        // the card always starts upright (bottom below the clasp), or it can balance upside down
        const y =
          i > SEGMENTS
            ? clasp + cardLen
            : hanging
              ? anchor.y + i * segLen
              : anchor.y - i * 6; // strap bunched up above the section, ready to drop
        const x = anchor.x;
        // a small sideways kick on the drop so it lands with a swing
        const kick = hanging ? 0 : i > SEGMENTS - 2 ? 3 : 0;
        pts.push({ x, y, px: x + kick, py: y, inv: i === 0 ? 0 : i >= SEGMENTS ? 0.25 : 1 });
      }
    }

    function solve(a, b, len) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const w = a.inv + b.inv;
      if (!w) return;
      const diff = (d - len) / d / w;
      a.x += dx * diff * a.inv;
      a.y += dy * diff * a.inv;
      b.x -= dx * diff * b.inv;
      b.y -= dy * diff * b.inv;
    }

    function step() {
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        const vx = clamp((p.x - p.px) * DAMPING, -MAX_SPEED, MAX_SPEED);
        const vy = clamp((p.y - p.py) * DAMPING, -MAX_SPEED, MAX_SPEED);
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy + GRAVITY;
      }

      const top = pts[SEGMENTS];
      const bot = pts[SEGMENTS + 1];
      for (let k = 0; k < ITERATIONS; k++) {
        if (drag) {
          // keep the grabbed spot of the card under the pointer
          let tx = drag.x - drag.ox;
          let ty = drag.y - drag.oy;
          const reach = SEGMENTS * segLen * 1.12 + drag.t * cardLen;
          const dist = Math.hypot(tx - anchor.x, ty - anchor.y);
          if (dist > reach) {
            tx = anchor.x + ((tx - anchor.x) / dist) * reach;
            ty = anchor.y + ((ty - anchor.y) / dist) * reach;
          }
          const dx = tx - (top.x + (bot.x - top.x) * drag.t);
          const dy = ty - (top.y + (bot.y - top.y) * drag.t);
          top.x += dx;
          top.y += dy;
          bot.x += dx;
          bot.y += dy;
        }
        for (let i = 0; i < SEGMENTS; i++) solve(pts[i], pts[i + 1], segLen);
        solve(top, bot, cardLen);
        pts[0].x = anchor.x;
        pts[0].y = anchor.y;
      }

      // sideways motion twists the strap; it untwists back to the chosen face
      const vx = (top.x + bot.x - top.px - bot.px) / 2;
      spin += vx * TWIST_DRIVE - (yaw - face) * TWIST_SPRING;
      spin *= TWIST_DAMPING;
      yaw += spin;
    }

    function render() {
      // strap: straight run down from off-screen, then a smooth curve through the links
      let d =
        `M${pts[0].x.toFixed(1)} ${(pts[0].y - STRAP_LEAD).toFixed(1)}` +
        ` L${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 1; i < SEGMENTS - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2;
        const my = (pts[i].y + pts[i + 1].y) / 2;
        d += ` Q${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
      }
      const end = pts[SEGMENTS];
      d += ` Q${pts[SEGMENTS - 1].x.toFixed(1)} ${pts[SEGMENTS - 1].y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
      strap.setAttribute('d', d);
      edge.setAttribute('d', d);

      const top = pts[SEGMENTS];
      const bot = pts[SEGMENTS + 1];
      const angle = -Math.atan2(bot.x - top.x, bot.y - top.y);

      // tip forward/back in 3D from how fast the card is moving
      const vx = (top.x + bot.x - top.px - bot.px) / 2;
      const vy = (top.y + bot.y - top.py - bot.py) / 2;
      rotX += (clamp(-vy * 1.6, -22, 22) - rotX) * 0.12;

      card.style.transform =
        `translate3d(${(top.x - card.offsetWidth / 2).toFixed(1)}px, ${top.y.toFixed(1)}px, 0) ` +
        `rotate(${angle.toFixed(4)}rad) perspective(900px) ` +
        `rotateY(${yaw.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`;
      // shine slides across as it turns
      const turn = ((((yaw + 90) % 180) + 180) % 180) - 90;
      card.style.setProperty('--sheen', `${(50 + turn * 1.2).toFixed(1)}%`);

      return Math.abs(vx) + Math.abs(vy) + Math.abs(spin) * 0.2 + Math.abs(yaw - face) * 0.02;
    }

    function frame(now) {
      if (!running) return;
      const dt = Math.min(64, now - (last || now));
      last = now;
      acc += dt;
      let n = 0;
      while (acc >= 16.67 && n < 4) {
        step();
        acc -= 16.67;
        n++;
      }
      if (n === 4) acc = 0;
      const motion = render();
      still = motion < 0.03 && !drag ? still + 1 : 0;
      if (still > 45 || !visible) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    function wake() {
      if (running || !ready || !visible) return;
      running = true;
      still = 0;
      last = 0;
      acc = 0;
      raf = requestAnimationFrame(frame);
    }

    function localPoint(e) {
      const r = wrap.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function onDown(e) {
      if (!ready || e.button > 0) return;
      e.preventDefault();
      const p = localPoint(e);
      const top = pts[SEGMENTS];
      const bot = pts[SEGMENTS + 1];
      const ax = bot.x - top.x;
      const ay = bot.y - top.y;
      const t = clamp(((p.x - top.x) * ax + (p.y - top.y) * ay) / (cardLen * cardLen), 0, 1);
      drag = {
        id: e.pointerId,
        t,
        ox: p.x - (top.x + ax * t),
        oy: p.y - (top.y + ay * t),
        x: p.x,
        y: p.y,
        sx: e.clientX,
        sy: e.clientY,
        at: performance.now(),
      };
      card.setPointerCapture(e.pointerId);
      card.classList.add('is-dragging');
      wake();
    }

    function onMove(e) {
      if (drag && e.pointerId === drag.id) {
        const p = localPoint(e);
        drag.x = p.x;
        drag.y = p.y;
      } else if (!drag && e.pointerType === 'mouse' && ready) {
        // brushing past the card gives it a little push
        const bot = pts[SEGMENTS + 1];
        bot.px -= clamp(e.movementX, -20, 20) * 0.06;
        wake();
      }
    }

    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      // a click (no real drag) flips the badge over
      const click =
        e.type === 'pointerup' &&
        Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5 &&
        performance.now() - drag.at < 500;
      drag = null;
      card.classList.remove('is-dragging');
      if (click) flip();
      wake();
    }

    function flip() {
      const showBack = card.dataset.face !== 'back';
      card.dataset.face = showBack ? 'back' : 'front';
      // settle on the matching angle closest to where it is now, so it turns the short way
      const base = showBack ? 180 : 0;
      const d = ((((base - yaw) % 360) + 540) % 360) - 180;
      face = yaw + (d === -180 ? 180 : d);
      wake();
    }

    function onKey(e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        flip();
      }
    }

    function start() {
      if (!measure()) return;
      init(reduce);
      ready = true;
      render();
      wrap.classList.add('is-ready');
      if (!reduce) wake();
    }

    let startTimer = 0;
    const ro = new ResizeObserver(() => {
      if (!ready) {
        if (!startTimer) startTimer = setTimeout(start, reduce ? 0 : START_DELAY);
        return;
      }
      if (!measure()) return;
      render();
      wake();
    });
    ro.observe(wrap);

    // a height-only window change moves the hero without resizing the badge area,
    // so re-measure the strap's anchor on any window resize too
    function onWindowResize() {
      if (!ready || !measure()) return;
      render();
      wake();
    }
    window.addEventListener('resize', onWindowResize);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    io.observe(wrap);

    card.addEventListener('pointerdown', onDown);
    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerup', onUp);
    card.addEventListener('pointercancel', onUp);
    card.addEventListener('keydown', onKey);

    return () => {
      card.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onWindowResize);
      running = false;
      cancelAnimationFrame(raf);
      clearTimeout(startTimer);
      ro.disconnect();
      io.disconnect();
      card.removeEventListener('pointerdown', onDown);
      card.removeEventListener('pointermove', onMove);
      card.removeEventListener('pointerup', onUp);
      card.removeEventListener('pointercancel', onUp);
    };
  }, []);

  return (
    <div className="lanyard" ref={wrapRef}>
      <svg className="lanyard-strap" aria-hidden="true">
        <path ref={edgeRef} className="lanyard-strap-edge" />
        <path ref={strapRef} id={strapId} className="lanyard-strap-band" />
        <text className="lanyard-strap-text" dy="3.2" textAnchor="end">
          <textPath href={`#${strapId}`} startOffset="100%">
            {STRAP_TEXT}
          </textPath>
        </text>
        {/* hidden copy of one name (plus the gap above the clip), used to measure how much strap it needs */}
        <text ref={nameRef} className="lanyard-strap-text" visibility="hidden">
          {STRAP_NAME + '  '}
        </text>
      </svg>

      <div
        className="lanyard-card"
        ref={cardRef}
        data-face="front"
        tabIndex={0}
        role="button"
        aria-label="ID badge for Vince Maquilang. Drag to swing it, click or press Enter to flip it over."
      >
        {/* strap end cap -> swivel hook -> split ring through the hole in the badge */}
        <div className="lanyard-clasp" aria-hidden="true">
          <span className="lanyard-clasp-cap" />
          <span className="lanyard-clasp-hook" />
          <span className="lanyard-clasp-ring" />
        </div>
        <div className="lanyard-faces">
          <div className="lanyard-badge">
            <span className="lanyard-hole" aria-hidden="true" />
            <div className="lanyard-head">
              <span>Vince Portfolio</span>
              <span suppressHydrationWarning>{new Date().getFullYear()}</span>
            </div>
            <div className="lanyard-photo">
              <img
                src="/images/about.jpg"
                alt="Portrait of Vince Maquilang, Full Stack Developer"
                fetchPriority="high"
                draggable={false}
              />
            </div>
            <span className="lanyard-pill">Open for freelance</span>
            <div className="lanyard-name">Vince</div>
            <div className="lanyard-role">Full Stack Developer</div>
            <div className="lanyard-foot">
              <span>vincemaquilang.web.app</span>
              <span className="lanyard-barcode" aria-hidden="true">
                {BARS.map((w, i) => (
                  <i key={i} style={{ width: w }} />
                ))}
              </span>
            </div>
            <span className="lanyard-sheen" aria-hidden="true" />
          </div>

          <div className="lanyard-badge lanyard-back" aria-hidden="true">
            <span className="lanyard-hole" />
            <div className="lanyard-head">
              <span>Vince Portfolio</span>
              <span>ID 1998-1028</span>
            </div>
            <div className="lanyard-monogram">V</div>
            <div className="lanyard-back-name">Vince Vincent Maquilang</div>
            <div className="lanyard-role">Full Stack Developer · Cebu, PH</div>
            <ul className="lanyard-skills">
              <li>C# / .NET</li>
              <li>SQL Server</li>
              <li>Angular</li>
              <li>AI / LLMs</li>
            </ul>
            <p className="lanyard-return">
              If found, please return to
              <br />
              vincemaquilang.web.app
            </p>
            <div className="lanyard-foot">
              <span>github.com/vincemaquilang</span>
              <span className="lanyard-barcode">
                {BARS.map((w, i) => (
                  <i key={i} style={{ width: w }} />
                ))}
              </span>
            </div>
            <span className="lanyard-sheen" />
          </div>
        </div>
      </div>
    </div>
  );
}
