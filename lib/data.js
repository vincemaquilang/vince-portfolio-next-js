// Site-wide content. Edit here instead of digging through components.

export const EMAIL_USER = 'vincemaquilangdev';
export const EMAIL_DOMAIN = 'gmail.com';

export const socials = [
  { href: 'https://www.facebook.com/vins1998', icon: 'lni-facebook-filled', label: 'Facebook' },
  { href: 'https://www.instagram.com/vichondrias1', icon: 'lni-instagram-filled', label: 'Instagram' },
  { href: 'https://github.com/vincemaquilang', icon: 'lni-github-original', label: 'GitHub' },
  {
    href: 'https://www.linkedin.com/in/vince-maquilang-738a73263/',
    icon: 'lni-linkedin-original',
    label: 'LinkedIn',
  },
];

export const menuItems = [
  { anchor: 'home', label: 'Home' },
  { anchor: 'services', label: 'Services' },
  { anchor: 'skills', label: 'Skills' },
  { anchor: 'portfolio', label: 'Portfolio' },
  { anchor: 'resume', label: 'Resume' },
  { anchor: 'contact', label: 'Contact' },
  { anchor: 'footer', label: 'Footer' },
];

export const typedStrings = [
  'Full Stack Developer.',
  '.NET and SQL Server Developer.',
  'AI Integration Developer.',
  'UI and UX Designer.',
];

// Short professional summary shown under the typed titles in the hero
export const summary =
  'Full-stack software developer with 7+ years of experience building and maintaining web applications with C#, ASP.NET, SQL Server, Angular, SvelteKit and Python/Django, and putting AI to work: LLM integration, local and fine-tuned models, and AI-assisted development.';

// Services bento grid (components/Services.jsx).
// size: 'featured' (big card), 'medium' or 'support'. image: file in public/; until it
// exists the card shows an SVG placeholder (components/ServiceArt.jsx, keyed by `art`).
export const servicesIntro = {
  eyebrow: 'What I do',
  title: 'Turning ideas into',
  highlight: 'digital solutions',
  text: 'From business applications to AI-powered experiences, I build software that solves real problems.',
};

export const services = [
  {
    no: '01',
    size: 'featured',
    art: 'fullstack',
    title: 'Full-Stack Development',
    text: 'End-to-end business applications, backend systems, database architecture, and responsive user interfaces.',
    tags: ['C#', 'ASP.NET', '.NET', 'SQL Server', 'Python'],
    image: '/service-fullstack.webp',
    model: 'live', // 3D that always moves (ServiceModel.jsx); 'hover' = on hover or tap (ServiceCard3D.jsx)
    alt: 'A floating laptop with a code editor, surrounded by a database stack and app interface cards',
  },
  {
    no: '02',
    size: 'medium',
    art: 'ai',
    title: 'AI-Powered Solutions',
    text: 'Integrate AI into applications using modern LLMs, intelligent workflows, local models, and speech technologies.',
    tags: ['OpenAI', 'Claude', 'Ollama', 'Llama', 'Whisper'],
    image: '/service-ai.webp',
    model: 'hover',
    alt: 'A stylized AI brain with glowing neural nodes and floating data blocks',
  },
  {
    no: '03',
    size: 'medium',
    art: 'automation',
    title: 'API & Workflow Automation',
    text: 'Connect applications, integrate third-party services, automate repetitive tasks, and build reliable background workflows.',
    tags: ['REST APIs', 'JSON', 'Power Automate', 'Background Jobs'],
    image: '/service-automation.webp',
    model: 'hover',
    alt: 'App windows linked by API connectors and workflow nodes',
  },
  {
    no: '04',
    size: 'support',
    art: 'frontend',
    title: 'Frontend Development',
    text: 'Build responsive, intuitive, and user-friendly interfaces for modern web applications.',
    tags: ['React', 'Angular', 'SvelteKit', 'Bootstrap', 'Tailwind CSS'],
    image: '/service-frontend.webp',
    model: 'hover',
    alt: 'A desktop monitor, tablet and phone showing the same responsive layout',
  },
  {
    no: '05',
    size: 'support',
    art: 'domain',
    title: 'Domain & Web Setup',
    text: 'Establish an online presence through domain configuration, DNS setup, and website connectivity.',
    tags: ['DNS', 'Domain Configuration', 'Cloudflare'],
    image: '/service-domain.webp',
    model: 'hover',
    alt: 'A globe with network nodes and a floating website window',
  },
  {
    no: '06',
    size: 'support',
    art: 'cloud',
    title: 'Cloud & Deployment',
    text: 'Deploy and maintain applications with reliable hosting, secure connections, and automated delivery pipelines.',
    tags: ['Firebase', 'Docker', 'Azure DevOps', 'SSL'],
    image: '/service-cloud.webp',
    model: 'hover',
    alt: 'A cloud linked to servers, a security shield and a deployment rocket',
  },
];

