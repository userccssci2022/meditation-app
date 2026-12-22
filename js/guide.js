// Breathing guides. Both take set(fullness 0..1, turn 0..1 or null, calm) and move the word with `word`.
const TAU = Math.PI * 2;
export const WORDS = { in: 'Breathe in', out: 'Breathe out', hold: 'Hold softly', rest: 'Rest empty', sip: 'A little more' };
const vars = (el) => { const s = getComputedStyle(el), g = (n) => s.getPropertyValue(n).trim(); return { w1: g('--w1'), w2: g('--w2'), w3: g('--w3'), w4: g('--w4'), sun: g('--sun'), sky: g('--bg') }; };

/** The tide: water rises on the breath in and draws back on the breath out, carrying a low sun that holds the words.
 *  Every part is painted once and then only moved, so a long session costs very little. */
export class Tide {
  constructor(el, word, { low = .74, high = .36, r = .115 } = {}) {
    Object.assign(this, { el, word, low, high, r, v: 0, vel: 0, turn: null }); el.innerHTML = `<div class="tide" aria-hidden="true"><canvas class="w1"></canvas><div class="disc"><canvas class="glow"></canvas><canvas class="sun"></canvas><svg viewBox="-50 -50 100 100"><circle r="48"/><circle class="arc" r="48" pathLength="100" stroke-dasharray="0 200"/></svg></div><canvas class="w2"></canvas><canvas class="w3"></canvas><canvas class="gl"></canvas><i class="hi"></i><i class="lo2"></i></div>`;
    const q = (c) => el.querySelector(c); this.w = [q('.w1'), q('.w2'), q('.w3')]; this.disc = q('.disc'); this.glow = q('.glow'); this.sun = q('.sun'); this.arc = q('.arc'); this.gl = q('.gl'); q('.hi').style.top = high * 100 + '%'; q('.lo2').style.top = low * 100 + '%'; this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(el); this.fit();
  }
  fit() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h || (w === this.W && h === this.H)) return; const back = (e) => { if (e.tagName !== 'IMG') return e; const cv = document.createElement('canvas'); cv.className = e.className; cv.style.cssText = e.style.cssText; e.replaceWith(cv); return cv; }; this.w = this.w.map(back); this.glow = back(this.glow); const d = Math.min(1.5, devicePixelRatio || 1), c = vars(this.el), size = (cv, a, b) => { cv.width = a * d; cv.height = b * d; cv.style.width = a + 'px'; cv.style.height = b + 'px'; const x = cv.getContext('2d'); x.scale(d, d); return x; }; this.W = w; this.H = h; const R = (this.R = Math.min(w * .205, h * this.r, 92)), A = (this.A = h * .008);
    const wave = (cv, n, top, cols, lines) => { const x = size(cv, w * 2, h), f = (p) => A * 1.6 + (Math.sin(p / w * TAU * n) + Math.sin(p / w * TAU * (n + 1) + 1.7) * .35) * A; const g = x.createLinearGradient(0, 0, 0, h * (1 - this.high)); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); x.fillStyle = g; x.beginPath(); x.moveTo(0, h); for (let p = 0; p <= w * 2 + 6; p += 6) x.lineTo(p, f(p)); x.lineTo(w * 2, h); x.fill(); if (lines) { x.strokeStyle = c.w1; for (let i = 0; i < 10; i++) { x.globalAlpha = .26 * (1 - i / 11); x.beginPath(); for (let p = 0; p <= w * 2 + 8; p += 8) x.lineTo(p, h * (.05 + i * i * .0062 + i * .02) + Math.sin(p / w * TAU * (1 + i % 3) + i * 1.7) * h * (.004 + i * .0008)); x.stroke(); } } cv.style.top = top + 'px'; };
    wave(this.w[0], 1, -R * .3 - A * 1.6, [c.w1, c.w1]); wave(this.w[1], 1, R * .16 - A * 1.6, [c.w1, c.w2]); wave(this.w[2], 1, h * .075 - A * 1.6, [c.w2, c.w4], true);
    const D = R * 7.2, gx = size(this.glow, D, D), g = gx.createRadialGradient(D / 2, D / 2, R * .7, D / 2, D / 2, D / 2); g.addColorStop(0, c.sun); g.addColorStop(.3, c.sun + '55'); g.addColorStop(1, c.sun + '00'); gx.fillStyle = g; gx.fillRect(0, 0, D, D); this.glow.style.cssText += `;left:${-D / 2}px;top:${-D / 2}px`;
    const sx = size(this.sun, R * 2 + 2, R * 2 + 2), k = sx.createLinearGradient(0, 0, 0, R * 2); k.addColorStop(0, c.sun); k.addColorStop(1, c.w3); sx.fillStyle = k; sx.beginPath(); sx.arc(R + 1, R + 1, R, 0, TAU); sx.fill(); this.sun.style.cssText += `;left:${-R - 1}px;top:${-R - 1}px`; const o = (R + 11) * 2, v = this.disc.querySelector('svg'); v.style.cssText = `width:${o}px;height:${o}px;left:${-o / 2}px;top:${-o / 2}px`;
    this.gx = size(this.gl, R * 1.6, h * .18); this.gl.style.left = (w - R * 1.6) / 2 + 'px'; this.gl.style.top = R * .85 + 'px'; this.sunCol = c.sun; this.draw(); const run = (this.run = (this.run || 0) + 1);
    [...this.w, this.glow].forEach((cv, i) => cv.toBlob?.((b) => { // a finished picture is cheaper to move than a canvas
      if (!b || run !== this.run || !this.el.isConnected) return; const im = new Image(), u = URL.createObjectURL(b); im.onload = () => { URL.revokeObjectURL(u); if (run !== this.run || !cv.isConnected) return; im.className = cv.className; im.style.cssText = cv.style.cssText; cv.replaceWith(im); if (i < 3) this.w[i] = im; else this.glow = im; this.draw(); cv.width = cv.height = 1; }; im.src = u; }));
  }
  set(v, turn, calm = false) { const now = performance.now(), dt = Math.min(.2, (now - (this.t || now)) / 1000); this.t = now; if (dt) this.vel += (Math.abs(v - this.v) / dt * 4 - this.vel) * Math.min(1, dt * 1.6); this.v = v; this.turn = turn; this.calm = calm; this.draw(); }
  draw() {
    if (!this.el.isConnected) { this.ro.disconnect(); return; } if (!this.W) return; const { W, H, R } = this, v = this.calm ? .5 : this.v, t = this.calm ? 0 : (this.t || 0) / 1000, y = (this.low + (this.high - this.low) * v) * H, Y = y - R * .42, lap = (sp, ph) => (((t * sp + ph) % 1) + 1) % 1, sway = (1 + Math.min(1.4, this.vel) * .5).toFixed(3);
    [[-.045, 0], [.06, .4], [-.034, .7]].forEach(([sp, ph], i) => { this.w[i].style.transform = `translate3d(${(-lap(sp, ph) * W).toFixed(1)}px,${(y + [Math.sin(t * .5) * 3, Math.sin(t * .43 + 2) * 2, Math.sin(t * .37 + 4) * 3][i]).toFixed(1)}px,0)`; });
    this.disc.style.transform = `translate3d(${W / 2}px,${Y.toFixed(1)}px,0) scale(${(.94 + .1 * this.v).toFixed(4)})`; this.glow.style.opacity = (.35 + .5 * this.v).toFixed(3); this.gl.style.transform = `translate3d(0,${y.toFixed(1)}px,0) scaleX(${sway})`;
    const tu = this.turn === null || this.turn === undefined ? -1 : Math.round(this.turn * 200) / 2; if (tu !== this.tu) { this.tu = tu; this.disc.querySelector('svg').style.opacity = tu < 0 ? 0 : 1; this.arc.setAttribute('stroke-dasharray', `${Math.max(0, tu)} 200`); }
    if (!this.gt || (this.t || 0) - this.gt > 90) { this.gt = this.t || 0; const x = this.gx, w = R * 1.6, h = H * .18; x.clearRect(0, 0, w, h); x.lineCap = 'round'; x.strokeStyle = this.sunCol; for (let i = 0; i < 11; i++) { const q = i / 11, l = R * (1.1 - q * .7) * (.55 + .45 * Math.sin(t * (.6 + i * .07) + i * 2.1)); if (l <= 0) continue; x.globalAlpha = (1 - q) * .42; x.lineWidth = 1.4 + q * 1.6; const m = w / 2 + Math.sin(i * 7) * R * .14; x.beginPath(); x.moveTo(m - l / 2, 3 + q * h * .92); x.lineTo(m + l / 2, 3 + q * h * .92); x.stroke(); } }
    if (this.word) this.word.style.transform = `translate3d(0,calc(${(Y - R * .16).toFixed(1)}px - 50%),0)`;
  }
}

