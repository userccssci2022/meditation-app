// Jointed figure used for every movement illustration.
// Angles are world-space degrees: 0 = up, 90 = right (the way a side-view figure faces), 180 = down.
// N = near side / the figure's right in a front view (viewer's left). F = the other side. Seen from the back, N is the figure's left.
// One-sided exercises are authored for the right side, the one the exercise's cue names; the left side is the mirror image.
import { POSES } from './data/poses.js';

export const VB = { w: 320, h: 260 };
const G = 238; // ground line
const L = { lo: 27, up: 29, nk: 11, hd: 12, ua: 31, fa: 27, ha: 9, th: 46, sh: 44, ft: 18 };
const R = Math.PI / 180;
const dir = (a, l = 1) => [Math.sin(a * R) * l, -Math.cos(a * R) * l];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
const ang = (p, q) => Math.atan2(q[0] - p[0], -(q[1] - p[1])) / R;
const near = (a, ref) => { while (a - ref > 180) a -= 360; while (a - ref < -180) a += 360; return a; };

const SOFT = 1.2;
function ik(root, target, l1, l2, bend) {
  const dx = target[0] - root[0], dy = target[1] - root[1];
  let d = Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.5);
  const far = l1 + l2 - 0.2 - SOFT; if (d > far) d = far + SOFT * (1 - Math.exp((far - d) / SOFT)); // a limb straightens gently: a hard stop here snaps the elbow or the knee
  const base = Math.atan2(dx, -dy) / R;
  const a = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) / R;
  const a1 = base + bend * a, k = add(root, dir(a1, l1)), e = add(root, dir(base, d));
  return [a1, ang(k, e)];
}

const isIK = (x) => x && !Array.isArray(x);
const DEF = { lo: 0, up: 0, nk: 8, hd: 0, turn: 0, dip: 0, shr: 0, sw: 1, aN: [180, 176, 174], aF: [180, 176, 174], lN: [180, 180, 90], lF: [180, 180, 90], s: {} };

// Solve a pose into joint positions. at = [joint, x, y?]; without y the figure is set down on the ground line.
function solve(p0, view) {
  const p = { ...DEF, ...p0 }, s = p.s || {}, front = view !== 'side';
  const J = {};
  const build = (pel) => {
    J.pel = pel;
    J.mid = add(pel, dir(p.lo, L.lo * (s.lo || 1)));
    J.nb = add(J.mid, dir(p.up, L.up * (s.up || 1)));
    J.nk = add(J.nb, dir(p.nk, L.nk));
    J.hd = add(J.nk, dir(p.hd, L.hd));
    const sw = front ? 17.5 * p.sw : 2, hw = front ? 9.5 : 0, u = dir(p.up), q = dir(p.lo);
    const sb = add(J.nb, [-u[0] * (front ? 5 : 6), -u[1] * (front ? 5 : 6)]);
    const px = [-u[1], u[0]], hx = [-q[1], q[0]]; // screen-right normal of an upright trunk
    const shN = p.shrN ?? p.shr, shF = p.shrF ?? p.shr;
    if (front) { J.shoN = [sb[0] - px[0] * sw + u[0] * shN, sb[1] - px[1] * sw + u[1] * shN]; J.shoF = [sb[0] + px[0] * sw + u[0] * shF, sb[1] + px[1] * sw + u[1] * shF]; }
    else { const f = (p.pro || 0); J.shoN = add(sb, [px[0] * f + u[0] * p.shr, px[1] * f + u[1] * p.shr]); J.shoF = add(sb, [px[0] * (f + 1) + u[0] * p.shr, px[1] * (f + 1) + u[1] * p.shr]); }
    J.hipN = [pel[0] - hx[0] * hw, pel[1] - hx[1] * hw]; J.hipF = [pel[0] + hx[0] * hw, pel[1] + hx[1] * hw];
    for (const k of (isIK(p.lN) && String(p.lN.to).endsWith('F') ? ['F', 'N'] : ['N', 'F'])) {
      let l = p['l' + k];
      if (isIK(l)) { const T = target(l); const [a, b] = ik(J['hip' + k], T, L.th * (s['th' + k] || 1), L.sh * (s['sh' + k] || 1), l.b); l = [a, b, l.f ?? 90]; }
      J['A_l' + k] = l;
      J['kne' + k] = add(J['hip' + k], dir(l[0], L.th * (s['th' + k] || 1)));
      J['ank' + k] = add(J['kne' + k], dir(l[1], L.sh * (s['sh' + k] || 1)));
      J['toe' + k] = add(J['ank' + k], dir(l[2], L.ft * (s['ft' + k] || (front ? 0.62 : 1))));
    }
    for (const k of ['N', 'F']) {
      let a = p['a' + k];
      if (isIK(a)) { const T = target(a); const [x, y] = ik(J['sho' + k], T, L.ua * (s['ua' + k] || 1), L.fa * (s['fa' + k] || 1), a.b); a = [x, y, a.h ?? y]; }
      J['A_a' + k] = a;
      J['elb' + k] = add(J['sho' + k], dir(a[0], L.ua * (s['ua' + k] || 1)));
      J['wri' + k] = add(J['elb' + k], dir(a[1], L.fa * (s['fa' + k] || 1)));
      J['han' + k] = add(J['wri' + k], dir(a[2], L.ha * (s['ha' + k] || 1)));
    }
  };
  const target = (l) => typeof l.to === 'string' ? add(J[l.to], l.off || [0, 0]) : l.to;
  build([160, 150]);
  const [j, x, y] = p.at || ['ankF', 160];
  let dx = x - J[j][0], dy;
  if (y !== undefined) dy = y - J[j][1];
  else {
    const lows = [J.pel[1] + 12, J.nb[1] + 9, J.mid[1] + 11, J.hd[1] + 12, J.kneN[1] + 7.5, J.kneF[1] + 7.5, J.ankN[1] + 5.5, J.ankF[1] + 5.5, J.toeN[1] + 3, J.toeF[1] + 3, J.elbN[1] + 4.5, J.elbF[1] + 4.5, J.wriN[1] + 3, J.wriF[1] + 3];
    dy = G - Math.max(...lows);
  }
  build([160 + dx, 150 + dy]);
  J.turn = p.turn; J.p = p;
  return J;
}

