// node tests/figure.test.mjs — every movement, sampled all the way through: nothing goes through the floor, planted feet stay planted, limbs reach what they hold
import assert from 'node:assert'; import { EXERCISES, sideCue } from '../js/data/exercises.js'; import { POSES } from '../js/data/poses.js'; import { jointsAt } from '../js/figure.js';
let bad = 0; const test = (n, f) => { try { f(); console.log('ok  ', n); } catch (e) { bad++; console.log('FAIL', n, '\n    ', e.message.split('\n').slice(0, 12).join('\n     ')); } };
const FLOOR = 238, STEP = .05, R = { pel: 12, mid: 10, nb: 8, hd: 11, kneN: 7, kneF: 7, ankN: 5, ankF: 5, toeN: 3, toeF: 3, elbN: 4, elbF: 4, wriN: 3, wriF: 3, hanN: 2, hanF: 2 }; // body half-widths
const top = (id) => (POSES[id].props || []).some((p) => p[0] === 'topmat'), gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const walk = (id) => { const n = POSES[id].p.length - 1, out = []; for (let i = 0; i <= Math.round(n / STEP); i++) out.push([+(i * STEP).toFixed(2), jointsAt(id, i * STEP)]); return out; };
const all = (f) => { const errs = []; for (const e of EXERCISES) f(e.id, (m) => errs.push(`${e.id}: ${m}`), e); assert.equal(errs.length, 0, '\n' + errs.join('\n')); };

test('nothing goes through the floor', () => all((id, err) => {
  if (top(id)) return; const front = POSES[id].v, worst = {}; // in a front view the toes point at the viewer, so they are drawn lower than the heel
  for (const [k, J] of walk(id)) for (const j in R) { const d = J[j][1] + R[j] - FLOOR; if (d > (front && j.startsWith('toe') ? 8 : 4) && d > (worst[j]?.[0] || 0)) worst[j] = [d, k]; }
  for (const j in worst) err(`${j} is ${worst[j][0].toFixed(1)} below the floor at ${worst[j][1]}`);
}));
test('something always rests on the floor', () => all((id, err) => { if (top(id)) return; for (const [k, J] of walk(id)) { const low = Math.max(...Object.keys(R).map((j) => J[j][1] + R[j])); if (low < FLOOR - 4) return err(`floats ${(FLOOR - low).toFixed(1)} above the floor at ${k}`); } }));
test('hands and feet reach the point they are given', () => all((id, err) => POSES[id].p.forEach((p, i) => { const J = jointsAt(id, i); for (const [k, end] of [['aN', 'wriN'], ['aF', 'wriF'], ['lN', 'ankN'], ['lF', 'ankF']]) if (Array.isArray(p[k]?.to)) { const d = gap(J[end], p[k].to); if (d > 2) err(`${end} is ${d.toFixed(1)} short of its target in pose ${i}`); } })));
test('no limb jumps or whirls round', () => all((id, err) => { let last; for (const [k, J] of walk(id)) { if (last) for (const j in R) if (gap(J[j], last[j]) > 14) return err(`${j} jumps ${gap(J[j], last[j]).toFixed(1)} at ${k}`); last = J; } }));
test('a circle ends where it began', () => all((id, err) => { if (!POSES[id].loop) return; const a = jointsAt(id, 0), b = jointsAt(id, POSES[id].p.length - 1); for (const j in R) if (gap(a[j], b[j]) > .01) err(j + ' does not come back'); }));
test('planted feet, knees and hands do not slide', () => { for (const [id, js] of Object.entries({ squat: ['ankN', 'ankF'], 'side-lunge': ['ankN', 'ankF'], 'hip-circles': ['ankN', 'ankF'], 'soleus-wall': ['ankN', 'ankF', 'wriN'], 'calf-wall': ['ankF', 'wriN'], 'ankle-rock': ['ankN'], bridge: ['ankN', 'ankF'], child: ['kneN', 'ankN'], puppy: ['kneN', 'ankN'], thread: ['kneN', 'ankN'], 'adductor-rock': ['kneN', 'ankN', 'wriN'], 'toe-kneel': ['kneN', 'ankN'], 'cat-cow': ['kneN', 'ankN', 'wriN'], 'down-dog': ['wriN', 'wriF'], doorway: ['ankF'] })) { const a = jointsAt(id, 0); for (const [k, J] of walk(id)) for (const j of js) assert(gap(a[j], J[j]) < 2.5, `${id}: ${j} slides ${gap(a[j], J[j]).toFixed(1)} at ${k}`); } });
test('one-sided moves name their side, the rest do not', () => { for (const e of EXERCISES) { assert.equal(e.sides === 2, !!e.cue, e.id); if (e.cue) { assert.match(sideCue(e, false), /right/i, e.id); assert.match(sideCue(e, true), /left/i, e.id); assert.doesNotMatch(sideCue(e, true), /right/i, e.id); } } });
test('the figure uses the side its cue names', () => { // in a front view the figure's right is on the viewer's left
  const last = (id) => jointsAt(id, POSES[id].p.length - 1), up = (J, k) => J['wri' + k][1] < J['sho' + k][1];
  for (const id of ['side-bend', 'outer-hip', 'lunge-reach']) assert(up(last(id), 'N') && !up(last(id), 'F'), id); assert(up(last('triceps'), 'F') || last('triceps').elbF[1] < last('triceps').shoF[1], 'triceps, seen from the back');
  let J = last('side-lunge'); assert(gap(J.hipN, J.ankN) < gap(J.hipF, J.ankF), 'the right knee bends'); J = last('supine-twist'); assert(J.kneN[1] > J.pel[1] + 15 && J.kneF[1] > J.pel[1] + 15, 'knees go to the right'); J = last('calf-wall'); assert(J.ankN[0] < J.ankF[0], 'the right foot is behind'); J = last('half-split'); assert(J.ankN[0] > J.kneF[0], 'the right leg is in front');
});
process.exit(bad ? 1 : 0);
