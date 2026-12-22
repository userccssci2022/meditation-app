// Breathing guides. Both take set(fullness 0..1, turn 0..1 or null, calm) and move the word with `word`.
const TAU = Math.PI * 2;
export const WORDS = { in: 'Breathe in', out: 'Breathe out', hold: 'Hold softly', rest: 'Rest empty', sip: 'A little more' };
const vars = (el) => { const s = getComputedStyle(el), g = (n) => s.getPropertyValue(n).trim(); return { w1: g('--w1'), w2: g('--w2'), w3: g('--w3'), w4: g('--w4'), sun: g('--sun'), sky: g('--bg') }; };

/** The tide: water rises on the breath in and draws back on the breath out, carrying a low sun that holds the words. */
export class Tide {
  constructor(el, word, { low = .74, high = .36, r = .115 } = {}) { this.el = el; this.r = r; this.word = word; this.low = low; this.high = high; el.innerHTML = '<canvas class="tide" aria-hidden="true"></canvas>'; this.cv = el.firstChild; this.x = this.cv.getContext('2d'); this.v = 0; this.vel = 0; this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(el); this.fit(); }
  fit() { const d = Math.min(2, devicePixelRatio || 1), w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.d = d; this.cv.width = w * d; this.cv.height = h * d; this.col = vars(this.el); this.draw(); }
  set(v, turn, calm = false) { const now = performance.now(), dt = Math.min(.2, (now - (this.t || now)) / 1000); this.t = now; if (dt) this.vel += (Math.abs(v - this.v) / dt * 4 - this.vel) * Math.min(1, dt * 1.6); this.v = v; this.turn = turn; this.calm = calm; this.draw(); }
  draw() {
    if (!this.cv.width || !this.cv.isConnected) { if (!this.cv.isConnected) this.ro.disconnect(); return; } const x = this.x, W = this.cv.width, H = this.cv.height, d = this.d, c = this.col, v = this.calm ? .5 : this.v, t = this.calm ? 0 : (this.t || 0) / 1000, lerp = (a, b, k) => a + (b - a) * k; x.clearRect(0, 0, W, H);
    const y = lerp(this.low, this.high, v) * H, R = Math.min(W * .205, H * this.r, 92 * d) * (.94 + .1 * this.v), X = W / 2, Y = y - R * .42; this.y = Y / d;
    x.globalAlpha = .35 + .5 * this.v; const g = x.createRadialGradient(X, Y, R * .7, X, Y, R * 3.6); g.addColorStop(0, c.sun); g.addColorStop(.3, c.sun + '55'); g.addColorStop(1, c.sun + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
    x.strokeStyle = c.w2; x.lineWidth = d; x.setLineDash([2 * d, 7 * d]); x.globalAlpha = .32; for (const m of [this.high, this.low]) { x.beginPath(); x.moveTo(0, m * H); x.lineTo(W * .1, m * H); x.moveTo(W * .9, m * H); x.lineTo(W, m * H); x.stroke(); } x.setLineDash([]); x.globalAlpha = 1; // where the water turns
    const wave = (dy, amp, k, sp, ph, fill, a) => { x.globalAlpha = a; x.fillStyle = fill; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 48; i++) { const p = i / 48; x.lineTo(p * W, y + dy + (Math.sin(p * k + t * sp + ph) * amp + Math.sin(p * k * 2.3 - t * sp * .7 + ph * 2) * amp * .35) * (1 + Math.min(1.6, this.vel) * .9)); } x.lineTo(W, H); x.closePath(); x.fill(); }, A = H * .0062;
    wave(-R * .3, A * 1.2, 5, .5, 1, c.w1, .34); const disc = x.createLinearGradient(0, Y - R, 0, Y + R); disc.addColorStop(0, c.sun); disc.addColorStop(1, c.w3); x.globalAlpha = 1; x.fillStyle = disc; x.beginPath(); x.arc(X, Y, R, 0, TAU); x.fill();
    if (this.turn !== null && this.turn !== undefined) { x.lineCap = 'round'; x.strokeStyle = c.sun; x.globalAlpha = .28; x.lineWidth = 2 * d; x.beginPath(); x.arc(X, Y, R + 9 * d, 0, TAU); x.stroke(); x.globalAlpha = .95; x.lineWidth = 2.6 * d; x.beginPath(); x.arc(X, Y, R + 9 * d, -Math.PI / 2, -Math.PI / 2 + Math.max(.001, this.turn) * TAU); x.stroke(); }
    const w2 = x.createLinearGradient(0, y, 0, H); w2.addColorStop(0, c.w1); w2.addColorStop(1, c.w2); wave(R * .16, A, 6.5, -.6, 2.4, w2, .72); const w3 = x.createLinearGradient(0, y, 0, H); w3.addColorStop(0, c.w2); w3.addColorStop(1, c.w4); wave(H * .075, A * 1.1, 4.2, .42, 4.6, w3, .8);
    x.lineCap = 'round'; x.strokeStyle = c.w1; x.lineWidth = d; for (let i = 0; i < 9; i++) { const yy = y + H * (.13 + i * i * .0062 + i * .02); x.globalAlpha = .26 * (1 - i / 11); x.beginPath(); for (let j = 0; j <= 32; j++) { const p = j / 32; x.lineTo(p * W, yy + Math.sin(p * (4 + i * .5) + t * .3 + i * 1.7) * H * (.004 + i * .0008)); } x.stroke(); } // slow lines of current
    x.strokeStyle = c.sun; for (let i = 0; i < 11; i++) { const q = i / 11, yy = y + R * .85 + q * H * .17, l = R * (1.1 - q * .7) * (.55 + .45 * Math.sin(t * (.6 + i * .07) + i * 2.1)); if (l <= 0) continue; x.globalAlpha = (1 - q) * .42; x.lineWidth = (1.4 + q * 1.6) * d; x.beginPath(); x.moveTo(X - l / 2 + Math.sin(i * 7) * R * .14, yy); x.lineTo(X + l / 2 + Math.sin(i * 7) * R * .14, yy); x.stroke(); } x.globalAlpha = 1;
    if (this.word) this.word.style.transform = `translateY(calc(${(this.y - R / d * .16).toFixed(1)}px - 50%))`;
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
