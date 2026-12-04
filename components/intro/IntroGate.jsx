'use client';

import dynamic from 'next/dynamic';
import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { portfolioItems } from '../../lib/data';
import canUse3D from '../canUse3D';
import { revealSite } from '../siteReveal';
import { readSoundPref, startLakeAmbience, writeSoundPref } from './lakeAmbience';
import {
  formatManila,
  horizonFraction,
  isParolSeason,
  manilaHours,
} from './introLayout';

// "Dusk Lanterns": a skippable 3D gateway in front of the portfolio. The site underneath
// is server-rendered as always; this covers it on load (see the head script in
// app/layout.jsx) and then dissolves into the hero photo.
// All text and controls are HTML here; IntroScene only draws.

const IntroScene = dynamic(() => import('./IntroScene'), { ssr: false });

const ENTER_AFTER = 1500; // the Enter button shows by then, whatever else is happening
const TYPE_DONE = 1500; // horizon stroke + greeting
const BLOOM_MS = 1500;
const PHOTO_FADE = 700;
const LEAVE_FADE = 800;

const ARROW = (
  <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true">
    <path
      d="M1 1l15 7.2-6.6 1.9-3.2 6.4z"
      fill="currentColor"
      stroke="#fff"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

const SPEAKER = (on) => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" stroke="none" />
    {on ? (
      <>
        <path d="M16.5 8.5a5 5 0 0 1 0 7" />
        <path d="M19 6a8.5 8.5 0 0 1 0 12" />
      </>
    ) : (
      <path d="M17 9.5l5 5M22 9.5l-5 5" />
    )}
  </svg>
);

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

function params() {
  const q = new URLSearchParams(window.location.search);
  const num = (k) => (q.has(k) && !Number.isNaN(Number(q.get(k))) ? Number(q.get(k)) : null);
  return {
    sky: num('sky'), // preview another hour: ?sky=21.5
    parol: q.has('parol') ? q.get('parol') === '1' : null,
    pose: q.get('pose'),
  };
}

// Size of the hero once the page is back: the photo is its cover background from the
// top-left corner. The scrollbar returns with the page, so allow for its width.
export function heroFrame() {
  const hero = document.getElementById('home');
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;top:-999px;width:100px;height:100px;overflow:scroll';
  document.body.appendChild(probe);
  const bar = probe.offsetWidth - probe.clientWidth;
  probe.remove();
  const w = (hero?.offsetWidth || window.innerWidth) - bar;
  const h = Math.max(hero?.offsetHeight || 0, window.innerHeight);
  return { width: w, height: h };
}

