'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import SkillsAvatar from './SkillsAvatar';

// Interactive star map of skills (layout from components/skillsLayout.js, computed on
// the server in Skills.jsx). Desktop: avatar in the middle, category hubs around it,
// skills as stars. Below 992px the same markup becomes vertical "subway lines".
// Hover/focus previews, click/tap pins, Escape or a tap outside clears.

const pct = (v, total) => `${Math.round((v / total) * 10000) / 100}%`;

// gentle curve between two points (quadratic, bent to one side)
function curve(a, b, bend = 0.16) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return `M${a.x} ${a.y} Q${mx - dy * bend} ${my + dx * bend} ${b.x} ${b.y}`;
}

export default function SkillsConstellation({ clusters, groups, paths, stage }) {
  const { W, H, core } = stage;
  const rootRef = useRef(null);
  const [pinned, setPinned] = useState(null); // { kind: 'hub' | 'skill' | 'path', id }
  const [hover, setHover] = useState(null);
  const active = hover || pinned;

  // lookups: skill label -> { id, x, y, cluster }
  const index = useMemo(() => {
    const byLabel = new Map();
    const byId = new Map();
    clusters.forEach((c) =>
      c.items.forEach((it) => {
        const entry = { ...it, cluster: c.id, clusterTitle: c.title };
        byLabel.set(it.label, entry);
        byId.set(it.id, entry);
      })
    );
    return { byLabel, byId };
  }, [clusters]);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    paths.forEach((p) =>
      p.items.forEach((label) => {
        if (!index.byLabel.has(label)) console.warn(`skillPaths: "${label}" is not in skills`);
      })
    );
  }, [paths, index]);

  // what the current selection lights up
  const lit = useMemo(() => {
    const skills = new Set();
    const hubs = new Set();
    const pathSet = new Set();
    if (!active) return { skills, hubs, paths: pathSet };
    if (active.kind === 'hub') {
      hubs.add(active.id);
      clusters.find((c) => c.id === active.id)?.items.forEach((it) => skills.add(it.id));
    } else if (active.kind === 'skill') {
      const s = index.byId.get(active.id);
      if (s) {
        skills.add(s.id);
        hubs.add(s.cluster);
        paths.forEach((p, i) => {
          if (p.items.includes(s.label)) {
            pathSet.add(i);
            p.items.forEach((l) => index.byLabel.get(l) && skills.add(index.byLabel.get(l).id));
          }
        });
      }
    } else if (active.kind === 'path') {
      pathSet.add(active.id);
      paths[active.id]?.items.forEach((l) => {
        const s = index.byLabel.get(l);
        if (s) {
          skills.add(s.id);
          hubs.add(s.cluster);
        }
      });
    }
    return { skills, hubs, paths: pathSet };
  }, [active, clusters, paths, index]);

  // entrance + pause the ambient drift while off screen
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !('IntersectionObserver' in window)) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const vis = new IntersectionObserver(([e]) => root.classList.toggle('is-visible', e.isIntersecting));
    vis.observe(root);

    let io;
    const rect = root.getBoundingClientRect();
    const onScreen = rect.top < window.innerHeight && rect.bottom > 0;
    if (!reduce && !onScreen) {
      root.classList.add('is-waiting');
      io = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          io.disconnect();
          root.classList.add('is-in');
          root.classList.remove('is-waiting');
        },
        { rootMargin: '0px 0px -15% 0px' }
      );
      io.observe(root);
    }
    return () => {
      vis.disconnect();
      io?.disconnect();
      root.classList.remove('is-waiting');
    };
  }, []);

  // Escape clears; a tap or click outside the constellation clears the pin
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setPinned(null);
        setHover(null);
      }
    };
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setPinned(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, []);

  const same = (a, b) => a && b && a.kind === b.kind && a.id === b.id;
  const bind = (target) => ({
    onPointerEnter: (e) => e.pointerType === 'mouse' && setHover(target),
    onPointerLeave: (e) => e.pointerType === 'mouse' && setHover(null),
    onFocus: (e) => e.target.matches(':focus-visible') && setHover(target),
    onBlur: () => setHover(null),
    onClick: () => setPinned((p) => (same(p, target) ? null : target)),
    'aria-pressed': same(pinned, target),
  });

  // detail panel text
  const total = clusters.reduce((n, c) => n + c.items.length, 0);
  let panel = {
    kicker: `${total} skills · ${clusters.length} areas`,
    title: 'Explore my stack',
    text: 'Hover or tap a skill or an area to see where I use it, or pick a workflow to see which tools I use together.',
  };
  if (active?.kind === 'hub') {
    const c = clusters.find((x) => x.id === active.id);
    const g = groups[c.index];
    panel = { kicker: `Area · ${c.items.length} skills`, title: c.title, text: g.note };
  } else if (active?.kind === 'skill') {
    const s = index.byId.get(active.id);
    const used = paths.filter((p) => p.items.includes(s.label));
    const others = (p) => p.items.filter((l) => l !== s.label);
    const list = (items) =>
      items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0];
    panel = {
      kicker: s.clusterTitle,
      title: s.label,
      text: used.length
        ? used.map((p) => `${p.title} (${p.context}): used with ${list(others(p))}.`).join(' ')
        : `Part of my ${s.clusterTitle} toolkit.`,
    };
  } else if (active?.kind === 'path') {
    const p = paths[active.id];
    panel = { kicker: `Workflow · ${p.context}`, title: p.title, text: p.items.join('  →  ') };
  }

  const cls = ['sk-constellation', active && 'has-focus', pinned && 'has-pin'].filter(Boolean).join(' ');

  return (
    <div ref={rootRef} className={cls}>
      <div className="sk-stage" style={{ '--sk-ratio': `${W} / ${H}`, '--sk-cx': pct(core.x, W), '--sk-cy': pct(core.y, H) }}>
        {/* workflow paths: drawn across clusters, only visible when lit */}
        <svg className="sk-paths-svg" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          {paths.map((p, i) => {
            const pts = p.items.map((l) => index.byLabel.get(l)).filter(Boolean);
            return (
              <g key={p.title} className={lit.paths.has(i) ? 'is-lit' : undefined}>
                {pts.slice(1).map((b, k) => (
                  <path key={b.id} d={curve(pts[k], b)} style={{ '--k': k }} />
                ))}
              </g>
            );
          })}
        </svg>

        <div className="sk-core">
          <span className="sk-core-glow" aria-hidden="true" />
          <SkillsAvatar />
        </div>

        <ul className="sk-clusters">
          {clusters.map((c) => {
            const g = groups[c.index];
            const hubLit = lit.hubs.has(c.id);
            return (
              <li
                key={c.id}
                className={`sk-cluster${hubLit ? ' is-lit' : ''}`}
                style={{ '--i': c.index }}
              >
                <div className="sk-drift">
                  <svg className="sk-lines" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
                    <line
                      className={`sk-spoke${hubLit ? ' is-lit' : ''}`}
                      x1={core.x}
                      y1={core.y}
                      x2={c.hub.x}
                      y2={c.hub.y}
                    />
                    {c.items.map((it, j) => (
                      <line
                        key={it.id}
                        className={lit.skills.has(it.id) ? 'is-lit' : undefined}
                        x1={c.hub.x}
                        y1={c.hub.y}
                        x2={it.x}
                        y2={it.y}
                        style={{ '--j': j }}
                      />
                    ))}
                  </svg>

                  <button
                    type="button"
                    id={`sk-hub-${c.id}`}
                    className={`sk-hub${hubLit ? ' is-lit' : ''}`}
                    style={{ '--x': pct(c.hub.x, W), '--y': pct(c.hub.y, H) }}
                    aria-label={`${c.title}, ${c.items.length} skills`}
                    {...bind({ kind: 'hub', id: c.id })}
                  >
                    <span className="sk-hub-icon" aria-hidden="true">
                      <i className={g.icon}></i>
                    </span>
                    <span className="sk-hub-title">{c.title}</span>
                    <span className="sk-hub-count" aria-hidden="true">
                      {c.items.length}
                    </span>
                  </button>

                  <ul className="sk-skills" aria-labelledby={`sk-hub-${c.id}`}>
                    {c.items.map((it, j) => (
                      <li
                        key={it.id}
                        className="sk-star"
                        style={{ '--x': pct(it.x, W), '--y': pct(it.y, H), '--j': j }}
                      >
                        <button
                          type="button"
                          className={`sk-skill${lit.skills.has(it.id) ? ' is-lit' : ''}`}
                          {...bind({ kind: 'skill', id: it.id })}
                        >
                          {it.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="sk-panel">
        <div className="sk-panel-info" aria-live="polite">
          <p className="sk-panel-kicker">{panel.kicker}</p>
          <p className="sk-panel-title">{panel.title}</p>
          <p className="sk-panel-text">{panel.text}</p>
        </div>
        <div className="sk-workflows">
          <p className="sk-workflows-label">Workflows</p>
          <ul>
            {paths.map((p, i) => (
              <li key={p.title}>
                <button
                  type="button"
                  className={`sk-workflow${lit.paths.has(i) ? ' is-lit' : ''}`}
                  {...bind({ kind: 'path', id: i })}
                >
                  {p.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
