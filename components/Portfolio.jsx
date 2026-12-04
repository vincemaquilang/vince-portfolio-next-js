'use client';

import { useState } from 'react';
import { portfolioItems, portfolioFilters } from '../lib/data';

// Live sites first (large cards), then the rest; numbers follow this order.
const ordered = [
  ...portfolioItems.filter((p) => p.featured),
  ...portfolioItems.filter((p) => !p.featured),
];

const KIND = { client: 'Client work', project: 'Web project' };

// What the little browser bar shows: the site's domain, or "Live demo" for the
// concept sites hosted inside this portfolio.
function addressOf(href) {
  if (!href.startsWith('http')) return 'Live demo';
  return new URL(href).hostname.replace(/^www\./, '');
}

function count(filter) {
  return filter === '*' ? ordered.length : ordered.filter((p) => p.category === filter).length;
}

function WorkCard({ item, number, order, animate }) {
  return (
    <article
      className={`work-card${item.featured ? ' work-card--featured' : ''}${animate ? ' work-in' : ''}`}
      style={{ '--order': order }}
    >
      <div className="work-media">
        <div className="work-chrome" aria-hidden="true">
          <span className="work-dots">
            <i />
            <i />
            <i />
          </span>
          <span className="work-address">{addressOf(item.href)}</span>
        </div>
        <div className="work-shot">
          <img src={item.image} alt={`Screenshot of ${item.title}`} loading="lazy" />
          <span className="work-visit" aria-hidden="true">
            Visit site <span>↗</span>
          </span>
        </div>
      </div>
      <div className="work-body">
        <p className="work-meta">
          <span className="work-number">{String(number).padStart(2, '0')}</span>
          {KIND[item.category]}
        </p>
        <h3 className="work-title">
          {/* the link stretches over the whole card */}
          <a href={item.href} target="_blank" rel="noopener noreferrer">
            {item.title}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </h3>
        {item.role && <p className="work-role">{item.role}</p>}
        {item.summary && <p className="work-summary text-muted">{item.summary}</p>}
        {item.tags && (
          <ul className="work-tags" aria-label="Tech used">
            {item.tags.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export default function Portfolio() {
  const [filter, setFilter] = useState('*');
  const [changed, setChanged] = useState(false); // animate cards only after a filter change
  const shown = ordered.filter((p) => filter === '*' || p.category === filter);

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

            <div className="works-filter mt-4" role="group" aria-label="Filter projects">
              {portfolioFilters.map((f) => (
                <button
                  key={f.filter}
                  type="button"
                  aria-pressed={filter === f.filter}
                  onClick={() => {
                    setFilter(f.filter);
                    setChanged(true);
                  }}
                >
                  {f.label}
                  <span className="works-count">{count(f.filter)}</span>
                </button>
              ))}
            </div>

            <div key={filter} className={`works-grid works-grid--${filter === '*' ? 'all' : filter}`}>
              {shown.map((item, i) => (
                <WorkCard
                  key={item.title}
                  item={item}
                  number={ordered.indexOf(item) + 1}
                  order={i}
                  animate={changed}
                />
              ))}
              <a
                href="#contact"
                className={`work-cta${changed ? ' work-in' : ''}`}
                style={{ '--order': shown.length }}
              >
                <span className="work-cta-kicker">Your project here</span>
                <span className="work-cta-title">Have something in mind?</span>
                <span className="work-cta-text">
                  A new site, a dashboard or an AI feature for an app you already run.
                </span>
                <span className="work-cta-button">
                  Let&apos;s talk <span aria-hidden="true">→</span>
                </span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
