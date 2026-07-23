# Vince Maquilang Portfolio — Next.js

Faithful Next.js (App Router) port of vincemaquilang.web.app, configured for Firebase Hosting via static export.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Deploy to Firebase

```bash
npm install
npm run build          # generates the ./out folder
firebase deploy --only hosting
```

Or in one step: `npm run deploy`

Requires the Firebase CLI (`npm i -g firebase-tools`, then `firebase login`). The project is already pointed at `vincemaquilang` in `.firebaserc`, and `firebase.json` serves the `out` folder.

## Structure

- `app/` — layout (SEO metadata), page, global CSS overrides
- `components/` — one React component per section (Hero, Services, Portfolio, Resume, Contact, Footer, etc.)
- `lib/data.js` — all site content (services, portfolio items, resume entries, socials). Edit content here.
- `public/css`, `public/fonts`, `public/images`, `public/docs` — original template assets, reused as-is
- `public/projects/` — static project demos (HomeLengo, CommuniTree, etc.), served unchanged

## What changed from the old site

- jQuery, pagepiling.js, Isotope, Typed.js, and Magnific Popup were replaced with small React equivalents (native scrolling + scroll dots, React state filtering, a custom typing hook, a lightweight lightbox).
- The contact form previously posted to `sendEmail.php`, which doesn't exist on static hosting — it now validates and opens the visitor's mail client pre-filled.
- Google Maps script removed (it was loaded but never used on the page).
- Email address is still assembled client-side for scraper protection.
# vince-portfolio-next-js