function blend(a0, b0, t, view, A, B, short) { // short: turn joints the short way, for two poses that are close together
  const a = { ...DEF, ...a0 }, b = { ...DEF, ...b0 }, o = { s: {} };
  for (const k of ['lo', 'up', 'nk', 'hd', 'turn', 'dip', 'shr', 'sw']) o[k] = lerp(a[k], b[k], t);
  if (a.bel !== undefined) o.bel = lerp(a.bel, b.bel, t);
  if (a.pro || b.pro) o.pro = lerp(a.pro || 0, b.pro || 0, t);
  for (const k of ['shrN', 'shrF']) if (a[k] !== undefined || b[k] !== undefined) o[k] = lerp(a[k] ?? a.shr, b[k] ?? b.shr, t);
  for (const k of new Set([...Object.keys(a.s), ...Object.keys(b.s)])) o.s[k] = lerp(a.s[k] ?? (k.startsWith('ft') && view !== 'side' ? .62 : 1), b.s[k] ?? (k.startsWith('ft') && view !== 'side' ? .62 : 1), t);
  for (const k of ['aN', 'aF', 'lN', 'lF']) {
    if (isIK(a[k]) && isIK(b[k]) && a[k].b === b[k].b) {
      const same = typeof a[k].to === 'string' && a[k].to === b[k].to;
      const ta = pos(A, a[k]), tb = pos(B, b[k]);
      o[k] = same ? { ...a[k], off: mix(a[k].off || [0, 0], b[k].off || [0, 0], t) } : { to: mix(ta, tb, t), b: a[k].b };
      const key = k[0] === 'a' ? 'h' : 'f'; if (a[k][key] !== undefined && b[k][key] !== undefined) o[k][key] = lerp(a[k][key], b[k][key], t);
    } else o[k] = [0, 1, 2].map((i) => { const x = A['A_' + k][i]; return lerp(x, (short || isIK(b[k]) || isIK(a[k])) ? near(B['A_' + k][i], x) : B['A_' + k][i], t); });
  }
  const j = (b.at || ['ankF', 160])[0], anchor = (a.at || ['ankF'])[0] === j ? j : j;
  const yFixed = (a.at || [])[2] !== undefined || (b.at || [])[2] !== undefined;
  const q = mix(A[anchor], B[anchor], t);
  o.at = yFixed ? [anchor, ...q] : [anchor, q[0]];
  return o;
}
const pos = (J, l) => typeof l.to === 'string' ? add(J[l.to], l.off || [0, 0]) : l.to;

