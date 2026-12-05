'use client';

import dynamic from 'next/dynamic';
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import canUse3D from '../canUse3D';
import { SCENES, STORY_PROJECTS } from './storyData';
import { drawScreen, loadScreenAssets, projectAt } from './screen';

// "From blank file to production": a scroll story at the top of the page. The section is
// several screens tall; a stage inside it stays pinned while the scroll drives a 3D laptop
// (StoryScene) and the text beside it. With reduced motion or no WebGL it becomes a
// plain column of still chapters instead.

const StoryScene = dynamic(() => import('./StoryScene'), { ssr: false });

const N = SCENES.length;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const pad = (n) => String(n).padStart(2, '0');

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

function skipToPortfolio() {
  document.getElementById('home')?.scrollIntoView({ behavior: 'smooth' });
}

function ProjectText({ project }) {
  if (!project) return null;
  return (
    <>
      <span className="story-project-title">{project.title}</span>
      {project.role && <span className="story-project-role">{project.role}</span>}
      <span className="story-project-tags">{project.tags.join(' · ')}</span>
    </>
  );
}

// ------------------------------------------------------------------ still version

// What each chapter's screen shows in the still version
const STILL_T = { blank: 0.6, code: 0.31, app: 1, terminal: 1, ai: 1, browser: 0.1, hello: 1 };

function StillScreen({ kind, assets }) {
  const ref = useRef(null);
  useEffect(() => {
    let cancelled = false;
    const draw = () => {
      const c = ref.current;
      if (!c || cancelled) return;
      drawScreen(c.getContext('2d'), kind, STILL_T[kind] ?? 1, 0.2, assets.images);
    };
    draw();
    assets.ready.then(draw);
    return () => {
      cancelled = true;
    };
  }, [kind, assets]);
  return <canvas ref={ref} width={1280} height={800} aria-hidden="true" />;
}