/** Two rings of leaves that open and fold. */
const LEAF = 'M0 0C-24 -20 -27 -62 0 -96C27 -62 24 -20 0 0Z';
export class Leaves {
  constructor(el, word, { low = .74, high = .36 } = {}) {
    const ring = (n, c) => [...Array(n)].map(() => `<path class="${c}" d="${LEAF}"/>`).join('');
    el.innerHTML = `<div class="leafbox" style="top:${(low + high) * 50 - 3}%"><svg viewBox="-150 -150 300 300" class="flower" aria-hidden="true"><circle class="halo" r="140"/><circle class="orbit" r="140"/><g>${ring(8, 'lo')}</g><g>${ring(8, 'li')}</g><circle class="core" r="30"/><circle class="bead" r="4"/></svg></div>`;
    this.a = [...el.querySelectorAll('.lo')]; this.b = [...el.querySelectorAll('.li')]; this.core = el.querySelector('.core'); this.bead = el.querySelector('.bead'); this.halo = el.querySelector('.halo'); this.svg = el.querySelector('svg'); if (word) { word.style.top = `${(low + high) * 50 - 3}%`; word.style.transform = 'translateY(-50%)'; } this.set(0, 0);
  }
  set(v, turn, calm = false) {
    if (calm) { this.svg.style.opacity = (.45 + .55 * v).toFixed(3); v = .62; } else this.svg.style.opacity = 1;
    const s = .44 + .86 * v, w = .62 + .5 * v, tw = 14 * v, lift = 4 + 6 * v;
    this.a.forEach((p, i) => p.setAttribute('transform', `rotate(${(i * 45 + tw).toFixed(2)}) translate(0 ${(-lift).toFixed(2)}) scale(${(s * w).toFixed(3)} ${s.toFixed(3)})`));
    this.b.forEach((p, i) => p.setAttribute('transform', `rotate(${(i * 45 + 22.5 - tw).toFixed(2)}) translate(0 ${(-lift * .7).toFixed(2)}) scale(${(s * w * .8).toFixed(3)} ${(s * .74).toFixed(3)})`));
    this.core.setAttribute('r', (28 + 14 * v).toFixed(2)); this.halo.setAttribute('r', (62 + 78 * v).toFixed(2));
    if (turn === null) this.bead.style.display = 'none'; else { const a = turn * TAU; this.bead.style.display = ''; this.bead.setAttribute('cx', (Math.sin(a) * 140).toFixed(2)); this.bead.setAttribute('cy', (-Math.cos(a) * 140).toFixed(2)); }
  }
}
export const guide = (kind, el, word, o) => new (kind === 'leaves' ? Leaves : Tide)(el, word, o);
