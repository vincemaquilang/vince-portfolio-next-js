'use client';

import { useState } from 'react';

// Dark / light toggle, same behavior as the original colorScheme().
export default function ColorScheme() {
  const [dark, setDark] = useState(false);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.body.classList.toggle('uone-dark', next);
    document.querySelectorAll('.section').forEach((s) => {
      s.classList.toggle('bg-dark', next);
    });
  };

  return (
    <>
      <a
        className={`color-scheme text-white bg-base-color ${
          dark ? 'd-none' : 'd-inline-block'
        }`}
        href="#!"
        onClick={(e) => {
          e.preventDefault();
          toggle();
        }}
        aria-label="Switch to dark mode"
      >
        <i className="lni-night"></i>
      </a>
      <a
        className={`color-scheme color-scheme-light text-white bg-base-color ${
          dark ? 'd-inline-block' : 'd-none'
        }`}
        href="#!"
        onClick={(e) => {
          e.preventDefault();
          toggle();
        }}
        aria-label="Switch to light mode"
      >
        <i className="lni-sun"></i>
      </a>
    </>
  );
}
