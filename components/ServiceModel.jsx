'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import SceneBoundary from './SceneBoundary';
import canUse3D from './canUse3D';

// Live 3D illustration for the big Services card. `children` is the flat picture: it stays
// until the 3D has drawn its first frame, and for good when the browser can't run 3D.

const ServiceModelScene = dynamic(() => import('./ServiceModelScene'), { ssr: false });

export default function ServiceModel({ label, children }) {
  const ref = useRef(null);
  const [mode, setMode] = useState('picture'); // picture -> loading -> live
  const [visible, setVisible] = useState(false);
  const [dark, setDark] = useState(false);
  const [on, setOn] = useState(true);

  useEffect(() => {
    if (!canUse3D()) return;
    // start loading a little before the card scrolls into view
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        setMode('loading');
      },
      { rootMargin: '600px 0px' }
    );
    const seen = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    near.observe(ref.current);
    seen.observe(ref.current);

    const readTheme = () => setDark(document.body.classList.contains('uone-dark'));
    readTheme();
    const theme = new MutationObserver(readTheme);
    theme.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    return () => {
      near.disconnect();
      seen.disconnect();
      theme.disconnect();
    };
  }, []);

  const live = mode === 'live';
  return (
    <div className={`service-art${live ? ' is-live' : ''}`} ref={ref}>
      {children}
      {mode !== 'picture' && (
        <>
          <div className="service-model" role="img" aria-label={label} aria-hidden={!live}>
            <SceneBoundary onFail={() => setMode('picture')}>
              <ServiceModelScene
                on={on}
                dark={dark}
                visible={visible}
                live={live}
                onReady={() => setMode('live')}
                onSwitch={() => setOn((v) => !v)}
              />
            </SceneBoundary>
          </div>
          {live && (
            // keyboard way to press the 3D switch; only shows while focused
            <button type="button" className="service-model-power" onClick={() => setOn((v) => !v)}>
              {on ? 'Turn the laptop off' : 'Turn the laptop on'}
            </button>
          )}
        </>
      )}
    </div>
  );
}
