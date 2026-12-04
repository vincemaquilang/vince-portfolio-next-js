'use client';

import { useEffect } from 'react';
import { whenRevealed } from './siteReveal';

// A crew of cursors that "builds" each element as it scrolls into view,
// like teammates working in a design tool. Edit the crew and targets here.

const CREW = [
  { name: 'Vince', color: '#e2983d' },
  { name: 'Pixel', color: '#7c5cff' },
  { name: 'Grid', color: '#1fa2ff' },
  { name: 'Type', color: '#ff4f8b' },
];

// 'type' = text revealed left to right with a caret, 'drag' = box dragged corner to corner.
// The hero (#home) and body text are never hidden: people should be able to read
// straight away. Only headings and cards further down get built.
const TARGETS = [
  { mode: 'type', selector: '.section:not(#home) h2' },
  {
    mode: 'drag',
    selector: [
      '.section h3',
      '.services-item',
      '.skills-group',
      '.works-filter',
      '.work-card',
      '.work-cta',
      '.timeline li',
      '.contact-form',
      '#contact h6',
      '#contact .form-item',
      '#footer .socails li',
    ].join(', '),
  },
];

const START_DELAY = 1300; // wait for the preloader to fade out (no intro)
const AFTER_INTRO = 600; // start once the intro has dissolved into the hero
const SPEED = 0.5; // multiplies every animation duration; lower = faster

const ARROW_SVG =
  '<svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true">' +
  '<path d="M1 1l15 7.2-6.6 1.9-3.2 6.4z" fill="currentColor" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>' +
  '</svg>';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Run a Web Animation, then keep its end state as inline style.
async function tween(el, keyframes, opts) {
  const anim = el.animate(keyframes, { fill: 'forwards', ...opts });
  try {
    await anim.finished;
  } catch {
    return;
  }
  Object.assign(el.style, keyframes[keyframes.length - 1]);
  anim.cancel();
}

function reveal(el) {
  el.removeAttribute('data-cc-pending');
  el.style.clipPath = '';
}

function onScreen(rect) {
  return rect.bottom > 0 && rect.top < window.innerHeight && rect.width > 4 && rect.height > 4;
}

