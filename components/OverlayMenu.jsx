'use client';

import { menuItems, socials } from '../lib/data';
import { useEmail } from './useEmail';

export default function OverlayMenu() {
  const email = useEmail();

  const closeMenu = () => {
    document.querySelector('.overlay-menu')?.classList.remove('show');
  };

  return (
    <div
      className="overlay-menu bg-blue py-3 px-4 text-center center-item"
      onClick={closeMenu}
    >
      <div id="scrollspy" className="overlay-menu-list">
        <div className="container">
          <div className="row">
            <div className="col-lg-8 offset-lg-2 overlay-nav">
              <ul className="list-group text-left" id="myMenu">
                {menuItems.map((item) => (
                  <li
                    key={item.anchor}
                    data-menuanchor={item.anchor}
                    className="list-group-item"
                  >
                    <a href={`#${item.anchor}`}>{item.label}</a>
                  </li>
                ))}
              </ul>
              <ul className="list-group contact-info text-left mb-0">
                <li className="list-group-item">
                  <span>Contact Info :</span>
                </li>
                <li className="list-group-item">
                  <span>
                    <i className="lni-map-marker"></i> Day-as, Cordova, Cebu
                  </span>
                </li>
                <li className="list-group-item">
                  <span>
                    <i className="lni-phone-handset"></i> +639-323-046-874
                  </span>
                </li>
                <li className="list-group-item">
                  <span>
                    <i className="lni-envelope"></i>{' '}
                    <a href={email ? `mailto:${email}` : '#'} className="emailLink">
                      {email || '[Email Protected]'}
                    </a>
                  </span>
                </li>
                <li className="list-group-item">
                  <span>Follow me :</span>
                </li>
                <li className="list-group-item">
                  <ul className="list-inline socails">
                    {socials.map((s) => (
                      <li key={s.icon} className="list-inline-item">
                        <a href={s.href} target="_blank" rel="noreferrer">
                          <i className={s.icon}></i>
                        </a>
                      </li>
                    ))}
                  </ul>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
