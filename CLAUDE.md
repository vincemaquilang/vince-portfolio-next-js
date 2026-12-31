# Vince's portfolio

Personal portfolio for Vince Vincent Maquilang (full-stack developer, Cebu PH).
Live: https://vincemaquilang.web.app · Repo: vincemaquilang/vince-portfolio-next-js

## Stack
- Next.js 16 App Router (Turbopack), React 19, **static export** (`output: 'export'` → `out/`)
- Old Bootstrap 4 template CSS in `public/css/style.css` + `plugins.css`; our own styles in
  `app/globals.css` and `app/story.css`
- Brand: orange `#e2983d`, Poppins headings, Muli body. Dark mode = `uone-dark` body class
  (sections get `.bg-dark`) — check both themes after any visual change
- 3D: three, @react-three/fiber v9, @react-three/drei v10,
  @react-three/rapier v2 (physics). Always lazy-load 3D
  with `next/dynamic` + `ssr:false` and fall back when `canUse3D()` is false

## Where things are
- All site content (services, skills, projects + links, experience): `lib/data.js`
- Sections: `components/Hero.jsx`, `Services`, `Skills`, `Portfolio`, `Resume`, `Contact`, `Footer`
- Scroll story at the top of the page ("From blank file to production"): `components/story/*`.
  `storyData.js` = scene text, code snippets, terminal/AI lines; `screen.js` = 2D drawing of
  the laptop display (also used by the still version); `StoryScene.jsx` = materials,
  studio lighting, architecture layers and camera path; `laptopModel.js` = the laptop's
  dimensions, geometry and baked textures; `Desk.jsx` = the reflective desk; `DevStory.jsx` = the pinned stage,
  text, HUD and fallbacks. Styles in `app/story.css`. `?story=still` previews the still version
- `components/siteReveal.js`: "page revealed" helper kept from the old intro gate; with no
  gate it just runs callbacks after their fallback delay
- 3D ID badge in the hero: `Lanyard3D.jsx` (picks 3D or CSS `Lanyard.jsx`),
  `LanyardScene.jsx` (Rapier rope physics), `lanyardTextures.js` (badge art drawn on canvas)
- 3D Full-Stack card in Services: `ServiceModel.jsx` (loads it near the card, keeps the picture as
  fallback), `ServiceModelScene.jsx` (animation, lights, mouse). Model: `public/models/`, built by
  `blender/services_scene.py`; Draco decoder in `public/draco/`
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
- No post-processing in the story: AO + bloom ran at ~12 fps on Intel UHD 630 vs ~55 without.
  Keep shading baked (vertex colours, contact shadow texture) and re-measure after adding effects
- The story canvas is see-through: additive materials need `premultipliedAlpha` and alpha 0, or
  they paint black over the page
- Blender models: run `blender -b --factory-startup --python blender/services_scene.py -- --glb x.glb
  --shade x.webp` (Blender 5.2). webp files are cached for a year, so export as `services-2.*` and
  update the paths in `ServiceModelScene.jsx`. Object names in the script are used by the animation
- Rapier adds ~600 KB (brotli) to the lazy chunk; keep it out of the first load
- `body` must not be a scroll container (`overflow: visible` in globals.css), or the story's
  `position: sticky` stage stops pinning
- The story overlaps the hero by one screen (`margin-bottom: -100vh`) and fades away at the
  end to reveal it; `#home` has `z-index: 1` so the hero's 3D badge stays under the story
