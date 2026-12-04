// "Page revealed" signal shared by the intro and the animations that must not play
// while the intro covers the page (the lanyard drop, CursorCrew).
//
// The inline head script in app/layout.jsx adds `html.intro-pending` when the intro
// will run. When the page shows, the gate sets `data-revealed` on <html>
// ('intro' after the intro played, 'none' when it was bypassed) and fires
// `site:revealed` with `detail.intro`.

export const REVEAL_EVENT = 'site:revealed';

export function revealSite(intro) {
  const root = document.documentElement;
  root.classList.remove('intro-pending');
  root.dataset.revealed = intro ? 'intro' : 'none';
  window.dispatchEvent(new CustomEvent(REVEAL_EVENT, { detail: { intro } }));
}

// Run cb once the page is visible: `afterIntro` ms after an intro ends, or `fallback`
// ms after mount when there is no intro (the old fixed timers). Returns a cleanup.
export function whenRevealed(cb, fallback, afterIntro = 0) {
  const root = document.documentElement;
  let timer = 0;
  const later = (ms) => {
    timer = setTimeout(cb, ms);
  };
  if (root.dataset.revealed === 'intro') {
    later(afterIntro);
    return () => clearTimeout(timer);
  }
  if (root.dataset.revealed === 'none' || !root.classList.contains('intro-pending')) {
    later(fallback);
    return () => clearTimeout(timer);
  }
  const onReveal = (e) => later(e.detail?.intro ? afterIntro : fallback);
  window.addEventListener(REVEAL_EVENT, onReveal, { once: true });
  return () => {
    window.removeEventListener(REVEAL_EVENT, onReveal);
    clearTimeout(timer);
  };
}