// Grouped technical skills for the Skills section
export const skills = [
  {
    icon: 'lni-database',
    title: 'Back-End',
    note: 'My daily work since 2020: three back-office systems for a U.S. property company, covering resident management, accounting and reporting.',
    items: [
      'C# / .NET 8 and 4.8',
      'ASP.NET WebForms / Web API',
      'SQL Server (T-SQL)',
      'Python / Django',
      'Node.js',
      'REST APIs',
    ],
  },
  {
    icon: 'lni-layout',
    title: 'Front-End',
    note: 'Dashboards, forms and workflow pages for products like Ironfort and Salut Pierre, plus React.js apps.',
    items: [
      'Angular',
      'SvelteKit',
      'React.js',
      'JavaScript / jQuery',
      'Tailwind / Bootstrap',
    ],
  },
  {
    icon: 'lni-bulb',
    title: 'AI Tools and Platforms',
    note: 'The models and libraries I use to add LLMs, local models and speech technology to real applications.',
    items: [
      'Claude',
      'GitHub Copilot',
      'OpenAI API',
      'LangChain',
      'Ollama / LM Studio',
      'Hugging Face / PyTorch',
      'Whisper / AssemblyAI / pyannote',
    ],
  },
  {
    icon: 'lni-cog',
    title: 'AI Techniques',
    note: 'How I put models to work: prompts, structured outputs, fine-tuning and local GPU inference.',
    items: [
      'LLM integration',
      'Prompting and structured outputs',
      'Model fine-tuning',
      'Local LLMs (Llama, Phi) on CUDA',
      'Speech-to-text, diarization and TTS',
      'AI-assisted development',
    ],
  },
  {
    icon: 'lni-cloud-sync',
    title: 'DevOps and Tools',
    note: 'Version control, Azure DevOps, Docker and Firebase deploys, plus the domains and SSL that keep sites online.',
    items: [
      'Git / GitHub',
      'Azure DevOps',
      'Docker',
      'Firebase',
      'Domains, SSL and hosting',
      'Power Automate',
      'Aspose',
    ],
  },
];

// Workflows shown in the Skills constellation: skills I use together. Every item must
// match a skill above exactly (components/SkillsConstellation.jsx warns in dev if not).
export const skillPaths = [
  {
    title: 'Back-office systems',
    context: 'LponderGroup, 2020 to now',
    items: ['C# / .NET 8 and 4.8', 'ASP.NET WebForms / Web API', 'SQL Server (T-SQL)'],
  },
  {
    title: 'Ironfort platform',
    context: 'Buzzerboy, 2025',
    items: ['Python / Django', 'Azure DevOps', 'Git / GitHub', 'GitHub Copilot'],
  },
  {
    title: 'Speech pipeline',
    context: 'Transcripts with speakers',
    items: ['Whisper / AssemblyAI / pyannote', 'Speech-to-text, diarization and TTS'],
  },
  {
    title: 'Local AI',
    context: 'Models on my own GPU',
    items: ['Ollama / LM Studio', 'Local LLMs (Llama, Phi) on CUDA'],
  },
];

// role: what you did (shown in orange). Only filled in where the resume backs it up;
// add your own role line to the others. summary: what the project is. tags: tech used.
// featured: live sites, shown as large cards at the top of the portfolio grid.
export const portfolioItems = [
  {
    title: 'Ironfort',
    image: '/images/ironfort.png',
    href: 'https://goironfort.com/',
    featured: true,
    category: 'client',
    role: 'Front-end UI/UX at Buzzerboy Inc.',
    summary: 'Compliance automation platform for HIPAA, NIST and ISO. Built dashboards, forms and workflow pages.',
    tags: ['Bootstrap', 'JavaScript', 'Django'],
  },
  {
    title: 'Salut Pierre',
    image: '/images/salut-pierre.png',
    href: 'https://salutpierre.com/',
    featured: true,
    category: 'client',
    role: 'UI components at Buzzerboy Inc.',
    summary: 'AI assistants for Canadian business and government. Consistent, mobile-friendly UI components.',
    tags: ['Bootstrap', 'JavaScript', 'Responsive'],
  },
  {
    title: 'Vince & Gee Wedding Invitation',
    image: '/images/vince-and-gee-rsvp.jpg',
    href: 'https://weddingrsvp-vince-and-gee.kasalsnaps.workers.dev/',
    featured: true,
    category: 'project',
    role: 'Designed and built for our wedding',
    summary: 'Wedding invitation site with an envelope-opening intro, countdown, our story, venue guides, schedule and RSVP.',
    tags: ['JavaScript', 'CSS animation', 'Cloudflare Workers'],
  },
  {
    title: 'Vince & Gee Photo Sharing',
    image: '/images/vince-and-gee-photos.jpg',
    href: 'https://vince-and-gee.kasalsnaps.workers.dev/',
    featured: true,
    category: 'project',
    role: 'Designed and built for our wedding',
    summary: 'Guests upload the photos and videos they take on the wedding day. A countdown runs until uploads open.',
    tags: ['JavaScript', 'Cloudflare Workers'],
  },
  {
    title: 'Dishcider AI',
    image: '/images/dishcider-ai.png',
    href: '/projects/DishciderAI/index.html',
    category: 'project',
    summary: 'Concept site for an app that suggests what to cook.',
    tags: ['Bootstrap', 'jQuery', 'Swiper'],
  },
  {
    title: 'HomeLengo',
    image: '/images/homelengo.png',
    href: '/projects/HomeLengo/index.html',
    category: 'project',
    summary: 'Real estate listing website.',
    tags: ['Bootstrap', 'jQuery'],
  },
  {
    title: 'HomeLengo Dashboard',
    image: '/images/homelengo-dashboard.png',
    href: '/projects/HomeLengoDashboard/dashboard.html',
    category: 'project',
    summary: 'Admin dashboard for managing property listings.',
    tags: ['Bootstrap', 'Chart.js', 'jQuery'],
  },
  {
    title: 'CommuniTree',
    image: '/images/communitree.png',
    href: '/projects/TreePlanting/index.html',
    category: 'project',
    summary: 'Website for a community tree-planting initiative.',
    tags: ['Bootstrap', 'jQuery'],
  },
  {
    title: 'TinyOne',
    image: '/images/tinyone.png',
    href: '/projects/TinyOne/index.html',
    category: 'project',
    summary: 'One-page landing site.',
    tags: ['Bootstrap'],
  },
];

