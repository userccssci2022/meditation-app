// What the lock screen and headphones show and can do: the session while one is open, otherwise whatever is playing from the Sound screen.
import * as A from './audio.js';
import * as Sleep from './sleep.js';
import { note } from './diary.js';
const m = 'mediaSession' in navigator ? navigator.mediaSession : null, ACTS = ['play', 'pause', 'stop', 'nexttrack', 'previoustrack'], DAY = 86400, WAIT = 10 * 60000;
let session = false, name = () => 'STILL', title = '', began = 0, kept = null, letGo = 0; // kept: a mix paused from the lock screen, ready to go on
const quietly = (f) => { try { f(); } catch {} }; // a browser may know the interface but not every action
/** acts: {play, pause, nexttrack, previoustrack, stop}. What is left out has no button. */
function show(t, acts) { if (t !== title) { title = t; quietly(() => { m.metadata = t ? new MediaMetadata({ title: t, artist: 'STILL', artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] }) : null; }); } for (const a of ACTS) quietly(() => m.setActionHandler(a, acts[a] ? () => { note('lock screen: ' + a); acts[a](); } : null)); }
function place(playing, position = 0, duration = Infinity) {
  m.playbackState = playing === null ? 'none' : playing ? 'playing' : 'paused'; if (playing === null) return quietly(() => m.setPositionState()); const put = (d) => m.setPositionState({ duration: d, position: Math.max(0, Math.min(position, d)), playbackRate: 1 });
  try { put(duration); } catch { quietly(() => put(DAY)); } // Safari does not take a length without an end
}
export function open(t, acts) { if (!m) return; session = true; drop(); show(t, acts); } // in this order: the session has the sound now, so a paused mix must not let it go
export const at = (playing, position, duration) => { if (m && session) place(playing, position, duration); };
export function close() { if (!m) return; session = false; mix(); }

const drop = () => { clearTimeout(letGo); if (kept) { kept = null; if (!session) A.sessionAudio(false); } };
/** iOS puts a silent web app to sleep after half a minute, and its Play button with it, so a paused mix stays awake for a while. */
const hold = () => { kept = A.currentMix(); A.sessionAudio(true); A.stopMix(1.2); clearTimeout(letGo); letGo = setTimeout(() => { drop(); mix(); }, WAIT); };
function mix() {
  if (!m || session) return; const on = A.playing(); if (on) drop(); else if (!kept) { began = 0; show('', {}); place(null); return; }
  if (on && !began) began = Date.now(); const s = Sleep.span();
  show(name(kept || A.currentMix()), { play: () => { if (kept && !session) { A.unlock(); A.setMix(kept, 1.5); } }, pause: () => { if (A.playing() && !session) hold(); }, stop: () => { if (session) return; A.stopMix(1.2); Sleep.takeBack(2); drop(); } });
  place(on, s ? s.position : (Date.now() - began) / 1000, s?.duration);
}
let t = 0; export function start(mixName) { name = mixName; for (const e of ['still:mix', 'still:quiet']) addEventListener(e, () => { clearTimeout(t); t = setTimeout(mix, 60); }); }
