'use client';

import { useEffect, useState } from 'react';
import { socials, summary, typedStrings } from '../lib/data';
import { useEmail } from './useEmail';
import { useTyped } from './useTyped';
import Lanyard3D from './Lanyard3D';

function calculateAge() {
  const birthDate = new Date('1998-10-28');
  const now = new Date();
  let age = now.getFullYear() - birthDate.getFullYear();
  const m = now.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birthDate.getDate())) age--;
  return age;
}

export default function Hero() {
  const email = useEmail();
  const typed = useTyped(typedStrings);
  const [age, setAge] = useState('');

  useEffect(() => {
    setAge(String(calculateAge()));
  }, []);

  return (
    <section className="section pp-scrollable hero" id="home">
      <div className="display-table">
        <div className="display-content">
          <div className="container">
            <div className="title-small">
              <p className="text-dark">Home</p>
            </div>
            <div className="row">
              <div className="col-lg-4">
                <Lanyard3D alignTo="#home .hero-panel" />
              </div>
              <div className="col-lg-8 personal-item">
                <div className="hero-panel">
                <h1 className="text-dark mb-3">I&apos;m Vince Vincent Maquilang</h1>
                <p className="text-dark">
                  <span className="element">{typed}</span>
                  <span className="typed-cursor">|</span>
                </p>
                <p className="text-dark hero-summary">{summary}</p>
                <div className="row">
                  {/* short values in the narrow column, long ones (website, email, address)
                      in the wide one so they stay on the same line as their label */}
                  <div className="col-lg-5 col-md-5 personal-info">
                    <p className="text-dark">
                      Birthday : <span className="text-gray"> October 28 1998</span>
                    </p>
                    <p className="text-dark">
                      Age : <span className="text-gray" id="age">{age}</span>
                    </p>
                    <p className="text-dark">
                      Citizenship : <span className="text-gray">Filipino</span>
                    </p>
                    <p className="text-dark">
                      Degree : <span className="text-gray">BSIT</span>
                    </p>
                  </div>
                  <div className="col-lg-7 col-md-7 personal-info">
                    <p className="text-dark">
                      Website : <span className="text-gray">vincemaquilang.web.app</span>
                    </p>
                    <p className="text-dark">
                      Email :{' '}
                      <span className="text-gray">
                        <a
                          href={email ? `mailto:${email}` : '#'}
                          className="emailLink text-gray"
                        >
                          {email || '[Email Protected]'}
                        </a>
                      </span>
                    </p>
                    <p className="text-dark">
                      Address : <span className="text-gray">Day-as, Cordova, Cebu</span>
                    </p>
                    <p className="text-dark">
                      Freelance : <span className="text-gray">Available</span>
                    </p>
                  </div>
                  <div className="col-lg-12">
                    <ul className="list-inline social-icon mt-2">
                      <li className="list-inline-item">
                        <a
                          href="/docs/Vince-Maquilang-Resume.pdf"
                          download="Vince-Maquilang-Resume.pdf"
                          className="pill-button"
                        >
                          Download CV
                        </a>
                      </li>
                      {socials.map((s) => (
                        <li key={s.icon} className="list-inline-item">
                          <a href={s.href} target="_blank" rel="noreferrer" aria-label={s.label}>
                            <i className={`${s.icon} text-dark`} aria-hidden="true"></i>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
