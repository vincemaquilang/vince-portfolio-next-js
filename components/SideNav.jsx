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

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id);
        });
      },
      { threshold: 0.5 }
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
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