export const portfolioFilters = [
  { filter: '*', label: 'All' },
  { filter: 'client', label: 'Client Work' },
  { filter: 'project', label: 'Web Projects' },
];

export const education = [
  {
    title: 'Studied at Cordova Public College',
    period: '2015 - 2019',
    text: 'I studied BSIT at Cordova Public College in Gabi, Cordova, Cebu. The education and hands-on projects there were instrumental in shaping me into the software developer I am today.',
  },
  {
    title: 'Studied at Cordova Catholic Cooperative School',
    period: '2011 - 2015',
    text: "I attended high school at Cordova Catholic Cooperative School, formerly Cordova Academy, in Poblacion, Cordova, Cebu. The school's focus on academic excellence and values-based education significantly shaped my educational and moral foundation.",
  },
];

export const experience = [
  {
    title: 'Software Developer at LponderGroup INC.',
    period: 'May 20, 2020 - Present',
    text: 'Maintain and enhance 3 back-office systems for a U.S. company that develops and manages manufactured home communities (resident and property management, accounting, reporting and analytics), across SQL Server, C#, .NET Framework 4.8 / .NET 8, ASP.NET WebForms and Web API. Integrate the Rent Manager API in nightly batch jobs with Polly retries, troubleshoot SQL Server deployments across Windows, Linux and Docker, and generate Word, Excel, PDF and email documents with Aspose. On the AI side: integrated the OpenAI API, fine-tuned Llama models, run local LLMs with Ollama and LM Studio on CUDA GPUs, built speech-to-text with Whisper and AssemblyAI, and use Claude for AI-assisted development.',
  },
  {
    title: 'Jr. Product Engineer (Freelance) at Buzzerboy Inc.',
    period: 'January 15, 2025 - October 15, 2025',
    text: 'Front-end developer for UI/UX improvements across company products. Built dashboards, forms and workflow pages for Ironfort, a compliance automation platform (HIPAA, NIST, ISO), and improved UI components for Salut Pierre. Also helped on the Python/Django back end, working with Azure DevOps, Git and GitHub Copilot.',
  },
  {
    title: 'Software Developer at Link Malloc Innovation Inc.',
    period: 'April 1, 2019 - March 31, 2020',
    text: 'Prototyped and built cloud server-based web applications, registered domains and configured SSL, built front-ends with Jekyll and Bootstrap, deployed to Firebase and integrated RESTful APIs. Worked with React.js, Gatsby.js and Electron.js, and published a package to NPM.',
  },
  {
    title: 'IT Support (On-The-Job Training) at Borderless-Cebu INC',
    period: 'April 2018 - September 2018',
    text: 'I designed promotional doll websites using Bootstrap and managed doll listings in the database, gaining valuable skills in web development and database management.',
  },
];

export const awards = [
  {
    title: '2nd Place, Object Oriented Programming Competition',
    period: '2017',
    text: 'Placed second in an object-oriented programming competition during college.',
  },
  {
    title: 'PC Assembly / Disassembly Contest',
    period: '2016',
    text: 'Took part in a hands-on PC assembly and disassembly contest.',
  },
  {
    title: 'Best Speech, Speech and Oral Communication',
    period: '2016',
    text: 'Awarded best speech in the Speech and Oral Communication course.',
  },
  {
    title: 'Certificate in Basic Troubleshooting and Office Tools',
    period: '2014',
    text: 'Certificate of completion in basic troubleshooting, MS Word, Excel, PowerPoint, Internet and Adobe Photoshop.',
  },
];
