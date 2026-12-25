// Picks one session from how you feel, how long you have, the hour, and what you have done lately. Everything stays on the device.
import { EX, ROUTINES, AREAS } from './data/exercises.js';
import { MEDITATIONS } from './data/sessions.js';
export const NEEDS = [['tight', 'Tight'], ['stressed', 'Stressed'], ['tired', 'Tired'], ['restless', 'Restless']], TIMES = [3, 5, 10, 15, 20, 30];

// minutes per stage for each length: [stretch, breathe, sit]
const SHARE = {
  tight: { 3: [3, 0, 0], 5: [5, 0, 0], 10: [8, 2, 0], 15: [10, 2, 3], 20: [13, 3, 4], 30: [18, 4, 8] },
  stressed: { 3: [0, 3, 0], 5: [0, 2, 3], 10: [0, 3, 7], 15: [4, 3, 8], 20: [6, 4, 10], 30: [10, 5, 15] },
  tired: { 3: [3, 0, 0], 5: [5, 0, 0], 10: [7, 3, 0], 15: [8, 2, 5], 20: [10, 3, 7], 30: [15, 4, 11] },
  late: { 3: [0, 3, 0], 5: [0, 0, 5], 10: [5, 0, 5], 15: [6, 3, 6], 20: [8, 3, 9], 30: [10, 5, 15] },
  restless: { 3: [3, 0, 0], 5: [3, 2, 0], 10: [5, 2, 3], 15: [7, 3, 5], 20: [8, 4, 8], 30: [12, 5, 13] }
};
const MOVE = { tight: ['neck', 'back', 'hips', 'hamstrings', 'calves', 'full'], stressed: ['neck', 'back', 'hips'], tired: ['morning', 'desk', 'back'], late: ['sleep', 'back', 'hips'], restless: ['full', 'hips', 'morning', 'hamstrings', 'calves'] };
const SIT = { tight: ['body', 'mindful'], stressed: ['stress', 'body', 'mindful', 'kindness'], tired: ['mindful', 'body'], late: ['evening', 'body'], restless: ['mindful', 'walk', 'stress', 'body'] };
const BREATH = { tight: 'gentle', stressed: 'extended', tired: 'equal', late: 'extended', restless: 'gentle' };
const MIX = { tight: { stream: .3, pads: .2 }, stressed: { rain: .35, brown: .15 }, tired: { forest: .4, stream: .2 }, late: { night: .3, pads: .2 }, restless: { ocean: .4, wind: .15 } };
const NAME = { tight: 'Loosen and settle', stressed: 'Slow it down', tired: 'Easy does it', late: 'Before you sleep', restless: 'Move, then sit' };
const WHY = { tight: 'Slow stretching, with nothing forced.', stressed: 'Long breaths out first. The rest can follow.', tired: 'Gentle movement, to wake up without a rush.', late: 'Low and slow, close to the floor.', restless: 'Moving first makes it easier to be still.' };
const BODY = { neck: 'neck and shoulders have', spine: 'back has', hips: 'hips have', legs: 'thighs have', calves: 'calves have', whole: '' };
const DAY = 864e5;

