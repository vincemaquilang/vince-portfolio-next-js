'use client';

import { useEffect, useState } from 'react';
import canUse3D from './canUse3D';

// When a 3D illustration may load and move. `near`: 3D can run here and the element is about
// to scroll into view. `visible`: it is on screen now. `dark`: the site is in dark mode.
export default function useSceneGate(ref) {
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    if (!canUse3D()) return;
    const close = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        close.disconnect();
        setNear(true);
      },
      { rootMargin: '600px 0px' }
    );
    const seen = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    close.observe(ref.current);
    seen.observe(ref.current);

    const readTheme = () => setDark(document.body.classList.contains('uone-dark'));
    readTheme();
    const theme = new MutationObserver(readTheme);
    theme.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => {
      close.disconnect();
      seen.disconnect();
      theme.disconnect();
    };
  }, [ref]);

  return { near, visible, dark };
}
