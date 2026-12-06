'use client';

import { useEffect, useRef } from 'react';

// Staggered entrance for the services bento grid. The cards are visible in the
// server HTML; only once this runs (and motion is allowed) are they hidden until
// the grid scrolls into view, then they fade/slide in one after another.
export default function ServicesReveal({ className, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const grid = ref.current;
    if (!grid || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = grid.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) return; // already on screen

    grid.classList.add('is-waiting');
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        grid.classList.add('is-in');
        grid.classList.remove('is-waiting');
      },
      { rootMargin: '0px 0px -12% 0px' }
    );
    io.observe(grid);
    return () => {
      io.disconnect();
      grid.classList.remove('is-waiting');
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
