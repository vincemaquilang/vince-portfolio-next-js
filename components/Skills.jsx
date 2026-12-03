import { skills } from '../lib/data';

export default function Skills() {
  return (
    <section id="skills" className="section pp-scrollable skills">
      <div className="display-table">
        <div className="display-content">
          <div className="container">
            <div className="row">
              <div className="title-small">
                <p className="text-dark">My Skills</p>
              </div>
              <div className="col-lg-12">
                <div className="text-left">
                  <h2 className="text-dark mb-3">
                    My <span className="base-color">Skills</span>
                  </h2>
                  <p className="text-muted">Tools and technologies I work with</p>
                </div>
              </div>
            </div>
            <div className="row mt-4 skills-grid">
              {skills.map((group) => (
                <div key={group.title} className="col-lg-4 col-md-6 text-left">
                  <div className="skills-group">
                    <h5 className="mb-3">
                      <i className={`${group.icon} base-color`}></i>
                      {group.title}
                    </h5>
                    <ul className="skills-tags">
                      {group.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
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
