'use client';

import { useEffect, useState } from 'react';

export default function Preloader() {
  const [hidden, setHidden] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setHidden(true), 600);
    const t2 = setTimeout(() => setGone(true), 1300);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (gone) return null;

  return (
    <div id="overlayer" className={hidden ? 'fade-out' : ''}>
      <span
        className="spinner-grow spinner-grow-lg loader"
        role="status"
        aria-hidden="true"
      ></span>
    </div>
  );
}
