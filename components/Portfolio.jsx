'use client';

import { useState } from 'react';
import { portfolioItems, portfolioFilters } from '../lib/data';

export default function Portfolio() {
  const [filter, setFilter] = useState('*');
  const [lightbox, setLightbox] = useState(null); // image src or null

  return (
    <section id="portfolio" className="section pp-scrollable portfolio">
      <div className="display-table">
        <div className="display-content">
          <div className="container">
            <div className="row">
              <div className="title-small">
                <p className="text-dark">Portfolio</p>
              </div>
              <div className="col-lg-12">
                <div className="text-left">
                  <h2 className="text-dark">
                    Creative <span className="base-color">Works</span>
                  </h2>
                  <p className="text-muted mx-auto section-subtitle mt-3">
                    Projects I&apos;ve worked on
                  </p>
                </div>
              </div>
            </div>
            <div className="row mt-4">
              <ul
                id="portfolio-filter"
                className="list-unstyled list-inline mb-0 col-lg-12 text-left portfolio-filter"
              >
                {portfolioFilters.map((f) => (
                  <li key={f.filter} className="list-inline-item">
                    <a
                      href="#!"
                      className={`my-1 ${filter === f.filter ? 'active' : ''}`}
                      onClick={(e) => {
                        e.preventDefault();
                        setFilter(f.filter);
                      }}
                    >
                      {f.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="portfolio-items mt-4 row">
              {portfolioItems.map((item) => {
                const visible = filter === '*' || item.category === filter;
                const content = (
                  <>
                    <img
                      src={item.image}
                      className="rounded"
                      alt={`${item.title} — project by Vince Maquilang`}
                      loading="lazy"
                    />
                    <div className="img-overlay text-center">
                      <div className="img-overlay-content">
                        {item.zoom && (
                          <div className="portfolio-icon">
                            <a
                              href="#!"
                              className="js-zoom-gallery"
                              onClick={(e) => {
                                e.preventDefault();
                                setLightbox(item.image);
                              }}
                            >
                              <i className="lni-search"></i>
                            </a>
                          </div>
                        )}
                        <h5 className="text-white mt-3 mb-0">{item.title}</h5>
                      </div>
                    </div>
                  </>
                );

                return (
                  <div
                    key={item.title}
                    className={`col-lg-4 portfolio-item my-3 ${item.category} ${
                      visible ? '' : 'filtered-out'
                    }`}
                  >
                    <div className="portfolio-item-content">
                      {item.href ? (
                        <a href={item.href} target="_blank" rel="noreferrer">
                          {content}
                        </a>
                      ) : (
                        content
                      )}
                    </div>
                    <div className="portfolio-caption text-left">
                      <h5 className="text-dark">{item.title}</h5>
                      {item.role && <p className="portfolio-role">{item.role}</p>}
                      {item.summary && <p className="text-muted">{item.summary}</p>}
                      {item.tags && (
                        <ul aria-label="Tech used">
                          {item.tags.map((t) => (
                            <li key={t}>{t}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {lightbox && (
        <div className="lightbox-overlay" onClick={() => setLightbox(null)}>
          <button
            className="lightbox-close"
            aria-label="Close"
            onClick={() => setLightbox(null)}
          >
            ×
          </button>
          <img src={lightbox} alt="Portfolio work" />
        </div>
      )}
    </section>
  );
}