// The joints at k along a pose list. A pose in the middle is passed on a curve, so nothing changes speed or direction all at once there.
function along(S, Js, k, view) {
  const n = Js.length - 1; if (n < 1) return Js[0];
  k = Math.min(Math.max(0, k), n); const at = (x) => { const i = Math.min(Math.floor(x), n - 1), t = x - i; return t < 1e-4 ? [S.p[i], Js[i]] : t > 1 - 1e-4 ? [S.p[i + 1], Js[i + 1]] : solved(blend(S.p[i], S.p[i + 1], t, view, Js[i], Js[i + 1])); };
  const solved = (p) => [p, solve(p, view)], w = S.loop ? .5 : .2, i = Math.round(k), u = (k - i + w) / (2 * w);
  if ((S.flow && !S.loop) || (!S.loop && (i === 0 || i === n)) || u <= 0 || u >= 1) return at(k)[1]; // other flows come to rest at every pose
  const wrap = (x) => x < 0 ? x + n : x > n ? x - n : x, [p, P] = at(wrap(i - w * (1 - u))), [q, Q] = at(wrap(i + w * u));
  return solve(blend(p, q, u, view, P, Q, true), view);
}

// ---- drawing -------------------------------------------------------------
const f1 = (n) => n.toFixed(2); // a tenth of a unit is half a pixel on a phone: in a slow movement every point then jumps by itself and the figure trembles
// centreline through joints with softened corners; each sample carries u (0..bones)
function line(pts, soft = 8) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const d0 = i > 0 ? Math.min(soft, len * .4) / len : 0, d1 = i < pts.length - 2 ? 1 - Math.min(soft, len * .4) / len : 1;
    for (let k = 0; k <= 7; k++) { const t = lerp(d0, d1, k / 7); out.push([...mix(a, b, t), i + t]); }
    if (i < pts.length - 2) {
      const c = pts[i + 2], l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, e = mix(b, c, Math.min(soft, l2 * .4) / l2), s = out[out.length - 1];
      for (let k = 1; k < 5; k++) { const t = k / 5, m1 = mix(s, b, t), m2 = mix(b, e, t); out.push([...mix(m1, m2, t), i + lerp(d1, 1 + Math.min(soft, l2 * .4) / l2, t)]); }
    }
  }
  return out;
}
const width = (prof, u) => {
  for (let i = 0; i < prof.length - 1; i++) if (u <= prof[i + 1][0]) { let t = Math.max(0, (u - prof[i][0]) / (prof[i + 1][0] - prof[i][0])); t = t * t * (3 - 2 * t); return lerp(prof[i][1], prof[i + 1][1], t); }
  return prof[prof.length - 1][1];
};
// The part of a centreline between two values of u, cut exactly there, so that its ends do not hop from sample to sample as a limb changes length.
const cut = (cl, from, to) => {
  const out = [], end = (a, b, u) => { const t = (u - a[2]) / (b[2] - a[2]); return [...mix(a, b, t), u]; };
  cl.forEach((q, i) => { const p = cl[i - 1]; if (p && p[2] < from && q[2] > from) out.push(end(p, q, from)); if (q[2] >= from && q[2] <= to) out.push(q); if (p && p[2] < to && q[2] > to) out.push(end(p, q, to)); });
  return out;
};
// Offset outline with rounded ends. opts: from/to (u range), k (width scale), side/shift (push across the limb, for shading and muscle areas)
function tube(cl, prof, o = {}) {
  const { from = -1, to = 99, k = 1, shift = 0, taper = false } = o;
  const c = cut(cl, from, to); if (c.length < 2) return '';
  const n = c.length, run = [0]; for (let i = 1; i < n; i++) run.push(run[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
  const Lp = [], Rp = [], W = [], C = [];
  for (let i = 0; i < n; i++) {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
    const w0 = width(prof, c[i][2]); let w = w0 * k; if (taper) w *= Math.sqrt(Math.max(.05, Math.sin(Math.PI * lerp(.07, .93, run[i] / (run[n - 1] || 1)))));
    const x = c[i][0] + nx * w0 * shift, y = c[i][1] + ny * w0 * shift;
    C.push([x, y]); W.push(w); Lp.push([x + nx * w, y + ny * w]); Rp.push([x - nx * w, y - ny * w]);
  }
  const smooth = (P) => { let d = ''; for (let i = 1; i < P.length - 1; i++) { const m = mix(P[i], P[i + 1], .5); d += `Q${f1(P[i][0])} ${f1(P[i][1])} ${f1(m[0])} ${f1(m[1])}`; } const e = P[P.length - 1]; return d + `L${f1(e[0])} ${f1(e[1])}`; };
  const e = Rp[n - 1], z = Lp[0];
  return `M${f1(z[0])} ${f1(z[1])}${smooth(Lp)}A${f1(W[n - 1])} ${f1(W[n - 1])} 0 0 1 ${f1(e[0])} ${f1(e[1])}${smooth(Rp.slice().reverse())}A${f1(W[0])} ${f1(W[0])} 0 0 1 ${f1(z[0])} ${f1(z[1])}Z`;
}
const ell = (c, rx, ry, a) => { const p = dir(a, ry), q = [c[0] - p[0], c[1] - p[1]], r = add(c, p); return `M${f1(r[0])} ${f1(r[1])}A${f1(rx)} ${f1(ry)} ${f1(a)} 1 1 ${f1(q[0])} ${f1(q[1])}A${f1(rx)} ${f1(ry)} ${f1(a)} 1 1 ${f1(r[0])} ${f1(r[1])}Z`; };

const P = {
  leg: [[0, 11.6], [.3, 11], [.85, 7.4], [1.05, 7], [1.32, 7.3], [1.85, 4.3], [2, 4.2]],
  arm: [[0, 6.4], [.35, 5.9], [.9, 4.5], [1.25, 4.6], [1.85, 3.2], [2, 3.1]],
  hand: [[0, 3.2], [.55, 3.9], [1, 2.7]],
  foot: [[0, 4.7], [.5, 4.4], [1, 3.1]],
  torS: [[0, 13.4], [.35, 12.4], [.95, 10.6], [1.5, 13], [2, 8.2]],
  torF: [[0, 17], [.3, 16.6], [.95, 13], [1.55, 17], [2, 13]],
  sho: [[0, 6.6], [1, 8], [2, 6.6]],
  neck: [[0, 5.6], [1, 5]]
};

function parts(J, view, spec) {
  const side = view === 'side', o = [];
  const legC = {}, armC = {};
  for (const k of ['N', 'F']) { legC[k] = line([J['hip' + k], J['kne' + k], J['ank' + k]], 7); armC[k] = line([J['sho' + k], J['elb' + k], J['wri' + k]], 5); }
  const spine = line([J.pel, J.mid, J.nb], 17), tp = side ? P.torS : P.torF;
  const add1 = (cls, d) => o.push([cls, d]);
  const leg = (k) => {
    const far = side && k === 'F' ? ' far' : '';
    const fa = J['A_l' + k][2], heel = add(J['ank' + k], dir(fa, side ? -4.5 : -1)), fc = line([heel, J['toe' + k]]);
    add1('skin' + far, tube(line([mix(J['kne' + k], J['ank' + k], .75), J['ank' + k]]), [[0, 4.1], [1, 3.9]]) + tube(fc, P.foot));
    add1('leg' + far, tube(legC[k], P.leg, { to: 1.77 }));
    add1('shade', tube(legC[k], P.leg, { to: 1.77, k: .42, shift: side ? -.5 : (k === 'N' ? -.5 : .5) }));
    glow('l' + k, legC[k], P.leg);
  };
  const arm = (k) => {
    const far = side && k === 'F' ? ' far' : '';
    add1('skin' + far, tube(armC[k], P.arm) + tube(line([J['wri' + k], J['han' + k]]), P.hand));
    add1('shade', tube(armC[k], P.arm, { from: .3, k: .4, shift: side ? -.5 : (k === 'N' ? -.45 : .45) }));
    add1('top' + far, tube(armC[k], P.arm, { to: .37, k: 1.17 }));
    glow('a' + k, armC[k], P.arm);
  };
  const glow = (key, cl, prof) => { for (const m of spec.m || []) if (m[0] === key) glowAt(cl, prof, m); };
  const glowAt = (cl, prof, [, from, to, shift = 0, k = .5, swell = 0]) => [1, .68, .38].forEach((q) => add1('glow', tube(cl, prof, { from, to, k: k * q * (1 + swell * (J.p.bel || 0)), shift, taper: true })));
  const torso = () => {
    const u = dir(J.p.up);
    if (!side) add1('skin', tube(line([J.nb, J.nk, J.hd]), [[0, 6.6], [.6, 5.2], [2, 5]]));
    if (!side) add1('top', tube(line([J.shoN, add(J.nb, [-u[0] * 2, -u[1] * 2]), J.shoF], 10), P.sho));
    add1('leg', tube(spine, tp, { to: .36, k: 1.0 }));
    add1('top', tube(spine, tp, { from: .16 }));
    if (J.p.bel !== undefined) add1('top', tube(spine, tp, { from: .3, to: 1.35, k: .6, shift: -.28 - .72 * J.p.bel, taper: true })); // the belly, on the front of a side view
    add1('shade', tube(spine, tp, { from: .22, to: 1.72, k: .24, shift: side ? .72 : -.74 }));
    glow('t', spine, tp);
    if (!side) glow('s', line([J.shoN, add(J.nb, [-u[0] * 2, -u[1] * 2]), J.shoF], 10), P.sho);
  };
  const neckHead = () => {
    const h = dir(J.p.hd), fwd = [-h[1], h[0]], c = J.hd, back = view === 'back', t = back ? 0 : J.turn + (side ? 1 : 0), dip = side || back ? 0 : J.p.dip; // dip: chin lowered, 0..1
    const nl = line([add(J.nb, dir(J.p.up, -3)), J.nk, add(J.hd, dir(J.p.hd, -4))], 5);
    if (side || back) add1('skin', tube(nl, P.neck.map(([u, w]) => [u * 2, w])));
    glow('n', nl, [[0, 6.2], [2, 5]]);
    const bun = add(c, [h[0] * (side ? 7 : 14 - dip * 3) - fwd[0] * t * (side ? 12.5 : 7), h[1] * (side ? 7 : 14 - dip * 3) - fwd[1] * t * (side ? 12.5 : 7)]);
    add1('hair', ell(bun, 5.2, 5.2, 0));
    const head = (cls, dx, dy, rx, ry) => add1(cls, ell(add(c, [fwd[0] * dx + h[0] * dy, fwd[1] * dx + h[1] * dy]), rx, ry, J.p.hd));
    if (back) { head('hair', 0, -.4, 10.9, 12.4); return; }
    head('hair', -t * 1.4, 1.4, 10.8, 12);
    if (side) {
      const q = (x, y) => { const p = add(c, [fwd[0] * x + h[0] * y, fwd[1] * x + h[1] * y]); return `${f1(p[0])} ${f1(p[1])}`; };
      add1('skin', `M${q(1.5, 9.6)}C${q(6.5, 9.4)} ${q(9.3, 6)} ${q(9.4, 2)}L${q(11.6, -1.6)}C${q(11.6, -2.8)} ${q(10, -2.6)} ${q(9.8, -3.2)}C${q(10.2, -6)} ${q(9.6, -9.6)} ${q(6.6, -10.4)}C${q(2, -11.2)} ${q(-4, -8.6)} ${q(-4, -3)}C${q(-3.4, 1.2)} ${q(-1.6, 4.4)} ${q(1.5, 9.6)}Z`);
      add1('ear', ell(add(c, [fwd[0] * -2.4 + h[0] * -1.6, fwd[1] * -2.4 + h[1] * -1.6]), 1.9, 2.8, J.p.hd));
    } else { head('skin', t * 4.2, -1.6 - dip * 3.4, 9.2 - Math.abs(t) * 1.3, 10.4 - dip * 1.6); }
  };
  const draw = { aN: () => arm('N'), aF: () => arm('F'), lN: () => leg('N'), lF: () => leg('F'), t: torso, h: neckHead };
  const z = (spec.z || (side ? 'aF lF h t lN aN' : view === 'back' ? 'aF aN h lF lN t' : 'lF lN t h aF aN')).split(' ');
  z.forEach((k) => draw[k]());
  return o;
}

// ---- props ---------------------------------------------------------------
function props(list, J) {
  return (list || []).map((q) => {
    const [n, x, y] = q;
    if (n === 'chair') return `<g class="prop"><path d="M${x - 21} 130V${G}M${x + 27} 193V${G}M${x - 21} 146H${x - 21}" class="pl"/><rect x="${x - 25}" y="189" width="56" height="6.5" rx="3"/><rect x="${x - 25}" y="124" width="7" height="42" rx="3.5"/></g>`;
    if (n === 'stool') return `<g class="prop"><path d="M${x - 22} 193L${x - 27} ${G}M${x + 22} 193L${x + 27} ${G}" class="pl"/><rect x="${x - 29}" y="189" width="58" height="6.5" rx="3"/></g>`;
    if (n === 'wall') { const w = x || Math.max(J.hanN[0], J.hanF[0], J.wriN[0] + 3) + 1; return `<g class="prop"><rect x="${f1(w)}" y="18" width="9" height="${G - 18}" rx="2"/></g>`; }
    if (n === 'wallx') return `<g class="prop"><rect x="${x}" y="18" width="9" height="${G - 18}" rx="2"/></g>`;
    if (n === 'behind') return `<g class="prop far"><rect x="${x}" y="8" width="${y}" height="${G - 8}" rx="2"/><path d="M${x} ${G - 5}h${y}"/></g>`; // a wall on the figure's far side
    if (n === 'counter') return `<g class="prop"><rect x="${x + 5}" y="${y}" width="34" height="${G - y}" rx="2"/><rect x="${x}" y="${y}" width="44" height="7" rx="3"/></g>`;
    if (n === 'step') return `<g class="prop"><rect x="${x}" y="${y}" width="52" height="${G - y}" rx="3"/></g>`;
    if (n === 'cushion') return `<g class="prop"><rect x="${x}" y="${y}" width="${q[3] || 40}" height="${q[4] || 12}" rx="${(q[4] || 12) / 2}"/></g>`;
    if (n === 'topmat') return `<rect class="mat" x="6" y="${x || 62}" width="308" height="${y || 128}" rx="9"/>`;
    return '';
  }).join('');
}
const strapPath = (J, s) => { const a = J[s[0]], b = J[s[1]]; const m = mix(a, b, .5); return `M${f1(a[0])} ${f1(a[1])}Q${f1(m[0])} ${f1(m[1] + 3)} ${f1(b[0])} ${f1(b[1])}`; };

const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const sine = (t) => .5 - .5 * Math.cos(Math.PI * t);

export class Figure {
  /** el: container; id: exercise id; opts.mirror for the left side */
  constructor(el, id, { mirror = false, at = null } = {}) {
    this.el = el; this.id = id; this.spec = POSES[id]; this.view = this.spec.v || 'side';
    this.J = this.spec.p.map((p) => solve(p, this.view));
    this.raf = 0; this.mode = 'demo'; this.t = 0; this.cx = 160; this.sw = 128;
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('viewBox', this.spec.vb || this.box()); this.svg.setAttribute('class', 'fig'); this.svg.setAttribute('aria-hidden', 'true'); this.svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
    el.replaceChildren(this.svg);
    this.setMirror(mirror);
    this.frame(at ?? this.spec.p.length - 1);
  }
  // Frame the figure: the union of every pose and its props, padded, at a constant 4:3.
  box() {
    let x0 = 999, x1 = -999, y0 = 999;
    for (const J of this.J) for (const k of ['pel', 'nb', 'hd', 'kneN', 'kneF', 'toeN', 'toeF', 'ankN', 'ankF', 'elbN', 'elbF', 'hanN', 'hanF']) { const m = k === 'hd' ? 20 : 12; x0 = Math.min(x0, J[k][0] - m); x1 = Math.max(x1, J[k][0] + m); y0 = Math.min(y0, J[k][1] - (k === 'hd' ? 26 : 10)); }
    for (const [n, x, y] of this.spec.props || []) { if (n === 'chair') { x0 = Math.min(x0, x - 28); y0 = Math.min(y0, 118); } if (n === 'behind') { x0 = Math.min(x0, x); x1 = Math.max(x1, x + y); } if (n === 'counter') x1 = Math.max(x1, x + 46); if (n.startsWith('wall')) { x1 += 12; y0 = Math.min(y0, 60); } }
    const y1 = 252, w = Math.max(x1 - x0 + 16, (y1 - y0 + 8) * 4 / 3, 196), h = w * .75;
    this.cx = (x0 + x1) / 2; this.sw = Math.min(w * .47, (x1 - x0) / 2 + 26); const lift = Math.max(0, h - (y1 - y0)) * .3;
    return `${f1((x0 + x1 - w) / 2)} ${f1(y1 - h + 2 + lift)} ${f1(w)} ${f1(h)}`;
  }
  setMirror(m) { this.svg.style.transform = m ? 'scaleX(-1)' : ''; }
  // k: 0..n-1 position along the pose list
  frame(k) {
    const S = this.spec, J = along(S, this.J, k, this.view);
    const list = parts(J, this.view, S);
    if (!this.paths || this.paths.length !== list.length) {
      const top = (S.props || []).some((p) => p[0] === 'topmat');
      this.svg.innerHTML = (top ? '' : `<ellipse class="fshadow" cx="${f1(this.cx)}" cy="${G + 1}" rx="${f1(this.sw)}" ry="6"/>`) + props(S.props, this.J[this.J.length - 1]) + list.map(([c]) => `<path class="f-${c.replace(' ', ' f-')}"/>`).join('') + (S.strap ? '<path class="strap"/>' : '');
      this.paths = [...this.svg.querySelectorAll('path[class^="f-"]')]; this.strapEl = this.svg.querySelector('.strap');
    }
    list.forEach(([, d], q) => this.paths[q].setAttribute('d', d));
    if (this.strapEl) this.strapEl.setAttribute('d', strapPath(J, S.strap));
    this.k = k;
  }
  // t seconds into the current mode → pose position. demo: move in, hold, return. hold: settle (from wherever the figure is) and breathe. flow: keep cycling.
  posAt(t, mode, from = 0) {
    const S = this.spec, n = this.J.length - 1, per = S.per || 3.2;
    if (n < 1) return 0;
    if (S.loop) return (t / per) % n; // a circle: the last pose is the first one again
    if (S.flow) {
      const c = (t / per) % (2 * n); const x = c > n ? 2 * n - c : c; const i = Math.min(n - 1, Math.floor(x)); return i + sine(x - i);
    }
    if (mode === 'hold') { const x = Math.min(1, t / 2.4); return lerp(from, n, ease(x)) - .035 * (1 - Math.cos(Math.max(0, t - 2.4) * .9)) * .5; }
    const go = 2.2 + .7 * (n - 1), c = t % (2 * go + 3.3); // rest at the start, move in, hold, return
    if (c < 1.1) return 0; if (c < 1.1 + go) return n * ease((c - 1.1) / go); if (c < 3.3 + go) return n; return n * (1 - ease((c - 3.3 - go) / go));
  }
  // on: carry on from where the figure is, instead of starting again
  // Movement that goes on for minutes is drawn 30 times a second, because 60 costs about a quarter more power. Only the short way into a hold gets 60.
  play(mode = 'demo', { fps = 36, on = false } = {}) {
    this.stop(); const from = on ? Math.min(this.k, this.J.length - 1) : 0, t0 = performance.now() - (on && mode === 'demo' && this.mode === 'demo' ? this.t * 1000 : 0); this.mode = mode; let last = 0; const gap = 1000 / fps - 2;
    const loop = (now) => { this.raf = requestAnimationFrame(loop); if (now - last < (mode === 'hold' && now - t0 > 2600 ? 80 : gap)) return; last = now; this.t = Math.max(0, now - t0) / 1000; this.frame(this.posAt(this.t, mode, from)); };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
}
export const lastPose = (id) => POSES[id].p.length - 1;
/** Joint positions at k along an exercise's pose list, without drawing anything (tests/figure.test.mjs). */
export function jointsAt(id, k) {
  const S = POSES[id], view = S.v || 'side'; return along(S, S.p.map((p) => solve(p, view)), k, view);
}
