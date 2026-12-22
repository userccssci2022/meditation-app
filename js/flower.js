// The breathing guide: two rings of leaves that open on the breath in and fold on the breath out.
const LEAF = 'M0 0C-24 -20 -27 -62 0 -96C27 -62 24 -20 0 0Z';
export class Flower {
  constructor(el) {
    const ring = (n, c) => [...Array(n)].map(() => `<path class="${c}" d="${LEAF}"/>`).join('');
    el.innerHTML = `<svg viewBox="-150 -150 300 300" class="flower" aria-hidden="true"><circle class="halo" r="140"/><circle class="orbit" r="140"/><g>${ring(8, 'lo')}</g><g>${ring(8, 'li')}</g><circle class="core" r="30"/><circle class="bead" r="4"/></svg>`;
    this.a = [...el.querySelectorAll('.lo')]; this.b = [...el.querySelectorAll('.li')]; this.core = el.querySelector('.core'); this.bead = el.querySelector('.bead'); this.halo = el.querySelector('.halo'); this.svg = el.firstChild; this.set(0, 0);
  }
  /** v: fullness 0..1, turn: progress round the breath 0..1 (null hides the bead) */
  set(v, turn, calm = false) {
    this.svg.style.setProperty('--v', v.toFixed(3));
    if (calm) { this.svg.style.opacity = (.45 + .55 * v).toFixed(3); v = .62; } else this.svg.style.opacity = 1;
    const s = .44 + .86 * v, w = .62 + .5 * v, tw = 14 * v, lift = 4 + 6 * v;
    this.a.forEach((p, i) => p.setAttribute('transform', `rotate(${(i * 45 + tw).toFixed(2)}) translate(0 ${(-lift).toFixed(2)}) scale(${(s * w).toFixed(3)} ${s.toFixed(3)})`));
    this.b.forEach((p, i) => p.setAttribute('transform', `rotate(${(i * 45 + 22.5 - tw).toFixed(2)}) translate(0 ${(-lift * .7).toFixed(2)}) scale(${(s * w * .8).toFixed(3)} ${(s * .74).toFixed(3)})`));
    this.core.setAttribute('r', (28 + 14 * v).toFixed(2)); this.halo.setAttribute('r', (62 + 78 * v).toFixed(2));
    if (turn === null) this.bead.style.display = 'none'; else { const a = turn * Math.PI * 2; this.bead.style.display = ''; this.bead.setAttribute('cx', (Math.sin(a) * 140).toFixed(2)); this.bead.setAttribute('cy', (-Math.cos(a) * 140).toFixed(2)); }
  }
}
export const WORDS = { in: 'Breathe in', out: 'Breathe out', hold: 'Hold softly', rest: 'Rest empty', sip: 'A little more' };
