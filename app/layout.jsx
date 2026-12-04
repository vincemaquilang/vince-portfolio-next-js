import './globals.css';
import './intro.css';
import { SEEN_KEY } from '../components/intro/introLayout';

const SITE_URL = 'https://vincemaquilang.web.app';

// Person schema so Google can show a rich result for "Vince Maquilang"
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Vince Vincent Maquilang',
  url: SITE_URL,
  image: `${SITE_URL}/images/about.jpg`,
  jobTitle: 'Full Stack Developer',
  worksFor: { '@type': 'Organization', name: 'LponderGroup INC.' },
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Cordova',
    addressRegion: 'Cebu',
    addressCountry: 'PH',
  },
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'Cordova Public College' },
  knowsAbout: [
    'Full Stack Web Development',
    'C#',
    'ASP.NET',
    '.NET 8',
    'SQL Server',
    'Angular',
    'SvelteKit',
    'React',
    'Python',
    'Django',
    'AI and LLM Integration',
    'OpenAI API',
    'Local LLMs (Ollama, Llama)',
    'Model Fine-Tuning',
    'Speech-to-Text (Whisper)',
    'UI and UX Design',
    'Firebase',
    'Docker',
    'Azure DevOps',
  ],
  sameAs: [
    'https://www.facebook.com/vins1998',
    'https://www.instagram.com/vichondrias1',
    'https://github.com/vincemaquilang',
    'https://www.linkedin.com/in/vince-maquilang-738a73263/',
  ],
};

// Runs before first paint. Adds html.intro-pending only when the Dusk Lanterns intro will
// play (first visit or ?intro=1; never with reduced motion, Save-Data or a #section link),
// so intro.css paints a dusk cover instead of flashing the site. Skip (click or Esc)
// works even before React hydrates. Without JavaScript nothing changes.
const introScript = `(function(){try{
var d=document.documentElement,K=${JSON.stringify(SEEN_KEY)};
var force=/[?&]intro=1(&|$)/.test(location.search),seen=false;
try{seen=localStorage.getItem(K)==='1'}catch(e){}
var c=navigator.connection,save=!!(c&&c.saveData);
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
if(!force&&(seen||save||location.hash.length>1))return;
d.classList.add('intro-pending');
function skip(){if(window.__introGate||!d.classList.contains('intro-pending'))return;
window.__introSkipped=1;try{localStorage.setItem(K,'1')}catch(e){}
d.classList.remove('intro-pending');d.setAttribute('data-revealed','none');
dispatchEvent(new CustomEvent('site:revealed',{detail:{intro:false}}))}
document.addEventListener('click',function(e){var t=e.target;if(t&&t.closest&&t.closest('[data-intro-skip]'))skip()},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape')skip()});
}catch(e){}})();`;

export const metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: '/' },
  // After verifying in Google Search Console, put your token here:
  // verification: { google: 'YOUR_TOKEN' },
  title: 'Vince Maquilang Portfolio',
  description:
    'Portfolio of Vince Maquilang, a Full Stack Developer in Cebu, Philippines with 7+ years in C#, ASP.NET, SQL Server, Angular and SvelteKit, plus AI and LLM integration. View projects and hire me.',
  keywords:
    'Vince Maquilang, Maquilang, Vince Vincent, Vince, Full Stack Developer Philippines, Web Developer Cebu, .NET Developer, C# Developer, SQL Server Developer, Angular Developer, AI Developer, LLM Integration, Firebase Developer, Portfolio, Software Engineer Philippines',
  authors: [{ name: 'Vince Maquilang' }],
  robots: 'index, follow',
  icons: { icon: '/images/logo.jpg' },
  openGraph: {
    title: 'Vince Maquilang | Full Stack Developer',
    description: 'Explore my portfolio, projects, and web development services.',
    images: ['https://vincemaquilang.web.app/images/about.jpg'],
    url: 'https://vincemaquilang.web.app/',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Vince Maquilang Portfolio',
    description: 'Full Stack Developer from the Philippines.',
    images: ['https://vincemaquilang.web.app/images/about.jpg'],
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: introScript }} />
        <link
          href="https://fonts.googleapis.com/css?family=Muli:400,600"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css?family=Poppins:400,500,600,700"
          rel="stylesheet"
        />
        {/* Original template styles (Bootstrap + plugins + LineIcons) */}
        <link rel="stylesheet" href="/css/plugins.css" />
        <link rel="stylesheet" href="/css/style.css" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="pilling-page">{children}</body>
    </html>
  );
}
