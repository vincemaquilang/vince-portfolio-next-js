# Vince's portfolio

Personal portfolio for Vince Vincent Maquilang (full-stack developer, Cebu PH).
Live: https://vincemaquilang.web.app · Repo: vincemaquilang/vince-portfolio-next-js

## Stack
- Next.js 15 App Router, React 19, **static export** (`output: 'export'` → `out/`)
- Old Bootstrap 4 template CSS in `public/css/style.css` + `plugins.css`; our own styles in
  `app/globals.css` and `app/intro.css`
- Brand: orange `#e2983d`, Poppins headings, Muli body. Dark mode = `uone-dark` body class
  (sections get `.bg-dark`) — check both themes after any visual change
- 3D: three, @react-three/fiber v9, @react-three/rapier v2 (physics). Always lazy-load 3D
  with `next/dynamic` + `ssr:false` and fall back when `canUse3D()` is false

## Where things are
- All site content (services, skills, projects + links, experience): `lib/data.js`
- Sections: `components/Hero.jsx`, `Services`, `Skills`, `Portfolio`, `Resume`, `Contact`, `Footer`
- Intro ("Dusk Lanterns"): `components/intro/*`, gate script in `app/layout.jsx`,
  `app/intro.css`. `components/siteReveal.js` tells other animations when the page is shown
- 3D ID badge in the hero: `Lanyard3D.jsx` (picks 3D or CSS `Lanyard.jsx`),
  `LanyardScene.jsx` (Rapier rope physics), `lanyardTextures.js` (badge art drawn on canvas)
- Scroll "cursor crew" animation: `components/CursorCrew.jsx` (targets listed at the top)
- Hosted demo projects: `public/projects/`

## Run / test
- `npm run dev` → http://localhost:3000 (`.claude/launch.json` has it as `portfolio-dev`)
- Test in the app's Browser pane and **keep the pane visible** — hidden panes pause
  requestAnimationFrame, so animations look broken when they aren't
- Check desktop and mobile (375px), light and dark, and the console for errors
- Respect `prefers-reduced-motion`: every animation must have a non-animated path

## Deploy (Firebase Hosting, project `vincemaquilang`)
- `npm run deploy` (= `next build && firebase deploy --only hosting`)
- **Pull first** (`git fetch` + fast-forward `main`). Deploying from a stale checkout once
  wiped a project page off the live site
- `next build` overwrites `.next` and breaks a running dev server → restart it after
- Verify the live URL after deploying

## Git
- Push as GitHub user **vincemaquilang** (not Vichondrias1)
- Don't commit straight to `main`: branch, then merge
- No Co-Authored-By / Claude attribution in commits

## Gotchas
- CursorCrew uses a scroll rect-scan, not IntersectionObserver: the clip-path on hidden
  targets makes Chrome report them as not intersecting
- Lanyard drag uses pointer capture wrapped in try/catch (synthetic events throw)
- Rapier adds ~600 KB (brotli) to the lazy chunk; keep it out of the first load
