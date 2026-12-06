import { skills, skillPaths } from '../lib/data';
import { layoutSkills } from './skillsLayout';
import SkillsConstellation from './SkillsConstellation';

// Runs at build time (static export): the star-map layout is computed here so the
// layout code never ships to the browser.
const { clusters, ...stage } = layoutSkills(skills);
const groups = skills.map(({ title, icon, note }) => ({ title, icon, note }));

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
            <SkillsConstellation
              clusters={clusters}
              groups={groups}
              paths={skillPaths}
              stage={stage}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
