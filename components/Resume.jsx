import { awards, education, experience } from '../lib/data';

function Timeline({ items }) {
  return (
    <ul className="timeline">
      {items.map((item) => (
        <li key={item.title}>
          <h6 className="base-color mb-0">{item.title}</h6>
          <small className="text-muted">{item.period}</small>
          <p className="text-dark py-3">{item.text}</p>
        </li>
      ))}
    </ul>
  );
}

export default function Resume() {
  return (
    <section id="resume" className="section pp-scrollable resume">
      <div className="display-table">
        <div className="display-content">
          <div className="container">
            <div className="row">
              <div className="title-small">
                <p className="text-dark">Resume</p>
              </div>
              <div className="col-lg-12">
                <div className="text-left">
                  <h2 className="text-dark mb-3">
                    My <span className="base-color">Resume</span>
                  </h2>
                  <p className="text-muted">Experience, education and awards. Open to freelance projects.</p>
                </div>
              </div>
            </div>
            <div className="row mt-4">
              <div className="col-lg-6">
                <h3 className="text-dark mb-2">
                  <i className="lni-graduation base-color"></i>Education
                </h3>
                <Timeline items={education} />
                <h3 className="text-dark mb-2 mt-5">
                  <i className="lni-medall base-color"></i>Awards
                </h3>
                <Timeline items={awards} />
              </div>
              <div className="col-lg-6">
                <h3 className="text-dark mb-2 mt-5 mt-lg-0">
                  <i className="lni-pencil base-color"></i>Experience
                </h3>
                <Timeline items={experience} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
