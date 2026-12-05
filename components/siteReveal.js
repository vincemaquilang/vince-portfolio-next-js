// "Page revealed" signal for animations that must not play while something covers the
// page (the lanyard drop, CursorCrew). It came with the old intro gate, which is gone: now
// nothing sets `html.intro-pending`, so whenRevealed() simply runs callbacks after their
// fallback delay. Kept so a future gate can plug back in.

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
