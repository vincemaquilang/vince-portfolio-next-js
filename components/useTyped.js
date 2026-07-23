'use client';

import { useEffect, useState } from 'react';

// Lightweight replacement for Typed.js (type / pause / delete loop).
export function useTyped(strings, { typeSpeed = 100, backSpeed = 50, backDelay = 3000 } = {}) {
  const [text, setText] = useState('');

  useEffect(() => {
    let strIndex = 0;
    let charIndex = 0;
    let deleting = false;
    let timer;

    const tick = () => {
      const current = strings[strIndex];

      if (!deleting) {
        charIndex++;
        setText(current.slice(0, charIndex));
        if (charIndex === current.length) {
          deleting = true;
          timer = setTimeout(tick, backDelay);
          return;
        }
        timer = setTimeout(tick, typeSpeed);
      } else {
        charIndex--;
        setText(current.slice(0, charIndex));
        if (charIndex === 0) {
          deleting = false;
          strIndex = (strIndex + 1) % strings.length;
        }
        timer = setTimeout(tick, backSpeed);
      }
    };

    timer = setTimeout(tick, typeSpeed);
    return () => clearTimeout(timer);
  }, [strings, typeSpeed, backSpeed, backDelay]);

  return text;
}
