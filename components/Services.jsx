import fs from 'node:fs';
import path from 'node:path';
import { services, servicesIntro } from '../lib/data';
import ServiceArt from './ServiceArt';
import ServiceCard3D from './ServiceCard3D';
import ServiceModel from './ServiceModel';
import ServicesReveal from './ServicesReveal';

// Runs at build time (static export): use the illustration once its file is in public/,
// otherwise fall back to the SVG placeholder.
function hasImage(src) {
  try {
    return fs.existsSync(path.join(process.cwd(), 'public', src));
  } catch {
    return false;
  }
}

const IMAGE_SIZE = 640; // the WebP files are 640 x 640

function Picture({ service: s }) {
  if (!hasImage(s.image)) return <ServiceArt name={s.art} label={s.alt} file={s.image} />;
  return <img src={s.image} alt={s.alt} width={IMAGE_SIZE} height={IMAGE_SIZE} loading="lazy" decoding="async" />;
}

// The picture is always there as the fallback; `model` says how its 3D version behaves
function Art({ service: s }) {
  const picture = <Picture service={s} />;
  if (s.model === 'live') return <ServiceModel label={s.alt}>{picture}</ServiceModel>;
  if (s.model === 'hover') {
    return (
      <ServiceCard3D name={s.art} label={s.alt}>
        {picture}
      </ServiceCard3D>
    );
  }
  return <div className="service-art">{picture}</div>;
}

export default function Services() {
  const { eyebrow, title, highlight, text } = servicesIntro;

  return (
    <section id="services" className="section pp-scrollable services">
      <div className="display-table">
        <div className="display-content">
          <div className="container">
            <div className="row">
              <div className="title-small">
                <p className="text-dark">My Services</p>
              </div>
              <div className="col-lg-12">
                <div className="services-head text-left">
                  <p className="services-eyebrow">{eyebrow}</p>
                  <h2 className="text-dark">
                    {title} <span className="base-color">{highlight}</span>.
                  </h2>
                  <p className="services-lead text-muted">{text}</p>
                </div>
              </div>
            </div>

            <ServicesReveal className="services-bento">
              {services.map((s, i) => (
                <article
                  key={s.no}
                  className={`service-card service-card--${s.size} service-card--${s.art}`}
                  style={{ '--i': i }}
                  tabIndex={0}
                  aria-labelledby={`service-${s.art}`}
                >
                  <Art service={s} />
                  <div className="service-body">
                    <span className="service-no" aria-hidden="true">
                      {s.no}
                    </span>
                    <h3 id={`service-${s.art}`} className="service-title">
                      {s.title}
                    </h3>
                    <p className="service-text text-muted">{s.text}</p>
                    <ul className="service-tags" aria-label={`${s.title} technologies`}>
                      {s.tags.map((t, j) => (
                        <li key={t} style={{ '--j': j }}>
                          {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </ServicesReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