/** The areas a list of moves works on, most time first. */
export function areasOf(items) { const t = {}; for (const i of items || []) { const e = EX[i.ex || i]; if (e) t[e.area] = (t[e.area] || 0) + (i.sec || e.d) * e.sides; } return Object.entries(t).sort((a, b) => b[1] - a[1]).map((x) => x[0]); }
const mainArea = (id) => ({ full: 'whole', morning: 'whole', sleep: 'spine', desk: 'neck' })[id] || areasOf(ROUTINES.find((r) => r.id === id).items)[0];
/** Days since each area was last stretched and each kind of sitting was last done. A routine's second area counts for less. Older entries only have a name to go by. */
export function lately(hist, now) {
  const area = {}, kind = {}, used = {}, d = (h) => Math.max(0, (now - h.t) / DAY), put = (o, k, v) => { o[k] = Math.min(o[k] ?? 99, v); };
  for (const h of hist) { const r = ROUTINES.find((x) => x.name === h.name), a = h.areas || (r ? areasOf(r.items) : []); (h.routines || (r ? [r.id] : [])).forEach((k) => put(used, k, d(h))); a.slice(0, 2).forEach((k, i) => put(area, k, d(h) + i * 4)); const ks = h.kinds || Object.keys(MEDITATIONS).filter((k) => MEDITATIONS[k].name === h.name); ks.forEach((k) => put(kind, k, d(h))); }
  return { area, kind, used };
}
const partsOf = (h) => [...(h.routines || []).map((x) => 'r:' + x), ...(h.kinds || []).map((x) => 's:' + x)];
/** How each routine and kind of sitting has left you feeling in the last three months, -1 to 1. One answer counts for half, so a single bad day decides little. */
export function feelings(hist, now) {
  const t = {}, out = {}; for (const h of hist) if ([-1, 0, 1].includes(h.felt) && now - h.t < 90 * DAY) for (const k of partsOf(h)) { t[k] ||= [0, 1]; t[k][0] += h.felt; t[k][1]++; }
  for (const k in t) out[k] = t[k][0] / t[k][1]; return out;
}
/** What you have mostly felt better after in those three months: at least three answers, and better at least half the time. A long record counts for more than a short one. */
export function helped(hist, now) {
  const t = {}, share = (x) => (x.good + 1) / (x.n + 2); for (const h of hist) if ([-1, 0, 1].includes(h.felt) && now - h.t < 90 * DAY) for (const k of partsOf(h)) { const x = (t[k] ||= { key: k, n: 0, good: 0 }); x.n++; if (h.felt === 1) x.good++; }
  return Object.values(t).filter((x) => x.n >= 3 && x.good * 2 >= x.n).sort((a, b) => share(b) - share(a) || b.n - a.n);
}
const LIKED = 3; // days of rest that a good feeling is worth: enough to tip a choice, never enough to repeat one session
export const isLate = (now) => { const h = new Date(now).getHours(); return h >= 20 || h < 5; };
/** What the hour alone suggests. */
export const byClock = (now) => { const h = new Date(now).getHours(); return isLate(now) ? 'late' : h < 11 ? 'tired' : h < 17 ? 'tight' : 'stressed'; };

export function suggest({ need = null, min = 10, hist = [], now = Date.now() } = {}) {
  let n = need || byClock(now); if (n === 'tired' && isLate(now)) n = 'late'; min = TIMES.reduce((a, t) => Math.abs(t - min) < Math.abs(a - min) ? t : a);
  const { area, kind, used } = lately(hist, now), felt = feelings(hist, now), glad = (k) => (felt[k] || 0) * LIKED, [m, b, s] = SHARE[n][min], cap = (v) => Math.min(14, v ?? 14), best = (l, f) => l.map((x, i) => [x, f(x) - i * .6]).sort((p, q) => q[1] - p[1])[0][0];
  const r = m && best(MOVE[n], (x) => cap(area[mainArea(x)]) - Math.max(0, 6 - cap(used[x])) * 5 + glad('r:' + x)), k = s && best(n === 'tired' && new Date(now).getHours() < 11 ? ['morning', ...SIT.tired] : SIT[n].filter((x) => !MEDITATIONS[x].walk || !isLate(now)), (x) => cap(kind[x]) + glad('s:' + x));
  const stages = [m && { t: 'stretch', min: m, routine: r }, b && { t: 'breath', min: b, pattern: BREATH[n] }, s && { t: 'sit', min: s, kind: k }].filter(Boolean); if (n === 'stressed' && m) stages.unshift(...stages.splice(1, 1)); // breathe first
  const a = r && mainArea(r), rested = a && BODY[a] && Object.keys(area).length >= 2 && cap(area[a]) >= 6 && AREAS.every(([x]) => x === 'whole' || cap(area[x]) <= cap(area[a]));
  return { id: `s-${n}-${min}-${r || ''}-${k || ''}`, name: k === 'walk' ? 'Move, then walk' : NAME[n], line: rested ? `Your ${BODY[a]} had the longest rest, so ${/s have|shoulders/.test(BODY[a]) ? 'they get' : 'it gets'} a turn.` : felt['r:' + r] >= .5 || felt['s:' + k] >= .5 ? 'You have felt better after sessions like this.' : k === 'walk' ? 'Some days it is easier to walk than to sit still.' : WHY[n], scene: s ? MEDITATIONS[k].scene : n === 'late' ? 'night' : n === 'stressed' ? 'pond' : n === 'restless' ? 'hills' : new Date(now).getHours() < 11 ? 'morning' : 'reeds', mix: MIX[n], stages, auto: true, sleep: n === 'late' };
}
