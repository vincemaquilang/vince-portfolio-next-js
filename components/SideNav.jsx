'use client';

import { useEffect, useState } from 'react';
import { menuItems } from '../lib/data';

// Right-side dot navigation, replaces the pagepiling.js nav.
export default function SideNav() {
  const [active, setActive] = useState('home');

  useEffect(() => {
    const sections = menuItems
      .map((m) => document.getElementById(m.anchor))
      .filter(Boolean);
    if (!sections.length) return;

    // The active section is the one crossing the middle of the screen. (An
    // IntersectionObserver with a 50% threshold never fires for sections taller
    // than two screens, like Portfolio, so the highlight used to get stuck.)
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.5;
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let current = sections[0];
      if (atBottom) current = sections[sections.length - 1];
      else
        for (const s of sections) {
          if (s.getBoundingClientRect().top <= line) current = s;
          else break;
        }
      setActive(current.id);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div id="pp-nav" className="right">
      <ul>
        {menuItems.map((item) => (
          <li key={item.anchor}>
            <a
              href={`#${item.anchor}`}
              className={active === item.anchor ? 'active' : ''}
              aria-label={item.label}
            >
              <span></span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