function StillStory({ assets }) {
  return (
    <section id="story" className="story story-still" aria-label="Intro: from blank file to production">
      {SCENES.map((s, i) => (
        <div key={s.id} className="story-still-chapter">
          <div className="story-still-text">
            <span className="story-still-num">
              {pad(i + 1)} / {pad(N)} &middot; {s.label}
            </span>
            <h2 className="story-title">
              <span>{s.title[0]}</span> <span>{s.title[1]}</span>
            </h2>
            {s.body && <p className="story-body">{s.body}</p>}
            {s.id === 'work' && (
              <ul className="story-still-projects">
                {STORY_PROJECTS.map((p) => (
                  <li key={p.title}>
                    <ProjectText project={p} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="story-laptop">
            <div className="story-laptop-screen">
              <StillScreen kind={s.screen} assets={assets} />
            </div>
            <div className="story-laptop-base" />
          </div>
        </div>
      ))}
      <button type="button" className="story-skip story-skip-still" onClick={skipToPortfolio}>
        Skip to portfolio <span aria-hidden="true">&darr;</span>
      </button>
    </section>
  );
}

// ------------------------------------------------------------------ scroll story

export default function DevStory() {
  const [mode, setMode] = useState('pending'); // pending (SSR) | 3d | still
  const [active, setActive] = useState(true);
  const [lite, setLite] = useState(false);
  const [project, setProject] = useState(0);
  const sectionRef = useRef(null);
  const sceneRefs = useRef([]);
  const chapterRef = useRef(null);
  const barRef = useRef(null);
  const stageRef = useRef(null);
  const hintRef = useRef(null);
  // shared with the 3D scene: p is the smoothed scroll progress 0..1
  const state = useMemo(() => ({ target: 0, p: 0, pointer: null, touch: false }), []);
  const assets = useMemo(() => {
    if (typeof window === 'undefined') return { images: new Map(), ready: Promise.resolve(), version: 0 };
    const a = loadScreenAssets();
    a.version = 0;
    a.ready.then(() => {
      a.version += 1;
    });
    return a;
  }, []);

  useEffect(() => {
    // ?story=still previews the still version (what reduced-motion and no-WebGL visitors get)
    const forceStill = new URLSearchParams(window.location.search).get('story') === 'still';
    if (forceStill || !canUse3D()) {
      setMode('still');
      return;
    }
    const small = window.matchMedia('(max-width: 768px)').matches;
    setLite(small || (navigator.hardwareConcurrency || 8) <= 4);
    state.touch = window.matchMedia('(hover: none)').matches;
    setMode('3d');
  }, [state]);

  // pause everything while the story is off screen
  useEffect(() => {
    if (mode !== '3d') return undefined;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: '100px 0px' });
    io.observe(sectionRef.current);
    return () => io.disconnect();
  }, [mode]);

  // scroll -> progress -> text, HUD and header contrast
  useEffect(() => {
    if (mode === 'still' || !active) {
      document.documentElement.classList.remove('story-on');
      return undefined;
    }
    let raf = 0;
    let last = performance.now();
    let scene = -1;
    let proj = -1;
    const root = document.documentElement;

    const onPointer = (e) => {
      state.pointer = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: -((e.clientY / window.innerHeight) * 2 - 1),
      };
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    const tick = (now) => {
      // the first frame's timestamp can be a little before `last`: never step backwards
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const sec = sectionRef.current;
      if (sec) {
        const r = sec.getBoundingClientRect();
        const total = Math.max(1, r.height - window.innerHeight);
        state.target = clamp01(-r.top / total);
        state.p = clamp01(state.p + (state.target - state.p) * (1 - Math.exp(-dt * 7)));
        if (Math.abs(state.target - state.p) < 0.00005) state.p = state.target;
        const p = state.p;
        const sp = p * N;
        // the whole stage fades away at the end, revealing the real hero underneath it
        const gone = smooth(N - 1 + 0.7, N - 0.05, sp);
        if (stageRef.current) {
          stageRef.current.style.opacity = (1 - gone).toFixed(3);
          stageRef.current.style.visibility = gone > 0.995 ? 'hidden' : 'visible';
        }
        root.classList.toggle('story-on', r.top <= 1 && r.bottom > 64 && gone < 0.5);

        const idx = Math.min(N - 1, Math.max(0, Math.floor(sp)));
        sceneRefs.current.forEach((el, i) => {
          if (!el) return;
          const local = sp - i;
          let vis = 0;
          if (local > -0.2 && local < 1.2) {
            const fadeIn = i === 0 ? 1 : smooth(0.04, 0.2, local);
            const fadeOut = i === N - 1 ? 1 : 1 - smooth(0.8, 0.96, local);
            vis = fadeIn * fadeOut;
          }
          el.style.opacity = vis.toFixed(3);
          el.style.transform = `translate3d(0, ${((1 - vis) * 28).toFixed(1)}px, 0)`;
          el.style.visibility = vis > 0.002 ? 'visible' : 'hidden';
        });
        if (idx !== scene) {
          scene = idx;
          if (chapterRef.current) {
            chapterRef.current.textContent = `${pad(idx + 1)} / ${pad(N)} · ${SCENES[idx].label}`;
          }
        }
        const workIdx = SCENES.findIndex((s) => s.id === 'work');
        const wp = projectAt(clamp01(sp - workIdx)).idx;
        if (wp !== proj) {
          proj = wp;
          setProject(wp);
        }
        if (barRef.current) barRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
        if (hintRef.current) hintRef.current.style.opacity = (1 - smooth(0.01, 0.06, p)).toFixed(3);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointer);
      root.classList.remove('story-on');
    };
  }, [mode, active, state]);

  if (mode === 'still') return <StillStory assets={assets} />;

  return (
    <section
      id="story"
      ref={sectionRef}
      className="story"
      style={{ '--story-scenes': N }}
      aria-label="Intro: from blank file to production"
    >
      <div className="story-stage" ref={stageRef}>
        <div className="story-canvas" aria-hidden="true">
          {mode === '3d' && (
            <SceneBoundary onFail={() => setMode('still')}>
              <StoryScene state={state} assets={assets} lite={lite} active={active} />
            </SceneBoundary>
          )}
        </div>

        {SCENES.map((s, i) => (
          <div
            key={s.id}
            ref={(el) => (sceneRefs.current[i] = el)}
            className={`story-scene story-scene-${s.id}`}
            style={i === 0 ? undefined : { opacity: 0, visibility: 'hidden' }}
          >
            <h2 className="story-title">
              <span>{s.title[0]}</span>
              <span>{s.title[1]}</span>
            </h2>
            <div className="story-side">
              {s.id === 'work' ? (
                <p className="story-body story-project" aria-live="polite">
                  <ProjectText project={STORY_PROJECTS[project]} />
                </p>
              ) : (
                s.body && <p className="story-body">{s.body}</p>
              )}
            </div>
          </div>
        ))}

        <div className="story-hud">
          <span className="story-chapter" ref={chapterRef}>
            01 / {pad(N)} &middot; {SCENES[0].label}
          </span>
          <span className="story-bar" aria-hidden="true">
            <i ref={barRef} />
          </span>
          <button type="button" className="story-skip" onClick={skipToPortfolio}>
            Skip to portfolio <span aria-hidden="true">&darr;</span>
          </button>
        </div>
        <div className="story-hint" ref={hintRef} aria-hidden="true">
          Scroll
          <span />
        </div>
      </div>
    </section>
  );
}
