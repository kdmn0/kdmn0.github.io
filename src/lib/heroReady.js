// The 3D lanyard's first setup (WebGL, shader compile, texture upload) blocks
// the main thread for a few hundred ms. Animations running at that moment
// visibly freeze, so they wait for the hero to be ready before starting.

// The home page is lazy-loaded, so it can only say what it decided after other
// components have mounted. Opening it on a desktop-sized screen likely means the
// 3D card is coming: start out waiting; Home clears this when it shows the static badge.
let pending =
  typeof window !== 'undefined' &&
  /^\/(?:tr|en)?\/?$/.test(window.location.pathname) &&
  !(window.matchMedia?.('(max-width: 767px)').matches ?? false);
const waiters = new Set();

let releaseTimer = 0;

export function markHeroLoading() {
  clearTimeout(releaseTimer);
  pending = true;
}

// For effect cleanups: React may tear an effect down and set it straight back
// up (StrictMode, remounts), and the setup's markHeroLoading cancels this.
export function releaseHero() {
  clearTimeout(releaseTimer);
  releaseTimer = setTimeout(markHeroReady, 0);
}

export function markHeroReady() {
  pending = false;
  for (const fn of [...waiters]) fn();
  waiters.clear();
}

// Calls fn once the hero is ready (right away if nothing is loading).
// Returns a function that cancels the wait.
export function whenHeroReady(fn) {
  if (!pending) {
    fn();
    return () => {};
  }
  waiters.add(fn);
  return () => waiters.delete(fn);
}
