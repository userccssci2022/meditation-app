// On the Home Screen the app should fill the iPhone's screen. iOS can open it one status bar too short, with an empty strip under the tabs where nothing can be drawn, and keeps it so while the page is no taller than that window (WebKit 301108). app.css therefore makes the page taller than the screen, and the window grows within a second.
// Where it does not, a small scroll makes iOS measure again. Where that does not help either, the strip already keeps the tabs off the home bar, so the room that was left for it goes.
import { note } from './diary.js';

const root = document.documentElement; let last = 0, due = [], wide = 0;
/** Points at the bottom of the screen that the window leaves out. Nothing where that cannot be said: beside another app, or with a keyboard in the way. */
export const missing = () => { const [a, b] = [screen.width, screen.height].sort((x, y) => x - y), side = innerWidth > innerHeight, n = (side ? a : b) - innerHeight; return Math.abs(innerWidth - (side ? b : a)) > 1 || n > 99 ? undefined : n > 15 ? n : 0; };
const state = (v) => { if (root.dataset.app !== v) root.dataset.app = v; };
function look() {
  const n = missing(); if (n === undefined ? root.dataset.app === 'wait' : !n) state('full'); if (n === undefined || n === last) return;
  note(n ? `window ${n} points shorter than the screen` : 'window fills the screen'); last = n;
}
/** The page itself never shows a scroll: everything you see is pinned to the window. */
const nudge = () => { if (document.activeElement?.matches('input')) return; scrollTo(0, 2); setTimeout(() => { scrollTo(0, 0); look(); }, 100); };
/** Each step looks again even when nothing is missing, so the tabs, hidden until the size is known, never wait for a resize event that does not come. */
function watch() { due.forEach(clearTimeout); wide = innerWidth; look(); due = [[500, nudge], [1000, nudge], [1300, () => state('strip')], [3000, nudge], [6000, nudge]].map(([t, f]) => setTimeout(() => missing() ? f() : look(), t)); }
export function start() { if (!root.dataset.app) return; watch(); addEventListener('resize', () => innerWidth === wide ? look() : watch()); addEventListener('focusout', () => setTimeout(() => { if (scrollY && !document.activeElement?.matches('input')) scrollTo(0, 0); }, 300)); document.addEventListener('visibilitychange', () => { if (!document.hidden) watch(); }); }
