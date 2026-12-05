import Preloader from '../components/Preloader';
import Header from '../components/Header';
import OverlayMenu from '../components/OverlayMenu';
import SideNav from '../components/SideNav';
import DevStory from '../components/story/DevStory';
import Hero from '../components/Hero';
import Services from '../components/Services';
import Skills from '../components/Skills';
import Portfolio from '../components/Portfolio';
import Resume from '../components/Resume';
import Contact from '../components/Contact';
import Footer from '../components/Footer';
import ColorScheme from '../components/ColorScheme';
import CursorCrew from '../components/CursorCrew';

export default function Home() {
  return (
    <>
      <Preloader />
      <div id="pagepiling" className="pagepiling">
        <Header />
        <OverlayMenu />
        <SideNav />
        <DevStory />
        <Hero />
        <Services />
        <Skills />
        <Portfolio />
        <Resume />
        <Contact />
        <Footer />
        <ColorScheme />
      </div>
      <CursorCrew />
    </>
  );
}