export default function CursorCrew() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let stopped = false;
    const layer = document.createElement('div');
    layer.className = 'cc-layer';
    document.body.appendChild(layer);

    // Collect targets, skipping any nested inside another target.
    const modeOf = new Map();
    TARGETS.forEach(({ mode, selector }) => {
      document.querySelectorAll(selector).forEach((el) => {
        if (!modeOf.has(el)) modeOf.set(el, mode);
      });
    });
    const targets = [...modeOf.keys()].filter(
      (el) => ![...modeOf.keys()].some((other) => other !== el && other.contains(el))
    );
    targets.forEach((el) => el.setAttribute('data-cc-pending', ''));

    const cursors = CREW.map((c, i) => {
      const el = document.createElement('div');
      el.className = 'cc-cursor';
      el.style.color = c.color;
      el.innerHTML = `${ARROW_SVG}<span class="cc-caret"></span><span class="cc-tag">${c.name}</span>`;
      el.querySelector('.cc-tag').style.background = c.color;
      layer.appendChild(el);
      const x = window.innerWidth * (0.2 + 0.2 * i);
      const y = window.scrollY + window.innerHeight + 40;
      el.style.transform = `translate(${x}px, ${y}px)`;
      return { el, caret: el.querySelector('.cc-caret'), x, y, busy: false, hideTimer: 0 };
    });

    const queue = [];

    async function moveTo(cursor, x, y, duration, easing = 'cubic-bezier(.5,0,.2,1)') {
      // keep the arrow and its name tag on screen, or narrow pages scroll sideways
      x = Math.min(x, window.scrollX + document.documentElement.clientWidth - 64);
      const from = `translate(${cursor.x}px, ${cursor.y}px)`;
      const to = `translate(${x}px, ${y}px)`;
      cursor.x = x;
      cursor.y = y;
      await tween(cursor.el, [{ transform: from }, { transform: to }], { duration, easing });
    }

    function flyTime(cursor, x, y, pace) {
      return clamp(Math.hypot(x - cursor.x, y - cursor.y) * 0.6, 280, 750) * pace;
    }

    async function drag(cursor, el, rect, pace) {
      const x = rect.left + window.scrollX;
      const y = rect.top + window.scrollY;
      const w = rect.width;
      const h = rect.height;

      await moveTo(cursor, x, y, flyTime(cursor, x, y, pace));
      if (stopped) return;

      const box = document.createElement('div');
      box.className = 'cc-box';
      box.style.cssText = `left:${x}px;top:${y}px;color:${cursor.el.style.color}`;
      const size = document.createElement('span');
      size.className = 'cc-size';
      size.style.background = cursor.el.style.color;
      box.appendChild(size);
      layer.appendChild(box);

      const duration = clamp(Math.hypot(w, h) * 1.4, 450, 1000) * pace;
      const easing = 'cubic-bezier(.4,0,.3,1)';
      let raf = 0;
      const tick = () => {
        size.textContent = `${Math.round(box.offsetWidth)} × ${Math.round(box.offsetHeight)}`;
        raf = requestAnimationFrame(tick);
      };
      tick();

      await Promise.all([
        tween(box, [{ width: '0px', height: '0px' }, { width: `${w}px`, height: `${h}px` }], {
          duration,
          easing,
        }),
        tween(el, [{ clipPath: 'inset(0 100% 100% 0)' }, { clipPath: 'inset(0 0% 0% 0)' }], {
          duration,
          easing,
        }),
        moveTo(cursor, x + w, y + h, duration, easing),
      ]);
      cancelAnimationFrame(raf);
      size.textContent = `${Math.round(w)} × ${Math.round(h)}`;
      reveal(el);

      await wait(350 * pace);
      tween(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).then(() => box.remove());
    }

    async function type(cursor, el, rect, pace) {
      // Measure the text itself, not the full-width block it sits in.
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      const left = text.width ? text.left - rect.left : 0;
      const width = text.width || rect.width;

      const x = rect.left + left + window.scrollX;
      const y = rect.top + window.scrollY;
      const h = rect.height;

      await moveTo(cursor, x, y + h * 0.15, flyTime(cursor, x, y, pace));
      if (stopped) return;

      const chars = clamp((el.textContent || '').trim().length, 4, 45);
      const duration = clamp(chars * 32, 450, 1300) * pace;
      const easing = `steps(${chars}, end)`;
      cursor.caret.style.height = `${h * 0.7}px`;
      cursor.el.classList.add('cc-typing');

      await Promise.all([
        tween(
          el,
          [
            { clipPath: `inset(0 ${rect.width - left}px 0 0)` },
            { clipPath: `inset(0 ${Math.max(0, rect.width - left - width)}px 0 0)` },
          ],
          { duration, easing }
        ),
        moveTo(cursor, x + width, y + h * 0.15, duration, easing),
      ]);
      reveal(el);
      await wait(200 * pace);
      cursor.el.classList.remove('cc-typing');
    }

    async function work(cursor) {
      cursor.busy = true;
      clearTimeout(cursor.hideTimer);
      cursor.el.classList.add('cc-on');

      while (queue.length && !stopped) {
        const { el, mode } = queue.shift();
        if (!el.hasAttribute('data-cc-pending')) continue;
        const rect = el.getBoundingClientRect();
        // Scrolled past or hidden (e.g. filtered portfolio item): just show it.
        if (!onScreen(rect)) {
          reveal(el);
          continue;
        }
        const pace = (queue.length > 6 ? 0.6 : 1) * SPEED;
        if (mode === 'type') await type(cursor, el, rect, pace);
        else await drag(cursor, el, rect, pace);
      }

      cursor.busy = false;
      cursor.hideTimer = setTimeout(() => cursor.el.classList.remove('cc-on'), 1200);
    }

    function dispatch() {
      cursors.filter((c) => !c.busy).forEach((c) => {
        if (queue.length) work(c);
      });
    }

    // IntersectionObserver can't be used here: Chrome counts the element's own
    // clip-path, so a hidden element never "intersects". Check rects on scroll instead.
    let waiting = [...targets];
    let frame = 0;
    function scan() {
      frame = 0;
      const enter = window.innerHeight * 0.9;
      const visible = waiting.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top < enter && r.bottom > 0;
      });
      if (!visible.length) return;
      waiting = waiting.filter((el) => !visible.includes(el));
      visible.forEach((el) => queue.push({ el, mode: modeOf.get(el) }));
      // Build top to bottom, left to right.
      queue.sort((a, b) => {
        const ra = a.el.getBoundingClientRect();
        const rb = b.el.getBoundingClientRect();
        return ra.top - rb.top || ra.left - rb.left;
      });
      dispatch();
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(scan);
    };

    const stopWaiting = whenRevealed(
      () => {
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        scan();
      },
      START_DELAY,
      AFTER_INTRO
    );

    return () => {
      stopped = true;
      stopWaiting();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cursors.forEach((c) => clearTimeout(c.hideTimer));
      targets.forEach(reveal);
      layer.remove();
    };
  }, []);

  return null;
}
