'use client';

import { useEffect, useState } from 'react';
import { socials } from '../lib/data';

export default function Footer() {
  const [year, setYear] = useState('');

  useEffect(() => {
    setYear(String(new Date().getFullYear()));
  }, []);

  return (
    <div id="footer" className="section pp-scrollable footer">
      <div className="container-fluid">
        <div className="row py-6">
          <div className="title-small">
            <p className="text-dark">Footer</p>
          </div>
          <div className="text-center m-auto">
            <p className="text-dark size-sm">
              V<span className="base-color">ince</span>
            </p>
            <ul className="list-inline socails">
              {socials.map((s) => (
                <li key={s.icon} className="list-inline-item">
                  <a href={s.href} target="_blank" rel="noreferrer">
                    <i className={`${s.icon} text-dark`}></i>
                  </a>
                </li>
              ))}
            </ul>
            <p className="pl-3 text-dark">Copyright © <span id="year">{year}</span></p>
            <p className="replay-intro-wrap">
              <a href="/?intro=1" className="replay-intro">
                Replay intro
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
