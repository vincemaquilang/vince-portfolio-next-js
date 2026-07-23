import { services } from '../lib/data';

export default function Services() {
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
                <div className="text-left">
                  <h2 className="text-dark mb-3">
                    My <span className="base-color">Services</span>
                  </h2>
                  <p className="text-muted">Services I Offer To My Clients</p>
                </div>
              </div>
            </div>
            <div className="row mt-4">
              {services.map((s) => (
                <div key={s.title} className="col-lg-4 text-left">
                  <div className="services-item">
                    <div className="float-left mt-lg-1 d-inline-block services-icon">
                      <i className={`${s.icon} size-md base-color`}></i>
                    </div>
                    <div className="services-content">
                      <h5 className="mb-3">{s.title}</h5>
                      <p className="text-muted mb-0">{s.text}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
