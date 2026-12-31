# Vince Maquilang Portfolio — Next.js

Portfolio site for vincemaquilang.web.app: Next.js 16 (App Router, Turbopack) with React 19, built as a static export for Firebase Hosting. It opens with a 3D scroll story ("From blank file to production") made with three.js and React Three Fiber.

Repo: https://github.com/vincemaquilang/vince-portfolio-next-js.git

## Setup (first time on a machine)

**Prerequisites:** Node.js 20.9 or newer (Next.js 16 needs it) — check with `node -v`. If missing, get the LTS from [nodejs.org](https://nodejs.org).

1. Clone the repo (skip if you already have the folder):
   ```bash
   git clone https://github.com/vincemaquilang/vince-portfolio-next-js.git
   cd vince-portfolio-next-js
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up your environment file — this holds the contact form's Web3Forms key and is **not** committed to git:
   ```bash
   cp .env.local.example .env.local
   ```
   Open `.env.local` and replace the placeholder with your real key:
   ```
   NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY=your-real-key-here
   ```
   Get a free key at [web3forms.com](https://web3forms.com) (just enter your email, no signup).

   `.env.local` is used for both `npm run dev` and `npm run build`, so one file is enough for most cases. If you ever want a separate test key while developing versus the real key that goes live, Next.js also supports:
   - `.env.development.local` — only loaded by `npm run dev`
   - `.env.production.local` — only loaded by `npm run build` (i.e. what ends up live)

   Templates for both are in `.env.development.local.example` and `.env.production.local.example` — copy and fill in like above if you want that split. An environment-specific file overrides `.env.local` when both exist.

4. Run it locally:
   ```bash
   npm run dev
   ```
   Open http://localhost:3000

## Deploy to Firebase

```bash
npm run build          # generates the ./out folder
firebase deploy --only hosting
```

Or in one step: `npm run deploy`

Requires the Firebase CLI (`npm i -g firebase-tools`, then `firebase login`). The project is already pointed at `vincemaquilang` in `.firebaserc`, and `firebase.json` serves the `out` folder. Make sure `.env.local` is present before building — the Web3Forms key gets baked into the build, not read at deploy time.

## Working from a second computer

Each machine needs its own `.env.local` (step 3 above) since it's gitignored on purpose. Normal git workflow otherwise:

```bash
git pull            # get latest changes before starting work
# ...make changes...
git add .
git commit -m "describe your change"
git push             # send changes back to GitHub
```

Run `git pull` on the other laptop before you start editing there too, so you don't miss changes made elsewhere.

## Structure

- `app/` — layout (SEO metadata, JSON-LD), page, global CSS overrides
- `components/` — one React component per section (Hero, Services, Skills, Portfolio, Resume, Contact, Footer, etc.)
- `components/story/` — the 3D scroll story at the top of the page (scene text, screen drawings, the laptop scene and the pinned scroll stage). Add `?story=still` to the URL to preview the still version shown with reduced motion
- `components/Lanyard3D.jsx`, `LanyardScene.jsx` — the 3D ID badge on a lanyard in the hero (falls back to the CSS `Lanyard.jsx`)
- `components/ServiceModel.jsx`, `ServiceModelScene.jsx` — the 3D Full-Stack card in Services (falls back to `public/service-fullstack.webp`)
- `blender/services_scene.py` — builds and exports that card's 3D model with Blender 5.2 (output in `public/models/`)
- `lib/data.js` — all site content (services, portfolio items, resume entries, socials). Edit content here.
- `public/css`, `public/fonts` — original template styles and icon font
- `public/images`, `public/docs` — project screenshots, photos and the downloadable CV
- `public/story/` — the studio lighting (HDRI, Poly Haven, CC0) for the scroll story
- `public/projects/` — static project demos (HomeLengo, TinyOne, etc.), served unchanged
- `public/robots.txt`, `public/sitemap.xml` — SEO files for search engines

## What changed from the old site

- jQuery, pagepiling.js, Isotope, Typed.js, and Magnific Popup were replaced with small React equivalents (native scrolling + scroll dots, React state filtering, a custom typing hook, a lightweight lightbox).
- The contact form previously posted to `sendEmail.php`, which doesn't exist on static hosting — it now sends real email via [Web3Forms](https://web3forms.com) (see Setup above for the key).
- Google Maps script removed (it was loaded but never used on the page).
- Email address is still assembled client-side for scraper protection.
- Added JSON-LD structured data, canonical URL, sitemap, and robots.txt for SEO.
- Compressed images (5.3MB → 1.2MB) for faster load times.
