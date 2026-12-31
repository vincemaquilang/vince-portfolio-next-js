'use client';

import { useEffect, useRef, useState } from 'react';
import useSceneGate from './useSceneGate';

// 3D illustration for the smaller Services cards. It rests as a still and moves while the card
// is hovered or focused; a tap plays it for a few seconds. `children` is the flat picture,
// which stays until the 3D is drawn, and for good when the browser can't run 3D.

const TAP_SECONDS = 6;

export default function ServiceCard3D({ name, label, children }) {
  const ref = useRef(null);
  const canvas = useRef(null);
  const model = useRef(null);
  const { near, visible, dark } = useSceneGate(ref);
  const [state, setState] = useState('picture'); // picture -> live, or failed
  const [wanted, setWanted] = useState(false);
  const live = state === 'live';

  useEffect(() => {
    if (!near) return;
    let gone = false;
    import('./serviceCards3D')
      .then(({ default: mountCard }) => (gone ? null : mountCard(name, canvas.current)))
      .then((card) => {
        if (gone || !card) return;
        model.current = card;
        card.resize();
        setState('live');
      })
      .catch(() => {
        if (!gone) setState('failed');
      });
    return () => {
      gone = true;
      model.current?.stop();
      model.current = null;
    };
  }, [near, name]);

  useEffect(() => {
    if (!live) return;
    const resize = new ResizeObserver(() => model.current?.resize());
    resize.observe(canvas.current);
    return () => resize.disconnect();
  }, [live]);

  useEffect(() => {
    if (live) model.current?.setDark(dark);
  }, [live, dark]);

  useEffect(() => {
    if (live) model.current?.move(wanted && visible);
  }, [live, wanted, visible]);

  useEffect(() => {
    if (!live) return;
    const card = ref.current.closest('.service-card');
    let timer;
    const enter = (e) => e.pointerType === 'mouse' && setWanted(true);
    const leave = (e) => e.pointerType === 'mouse' && setWanted(card.matches(':focus-visible'));
    const tap = (e) => {
      if (e.pointerType === 'mouse') return; // a scroll ends in pointercancel, so this is a real tap
      clearTimeout(timer);
      setWanted(true);
      timer = setTimeout(() => setWanted(false), TAP_SECONDS * 1000);
    };
    const focus = () => card.matches(':focus-visible') && setWanted(true);
    const blur = () => setWanted(card.matches(':hover'));
    const events = { pointerenter: enter, pointerleave: leave, pointerup: tap, focus, blur };
    for (const [type, fn] of Object.entries(events)) card.addEventListener(type, fn);
    if (card.matches(':hover') && window.matchMedia('(hover: hover)').matches) setWanted(true);
    return () => {
      clearTimeout(timer);
      for (const [type, fn] of Object.entries(events)) card.removeEventListener(type, fn);
    };
  }, [live]);

  return (
    <div className={`service-art${live ? ' is-live' : ''}`} ref={ref}>
      {children}
      {near && state !== 'failed' && (
        <canvas ref={canvas} className="service-canvas" role="img" aria-label={label} aria-hidden={!live} />
      )}
    </div>
  );
}
