'use client';

import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import SceneBoundary from './SceneBoundary';
import useSceneGate from './useSceneGate';

// Live 3D illustration for the big Services card. `children` is the flat picture: it stays
// until the 3D has drawn its first frame, and for good when the browser can't run 3D.

const ServiceModelScene = dynamic(() => import('./ServiceModelScene'), { ssr: false });

export default function ServiceModel({ label, children }) {
  const ref = useRef(null);
  const { near, visible, dark } = useSceneGate(ref);
  const [live, setLive] = useState(false);
  const [failed, setFailed] = useState(false);
  const [on, setOn] = useState(true);
  const flip = () => setOn((v) => !v);

  const fail = () => {
    setFailed(true);
    setLive(false);
  };

  return (
    <div className={`service-art${live ? ' is-live' : ''}`} ref={ref}>
      {children}
      {near && !failed && (
        <div className="service-model" role="img" aria-label={label} aria-hidden={!live}>
          <SceneBoundary onFail={fail}>
            <ServiceModelScene
              on={on}
              dark={dark}
              visible={visible}
              live={live}
              onReady={() => setLive(true)}
              onSwitch={flip}
            />
          </SceneBoundary>
        </div>
      )}
      {live && (
        // keyboard way to press the 3D switch; only shows while focused
        <button type="button" className="service-model-power" onClick={flip}>
          {on ? 'Turn the laptop off' : 'Turn the laptop on'}
        </button>
      )}
    </div>
  );
}
