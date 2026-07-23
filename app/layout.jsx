import './globals.css';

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
    'Web Development',
    'UI and UX Design',
    'Firebase',
    '.NET',
    'Next.js',
    'Graphic Design',
  ],
  sameAs: [
    'https://www.facebook.com/vins1998',
    'https://www.instagram.com/vichondrias1',
    'https://github.com/vincemaquilang',
    'https://www.linkedin.com/in/vince-maquilang-738a73263/',
  ],
};

export const metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: '/' },
  // After verifying in Google Search Console, put your token here:
  // verification: { google: 'YOUR_TOKEN' },
  title: 'Vince Maquilang Portfolio',
  description:
    'Portfolio of Vince Maquilang, a Full Stack Developer in the Philippines specializing in web development, Firebase, .NET, and modern web applications. View projects and hire me.',
  keywords:
    'Vince Maquilang, Maquilang, Vince Vincent, Vince, Full Stack Developer Philippines, Web Developer Cebu, Firebase Developer, .NET Developer, Portfolio, Software Engineer Philippines',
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
    <html lang="en">
      <head>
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