export default function IntroGate() {
  // pending: first render (matches the server HTML); active / leaving / off after mount
  const [status, setStatus] = useState('pending');
  const [phase, setPhase] = useState('opening');
  const [ready, setReady] = useState(false);
  const [typed, setTyped] = useState(false);
  const [bloomed, setBloomed] = useState(false);
  const [showEnter, setShowEnter] = useState(false);
  const [sceneOn, setSceneOn] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [focus, setFocus] = useState(null);
  const [opts, setOpts] = useState(null);
  const [clock, setClock] = useState('');
  const [touch, setTouch] = useState(false);
  const [stageEl, setStageEl] = useState(null);
  const [sound, setSound] = useState(false);
  const audioRef = useRef(null);
  const rootRef = useRef(null);
  const cardRef = useRef(null);
  const openerRef = useRef(null);
  const leavingRef = useRef(false);
  const bridge = useMemo(() => ({ buttons: [], hover: -1, attention: -1, dragMoved: false }), []);

  const count = portfolioItems.length;
  const clients = useMemo(() => portfolioItems.map((p) => p.category === 'client'), []);

  // ---- decide whether the intro runs
  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains('intro-pending') || window.__introSkipped) {
      setStatus('off');
      return;
    }
    const p = params();
    if (!canUse3D() || navigator.connection?.saveData) {
      revealSite(false);
      setStatus('off');
      return;
    }
    window.__introGate = true;
    const hours = p.sky ?? manilaHours();
    setOpts({
      hours,
      parol: p.parol ?? isParolSeason(),
      pose: p.pose,
      tier: null,
    });
    setClock(formatManila(hours));
    setTouch(window.matchMedia('(pointer: coarse)').matches);
    setSound(readSoundPref());
    document.getElementById('pagepiling')?.setAttribute('inert', '');
    setStatus('active');
    setSceneOn(true);
  }, []);

  // ---- horizon position for the typed line and the bloom
  useEffect(() => {
    if (status !== 'active') return;
    const set = () =>
      rootRef.current?.style.setProperty(
        '--horizon',
        `${(horizonFraction(window.innerWidth / window.innerHeight) * 100).toFixed(2)}%`
      );
    set();
    window.addEventListener('resize', set);
    return () => window.removeEventListener('resize', set);
  }, [status]);

  // ---- opening timeline
  useEffect(() => {
    if (status !== 'active') return;
    const a = setTimeout(() => setTyped(true), TYPE_DONE);
    const b = setTimeout(() => setShowEnter(true), ENTER_AFTER);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [status]);

  useEffect(() => {
    if (typed && ready) setBloomed(true);
  }, [typed, ready]);

  useEffect(() => {
    if (!bloomed) return;
    const t = setTimeout(() => setPhase((p) => (p === 'opening' ? 'explore' : p)), BLOOM_MS * 0.6);
    return () => clearTimeout(t);
  }, [bloomed]);

  // Manila clock caption keeps ticking (the sky itself is set once)
  useEffect(() => {
    if (status !== 'active' || params().sky != null) return;
    const t = setInterval(() => setClock(formatManila(manilaHours())), 20000);
    return () => clearInterval(t);
  }, [status]);

  // ---- ambient sound: off by default; the AudioContext is only made from a gesture
  const stopSound = useCallback((fade) => {
    audioRef.current?.stop(fade);
    audioRef.current = null;
  }, []);

  const toggleSound = useCallback(() => {
    const next = !sound;
    setSound(next);
    writeSoundPref(next);
    if (next && !audioRef.current) audioRef.current = startLakeAmbience();
    if (!next) stopSound(0.4);
  }, [sound, stopSound]);

  // a remembered "on" can't autoplay: start on the first click or key in the intro
  // (but not on Skip, Enter or Esc, which leave it)
  useEffect(() => {
    if (status !== 'active' || !sound || audioRef.current) return;
    const root = rootRef.current;
    const begin = (e) => {
      if (e.key === 'Escape' || e.target.closest?.('[data-intro-skip], .intro-enter, .intro-sound')) return;
      if (!audioRef.current && !leavingRef.current) audioRef.current = startLakeAmbience();
    };
    root?.addEventListener('pointerdown', begin);
    root?.addEventListener('keydown', begin);
    return () => {
      root?.removeEventListener('pointerdown', begin);
      root?.removeEventListener('keydown', begin);
    };
  }, [status, sound]);

  useEffect(() => () => stopSound(0.2), [stopSound]);

  // ---- leaving
  const finish = useCallback(
    (fast) => {
      if (leavingRef.current) return;
      leavingRef.current = true;
      stopSound(fast ? 0.4 : 0.6);
      setFocus(null);
      setSceneOn(false); // releases WebGL before the lanyard mounts its own canvas
      document.getElementById('pagepiling')?.removeAttribute('inert');
      window.scrollTo(0, 0);
      window.__introGate = false;
      revealSite(true);
      setStatus('leaving');
      setTimeout(() => setStatus('off'), fast ? 450 : LEAVE_FADE);
      if (document.activeElement && rootRef.current?.contains(document.activeElement)) {
        document.activeElement.blur();
      }
    },
    [stopSound]
  );

  const skip = useCallback(() => finish(true), [finish]);

  const enter = useCallback(() => {
    if (leavingRef.current || phase === 'exit') return;
    if (!ready || opts?.pose) {
      finish(true);
      return;
    }
    setFocus(null);
    bridge.photoFrame = heroFrame();
    stopSound(2.4); // fade out over the glide
    setPhase('exit');
  }, [phase, ready, opts, finish, bridge, stopSound]);

  // camera has landed on the photo framing: show the real photo, then the page
  const onExitDone = useCallback(() => {
    setPhoto(bridge.photoFrame || heroFrame());
    setTimeout(() => finish(false), PHOTO_FADE);
  }, [finish, bridge]);

  // ---- cards
  const openCard = useCallback(
    (i, opener) => {
      if (phase === 'exit') return;
      openerRef.current = opener || openerRef.current;
      setFocus(i);
    },
    [phase]
  );
  const closeCard = useCallback(() => {
    setFocus(null);
    const el = openerRef.current;
    if (el) requestAnimationFrame(() => el.focus({ preventScroll: true }));
  }, []);
  const step = useCallback((d) => setFocus((f) => (f == null ? f : (f + d + count) % count)), [count]);

  useEffect(() => {
    if (focus == null) return;
    bridge.attention = -1;
    cardRef.current?.querySelector('h2')?.focus({ preventScroll: true });
  }, [focus, bridge]);

  // keep keyboard focus on a lantern's button pointed at that lantern
  useEffect(() => {
    if (focus != null && openerRef.current?.dataset.index != null) {
      // after Prev/Next, return focus to the matching lantern on close
      openerRef.current = bridge.buttons[focus] || openerRef.current;
    }
  }, [focus, bridge]);

  // ---- keyboard: Esc closes the card or skips; arrows page through cards
  useEffect(() => {
    if (status !== 'active') return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (focus != null) closeCard();
        else skip();
      } else if (focus != null && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        step(e.key === 'ArrowRight' ? 1 : -1);
      } else if (focus != null && e.key === 'Tab' && cardRef.current) {
        // keep Tab inside the open card
        const f = [...cardRef.current.querySelectorAll('a[href], button, [tabindex="-1"]')];
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [status, focus, closeCard, skip, step]);

  // swipe the bottom sheet down to close it
  const swipe = useRef(null);
  const sheetHandlers = {
    onTouchStart: (e) => {
      swipe.current = { y: e.touches[0].clientY, dy: 0 };
    },
    onTouchMove: (e) => {
      if (!swipe.current || !cardRef.current) return;
      const dy = Math.max(0, e.touches[0].clientY - swipe.current.y);
      swipe.current.dy = dy;
      cardRef.current.style.transform = `translateY(${dy}px)`;
    },
    onTouchEnd: () => {
      if (!swipe.current || !cardRef.current) return;
      cardRef.current.style.transform = '';
      if (swipe.current.dy > 80) closeCard();
      swipe.current = null;
    },
  };

  if (status === 'off') return null;

  const item = focus != null ? portfolioItems[focus] : null;
  const rootClass = [
    'intro',
    status === 'active' || status === 'leaving' ? 'is-active' : '',
    status === 'leaving' ? 'is-leaving' : '',
    typed ? 'is-typed' : '',
    bloomed ? 'is-bloomed' : '',
    phase === 'explore' ? 'is-explore' : '',
    phase === 'exit' ? 'is-exit' : '',
    showEnter ? 'show-enter' : '',
    focus != null ? 'has-card' : '',
    touch ? 'is-touch' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClass} ref={rootRef} role="region" aria-label="Intro: projects as lanterns on a lake">
      <div className="intro-cover" aria-hidden="true" />
      <div className="intro-controls">
        {status === 'active' && (
          <button
            type="button"
            className="intro-sound"
            aria-pressed={sound}
            aria-label={sound ? 'Sound on' : 'Sound off'}
            title={sound ? 'Sound on' : 'Sound off'}
            onClick={toggleSound}
          >
            {SPEAKER(sound)}
          </button>
        )}
        <button type="button" className="intro-skip" data-intro-skip onClick={skip}>
          Skip intro
        </button>
      </div>

      {status !== 'pending' && opts && (
        <>
          <div className="intro-stage" ref={setStageEl}>
            {sceneOn && stageEl && (
              <SceneBoundary onFail={skip}>
                <IntroScene
                  bridge={bridge}
                  phase={phase}
                  focus={focus}
                  hours={opts.hours}
                  parol={opts.parol}
                  count={count}
                  clients={clients}
                  stageEl={stageEl}
                  debugPose={opts.pose}
                  onReady={() => setReady(true)}
                  onExitDone={onExitDone}
                  onContextLost={skip}
                />
              </SceneBoundary>
            )}

            <ul className="intro-lanterns" aria-label="Projects">
              {portfolioItems.map((p, i) => (
                <li key={p.title}>
                  <button
                    type="button"
                    className={`intro-lantern${focus === i ? ' is-open' : ''}`}
                    data-index={i}
                    data-off="1"
                    ref={(el) => (bridge.buttons[i] = el)}
                    aria-label={`${p.title}: open project card`}
                    onPointerEnter={() => (bridge.hover = i)}
                    onPointerLeave={() => bridge.hover === i && (bridge.hover = -1)}
                    onFocus={() => (bridge.attention = i)}
                    onBlur={() => bridge.attention === i && (bridge.attention = -1)}
                    onClick={(e) => {
                      if (bridge.dragMoved) return;
                      openCard(i, e.currentTarget);
                    }}
                  >
                    <span className="intro-lantern-label" aria-hidden="true">
                      {p.title}
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  className="intro-lantern is-enter"
                  data-off="1"
                  ref={(el) => (bridge.buttons[count] = el)}
                  aria-label="Enter portfolio"
                  onPointerEnter={() => (bridge.hover = count)}
                  onPointerLeave={() => bridge.hover === count && (bridge.hover = -1)}
                  onFocus={() => (bridge.attention = count)}
                  onBlur={() => bridge.attention === count && (bridge.attention = -1)}
                  onClick={() => !bridge.dragMoved && enter()}
                >
                  <span className="intro-lantern-label" aria-hidden="true">
                    Enter portfolio
                  </span>
                </button>
              </li>
            </ul>
          </div>

          {/* opening: black veil, the Vince cursor types the horizon, the sky blooms from it */}
          <div className="intro-veil" aria-hidden="true" />
          <div className="intro-horizon" aria-hidden="true">
            <span className="intro-horizon-line" />
            <div className="intro-cursor">
              {ARROW}
              <span className="intro-cursor-tag">Vince</span>
            </div>
          </div>
          <div className="intro-greeting">
            <p className="intro-hello">
              <span>Hi, I&apos;m Vince.</span>
            </p>
            <p className="intro-sub">Full-stack developer, Cebu</p>
          </div>

          <div className="intro-top">
            <p className="intro-brand">
              V<span>ince</span> Maquilang
            </p>
            <p className="intro-clock">{clock} in Cebu</p>
          </div>

          <p className="intro-hint" aria-hidden="true">
            {touch ? 'Drag to look along the lake · tap a lantern' : 'Each lantern is a project · click one to open it'}
          </p>

          <button type="button" className="intro-enter" onClick={enter} tabIndex={showEnter ? 0 : -1}>
            Enter portfolio <span aria-hidden="true">→</span>
          </button>

          {item && (
            <div
              className="intro-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby="intro-card-title"
              ref={cardRef}
              {...sheetHandlers}
            >
              <span className="intro-card-grip" aria-hidden="true" />
              <button type="button" className="intro-card-close" onClick={closeCard} aria-label="Close project card">
                ×
              </button>
              <p className="intro-card-kind">{item.category === 'client' ? 'Client work' : 'Web project'}</p>
              <h2 id="intro-card-title" tabIndex={-1}>
                {item.title}
              </h2>
              {item.role && <p className="intro-card-role">{item.role}</p>}
              <p className="intro-card-summary">{item.summary}</p>
              <ul className="intro-card-tags" aria-label="Built with">
                {item.tags.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <a className="intro-card-visit" href={item.href} target="_blank" rel="noopener noreferrer">
                Visit site <span aria-hidden="true">↗</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <div className="intro-card-nav">
                <button type="button" onClick={() => step(-1)} aria-label="Previous project">
                  ← Prev
                </button>
                <span aria-live="polite">
                  {focus + 1} / {count}
                </span>
                <button type="button" onClick={() => step(1)} aria-label="Next project">
                  Next →
                </button>
              </div>
            </div>
          )}

          {photo && (
            <div
              className="intro-photo"
              aria-hidden="true"
              style={{ width: `${photo.width}px`, height: `${photo.height}px` }}
            />
          )}
        </>
      )}

    </div>
  );
}
