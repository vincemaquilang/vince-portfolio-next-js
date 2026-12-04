'use client';

import dynamic from 'next/dynamic';
import { Component, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Lanyard from './Lanyard';
import canUse3D from './canUse3D';
import { whenRevealed } from './siteReveal';

// Picks the 3D lanyard (three.js) when the browser can run it, otherwise the CSS one.
// The 3D scene is loaded on demand so three.js stays out of the first page load.

const LanyardScene = dynamic(() => import('./LanyardScene'), { ssr: false });

const PX = 100; // keep in step with LanyardScene
const CLASP_PX = 30;
const ANCHOR_PX = -80; // strap anchor sits this far above the top of the section
const NAME_ROOM = 150; // strap that must show below the header so the name on it is readable

class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function cardSize(vw) {
  if (vw <= 575) return { w: 200, h: 304 };
  if (vw <= 991) return { w: 220, h: 334 };
  return { w: 250, h: 380 };
}

function Stage({ alignTo, onFail }) {
  const wrapRef = useRef(null);
  const controls = useRef(null);
  const [section, setSection] = useState(null);
  const [layout, setLayout] = useState(null);
  const [visible, setVisible] = useState(true);
  // only one WebGL context at a time: the intro's canvas is gone before this one mounts
  const [revealed, setRevealed] = useState(false);
  useEffect(() => whenRevealed(() => setRevealed(true), 0, 0), []);

  const measure = useCallback(() => {
    const wrap = wrapRef.current;
    const sec = wrap && wrap.closest('.section');
    if (!sec) return;
    const s = sec.getBoundingClientRect();
    const w = wrap.getBoundingClientRect();
    if (!w.width) return;
    const card = cardSize(window.innerWidth);
    const wrapTop = w.top - s.top;

    // hang the badge level with the alignTo element when it sits beside the badge;
    // on small screens it's stacked below, so the badge hangs in its own space
    const t = alignTo && document.querySelector(alignTo)?.getBoundingClientRect();
    const beside = t && t.width > 0 && t.left >= w.right - 4;
    let restTop = beside ? t.top - s.top : wrapTop + 8 + CLASP_PX;

    // keep the strap visible below a solid header (phones) so the name on it shows
    const header = document.querySelector('header');
    const solid =
      header && getComputedStyle(header).backgroundColor.replace(/\s/g, '') !== 'rgba(0,0,0,0)';
    restTop = Math.max(restTop, (solid ? header.offsetHeight : 0) + NAME_ROOM);

    const wrapHeight = beside ? null : Math.ceil(restTop - wrapTop + card.h + 24);
    const height = wrapHeight ? `${wrapHeight}px` : '';
    if (wrap.style.height !== height) wrap.style.height = height;

    const bottom = Math.max(wrapTop + (wrapHeight ?? w.height), restTop + card.h) + 140;
    setSection(sec);
    setLayout({
      stage: { top: -wrapTop, left: -(w.left - s.left), width: s.width, height: bottom },
      anchor: { x: (w.left - s.left + w.width / 2) / PX, y: -ANCHOR_PX / PX },
      seg: (restTop - CLASP_PX - ANCHOR_PX) / 3 / PX,
      w: card.w / PX,
      h: card.h / PX,
    });
  }, [alignTo]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(wrapRef.current);
    const sec = wrapRef.current.closest('.section');
    if (sec) ro.observe(sec);
    window.addEventListener('resize', measure);
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    io.observe(wrapRef.current.closest('.section') || wrapRef.current);
    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  return (
    <div
      className="lanyard3d"
      ref={wrapRef}
      tabIndex={0}
      role="button"
      aria-label="3D ID badge for Vince Maquilang. Drag to swing it, click or press Enter to flip it over."
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          controls.current?.flip();
        }
      }}
    >
      {revealed && layout && section && (
        <div className="lanyard3d-stage" style={layout.stage}>
          <SceneBoundary onFail={onFail}>
            <LanyardScene layout={layout} eventSource={section} controls={controls} visible={visible} />
          </SceneBoundary>
        </div>
      )}
    </div>
  );
}

export default function Lanyard3D({ alignTo }) {
  const [mode, setMode] = useState('pending');
  useEffect(() => setMode(canUse3D() ? '3d' : 'css'), []);

  if (mode === 'css') return <Lanyard alignTo={alignTo} />;
  if (mode === 'pending') return <div className="lanyard3d" aria-hidden="true" />;
  return <Stage alignTo={alignTo} onFail={() => setMode('css')} />;
}
