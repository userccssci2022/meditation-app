// Illustrated landscapes, drawn from a few shapes and a seeded line so every scene has its own hand.
// Colours: [sky top, sky low, light, far, mid, near, front, accent]
const C = {
  morning: [['#F3DFC4', '#F8EFDD', '#E9A66B', '#D5CDB0', '#B5BD98', '#8C9F7C', '#5F7659', '#C97F55'], ['#33362F', '#4A4636', '#D8935C', '#454B3D', '#3A4436', '#2F3A2E', '#232C23', '#B97650']],
  day: [['#DDE4D6', '#F3EEDF', '#F3D9A0', '#C6CFB9', '#A3B395', '#7E9675', '#566F55', '#C58A5C'], ['#2B322D', '#3A4137', '#CDB27C', '#3B463B', '#324034', '#29362C', '#1F2A22', '#A97650']],
  evening: [['#E8C7A6', '#F3DFC6', '#D9784C', '#C9A98C', '#A2937B', '#6F7F6A', '#46594A', '#D9784C'], ['#35302B', '#50402F', '#D0764D', '#45403A', '#383C36', '#2B342E', '#1E2622', '#C76F48']],
  night: [['#33443F', '#5B6B5F', '#F1E6CB', '#4E6157', '#3F524A', '#30423C', '#22312D', '#E4C48D'], ['#151C1B', '#26312D', '#E9DDC0', '#2B3833', '#222E2A', '#1A2421', '#121A18', '#C9AB78']],
  pond: [['#E4E6D8', '#F1EDDF', '#EFC796', '#C3CDB8', '#A9BBA8', '#8AA391', '#5E7A66', '#C98563'], ['#222B28', '#303B35', '#D3A878', '#33403A', '#2B3833', '#24302C', '#1A2421', '#B27856']],
  hills: [['#EADFC8', '#F5EEDF', '#D99A6B', '#D7C6A6', '#BFB28F', '#9AA27F', '#6E8065', '#B96F4B'], ['#2D2C27', '#403C31', '#C98C61', '#403D33', '#36382F', '#2C322A', '#212721', '#AE6B49']],
  reeds: [['#D9E0DA', '#EFECE0', '#F0DDB4', '#BECABF', '#9FB0A2', '#7F9585', '#54695B', '#B98A5B'], ['#222928', '#323A36', '#CDBB90', '#333D39', '#2A3430', '#222B28', '#182020', '#A17B54']],
  stone: [['#E9E4D8', '#F4F0E6', '#DCCDB0', '#DAD2C1', '#C9C0AC', '#A8A393', '#4B4E48', '#B96F4B'], ['#242522', '#33332E', '#B8A988', '#33342F', '#2D2E2A', '#262724', '#8D8A7F', '#B06E4D']]
};
const seeded = (s) => () => { s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917); return ((s ^= s >>> 16) >>> 0) / 4294967296; };
const f = (n) => n.toFixed(1);
function ridge(r, y, amp, n = 7, w = 400, h = 560) {
  const p = []; for (let i = 0; i <= n; i++) p.push([i * w / n, y + (r() - .5) * 2 * amp]);
  let d = `M-10 ${h + 10}L-10 ${f(p[0][1])}L${f(p[0][0])} ${f(p[0][1])}`; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], m = (a[0] + b[0]) / 2; d += `C${f(m)} ${f(a[1])} ${f(m)} ${f(b[1])} ${f(b[0])} ${f(b[1])}`; } return d + `L${w + 10} ${h + 10}Z`;
}
const blade = (x, y, h, lean, w = 3) => `M${f(x - w)} ${y}Q${f(x + lean * .25)} ${f(y - h * .6)} ${f(x + lean)} ${f(y - h)}Q${f(x + lean * .35 + w)} ${f(y - h * .5)} ${f(x + w)} ${y}Z`;
const moon = (x, y, r) => `M${x - .35 * r} ${y - .94 * r}A${r} ${r} 0 1 1 ${x - .35 * r} ${y + .94 * r}A${r * .98} ${r * .98} 0 0 0 ${x - .35 * r} ${y - .94 * r}Z`;
const pine = (x, y, h) => { let d = ''; for (let i = 0; i < 4; i++) { const t = y - h * (.18 + i * .2), w = h * (.2 - i * .04); d += `M${f(x)} ${f(t - h * .3)}Q${f(x + w * .5)} ${f(t - h * .05)} ${f(x + w)} ${f(t)}Q${f(x)} ${f(t + h * .03)} ${f(x - w)} ${f(t)}Q${f(x - w * .5)} ${f(t - h * .05)} ${f(x)} ${f(t - h * .3)}Z`; } return d + `M${f(x - 1.2)} ${f(y)}h2.4V${f(y - h * .2)}h-2.4Z`; };

let uidn = 0;
export const isDark = () => document.documentElement.dataset.dark === '1';
/** Returns SVG markup. progress (0..1) places the light on its arc; without it the light rests at its best spot. */
export function scene(kind, { small = false, dark = isDark() } = {}) {
  const k = C[kind] ? kind : 'day', c = C[k][dark ? 1 : 0], r = seeded([...k].reduce((a, x) => a * 31 + x.charCodeAt(0) | 0, 7)), id = 's' + ++uidn; for (let i = 0; i < 4; i++) r();
  const L = [], rest = { morning: [262, 214, 40], day: [292, 148, 32], evening: [206, 250, 48], night: [286, 124, 27], pond: [200, 186, 38], hills: [128, 196, 42], reeds: [250, 170, 46], stone: [200, 196, 0] }[k];
  L.push(`<rect width="400" height="560" fill="url(#${id})"/>`);
  if (k === 'night' && !small) for (let i = 0; i < 34; i++) { const x = r() * 400, y = r() * 230, s = `<circle cx="${f(x)}" cy="${f(y)}" r="${f(.5 + r() * .9)}" fill="${c[2]}" opacity="${f(.25 + r() * .5)}"/>`; if (x < 118 || x > 282 || y > 110) L.push(s); } // leave the clock clear
  if (k !== 'stone') L.push(`<g class="light"><circle cx="${rest[0]}" cy="${rest[1]}" r="${rest[2] * 1.9}" fill="${c[2]}" opacity=".13"/>${k === 'night' ? `<path d="${moon(...rest)}" fill="${c[2]}"/>` : `<circle cx="${rest[0]}" cy="${rest[1]}" r="${rest[2]}" fill="${c[2]}" opacity="${k === 'day' || k === 'reeds' ? .85 : 1}"/>`}</g>`);
  if (['morning', 'day', 'hills', 'evening', 'night'].includes(k)) {
    L.push(`<path d="${ridge(r, 292, 34, 6)}" fill="${c[3]}"/><path d="${ridge(r, 330, 26, 5)}" fill="${c[4]}"/>`);
    if (k === 'evening' || k === 'night') { // water
      L.push(`<rect y="356" width="410" height="214" fill="${c[5]}"/><g class="glim">`); for (let i = 0; i < 13; i++) { const y = 366 + i * 11, w = 16 + r() * 60 + i * 2; L.push(`<rect class="rip" style="animation-delay:-${f(r() * 6)}s" x="${f(rest[0] - w / 2 + (r() - .5) * 34)}" y="${y}" width="${f(w)}" height="2.4" rx="1.2" fill="${c[2]}" opacity="${f(.5 - i * .027)}"/>`); } L.push('</g>');
      L.push(`<path d="${ridge(r, 494, 16, 4)}" fill="${c[6]}"/><g class="sway" fill="${c[6]}">${[...Array(small ? 6 : 15)].map((_, i) => `<path d="${blade(16 + i * 11 + r() * 7, 520, 62 + r() * 86, 10 + r() * 26, 2.2)}"/>`).join('')}</g>`);
    } else {
      L.push(`<path d="${ridge(r, 382, 24, 4)}" fill="${c[5]}"/><path d="${ridge(r, 452, 22, 4)}" fill="${c[6]}"/>`);
      if (k === 'day') L.push(`<path d="${[52, 84, 110, 318, 344].map((x, i) => pine(x, 412 + (i % 2) * 12, 74 + r() * 46)).join('')}" fill="${c[6]}"/>`);
      if (k === 'morning') L.push(`<path d="${[300, 326, 346].map((x) => pine(x, 404, 48 + r() * 30)).join('')}" fill="${c[5]}"/><g stroke="${c[2]}" stroke-width="2" stroke-linecap="round" fill="none" opacity=".75">${[[108, 222], [132, 210], [90, 204]].map(([x, y]) => `<path d="M${x - 8} ${y - 3}q5 -4 8 2q3 -6 8 -2"/>`).join('')}</g>`);
      if (k === 'hills') L.push(`<g fill="none" stroke="${c[7]}" stroke-width="1.4" opacity=".5">${[0, 1, 2, 3].map((i) => `<path d="M-5 ${402 + i * 12}C90 ${372 + i * 12} 150 ${420 + i * 12} 240 ${398 + i * 12}S360 ${380 + i * 13} 410 ${396 + i * 12}"/>`).join('')}</g>`);
      L.push(`<g class="sway" fill="${c[6]}">${[...Array(small ? 0 : 12)].map((_, i) => `<path d="${blade(250 + i * 12 + r() * 6, 505, 48 + r() * 58, -8 - r() * 18, 2)}"/>`).join('')}</g>`);
    }
  }
  if (k === 'pond') {
    L.push(`<path d="${ridge(r, 266, 14, 5)}" fill="${c[3]}"/><rect y="288" width="410" height="282" fill="${c[4]}"/>`);
    L.push(`<g fill="none" stroke="${c[1]}" stroke-width="1.6">${[1, 2, 3, 4, 5].map((i) => `<ellipse class="ring" style="animation-delay:${-i * 1.6}s" cx="200" cy="392" rx="${i * 38}" ry="${i * 13}" opacity="${f(.85 - i * .13)}"/>`).join('')}</g>`);
    const pad = (x, y, w) => `<path d="M${x} ${y}L${x + w} ${y - w * .1}A${w} ${w * .34} 0 1 1 ${x + w * .78} ${y - w * .22}Z" fill="${c[6]}"/>`; L.push(pad(74, 442, 42) + pad(132, 474, 30) + pad(330, 456, 48) + pad(292, 334, 20));
    L.push(`<g transform="translate(330 440)" fill="${c[7]}"><path d="M0 0C-20 -8 -24 -22 -20 -30C-8 -26 -2 -14 0 0C2 -14 8 -26 20 -30C24 -22 20 -8 0 0Z"/><path d="M0 0C-10 -14 -8 -30 0 -40C8 -30 10 -14 0 0Z" opacity=".82"/></g>`);
  }
  if (k === 'reeds') {
    L.push(`<path d="${ridge(r, 330, 14, 5)}" fill="${c[3]}"/><path d="${ridge(r, 376, 12, 4)}" fill="${c[4]}"/>`);
    for (const [n, y, h, col, w] of [[20, 470, 190, c[4], 2], [18, 520, 250, c[5], 2.6], [13, 575, 320, c[6], 3.4]]) L.push(`<g class="sway" fill="${col}">${[...Array(small ? n >> 1 : n)].map((_, i) => { const x = i * 400 / (small ? n >> 1 : n) + r() * 16, H = h * (.65 + r() * .5), l = 26 + r() * 44; return `<path d="${blade(x, y, H, l, w)}"/>` + (r() < .3 ? `<ellipse cx="${f(x + l)}" cy="${f(y - H)}" rx="${w * 1.3}" ry="${w * 5.5}" transform="rotate(14 ${f(x + l)} ${f(y - H)})" fill="${c[7]}"/>` : ''); }).join('')}</g>`);
    L.push(`<path d="${ridge(r, 520, 10, 4)}" fill="${c[6]}"/>`);
  }
  if (k === 'stone') {
    L.push(`<rect y="300" width="410" height="270" fill="${c[3]}"/><g fill="none" stroke="${c[4]}" stroke-width="2.2">${[...Array(13)].map((_, i) => `<ellipse cx="200" cy="404" rx="${92 + i * 17}" ry="${32 + i * 10}"/>`).join('')}</g>`);
    L.push(`<path d="M120 412C116 372 150 352 196 350C250 348 290 376 284 410C280 430 130 436 120 412Z" fill="${c[6]}"/><path d="M150 356C146 326 172 312 202 312C236 312 254 332 246 354C240 366 158 368 150 356Z" fill="${c[5]}"/><path d="M178 314C176 298 188 290 204 290C222 290 230 302 226 313C222 320 182 321 178 314Z" fill="${c[7]}"/>`);
  }
  return `<svg class="scene" viewBox="0 0 400 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".62" stop-color="${c[1]}"/></linearGradient></defs>${L.join('')}</svg>`;
}
export const nearColor = (kind) => (C[kind] || C.day)[isDark() ? 1 : 0][6];
export const skyIsDark = (kind) => kind === 'night' || isDark();

// ---- line icons (24 grid) and sound glyphs
const I = {
  today: 'M4 17.5h16M6.5 14a5.5 5.5 0 0 1 11 0M12 4v2M4.9 7.4l1.4 1.3M19.1 7.4l-1.4 1.3', move: 'M12.5 5.2a1.7 1.7 0 1 0 0-.1M4 19.5c3.5 0 5.4-1.2 7-4.2l1.6-5.6M12.6 9.7c2.4 1.6 4.4 1.7 7 .6M11.2 14.7c2.6.4 4.6 1.8 5.6 4.8', breathe: 'M12 20c-4.6-1.6-6.4-5-5.8-9.3 3 .7 5 2.500 5.800 5.300.8-2.800 2.800-4.600 5.800-5.300C18.400 15 16.600 18.400 12 20ZM12 15.500c-2.400-3.600-2.400-7.600 0-11.500 2.400 3.900 2.400 7.900 0 11.500', sit: 'M12 7.800a2.100 2.100 0 1 0 0-.1M8.300 16.500l.9-4.300c.5-1.500 5.100-1.500 5.600 0l.9 4.300M4.500 18.500c2.500-2.400 5-2.700 7.500-1.100 2.500-1.600 5-1.300 7.500 1.100-3 1.600-12 1.600-15 0Z', sound: 'M4 13v-2M8 16V8M12 19V5M16 15.500v-7M20 13v-2',
  play: 'M8.500 5.500v13l10-6.500Z', pause: 'M8.500 6v12M15.500 6v12', next: 'M6 6.500v11l8-5.500ZM17.500 6.500v11', prev: 'M18 6.500v11l-8-5.500ZM6.500 6.500v11', close: 'M6.500 6.500l11 11M17.500 6.500l-11 11', back: 'M14.500 5.500 8 12l6.500 6.500', chev: 'M9.500 6l6 6-6 6', plus: 'M12 5.500v13M5.500 12h13', minus: 'M5.500 12h13', heart: 'M12 19.200C6.800 15.600 4.500 12.900 4.500 9.900 4.500 7.500 6.300 6 8.300 6c1.600 0 2.900.9 3.700 2.300C12.800 6.900 14.100 6 15.700 6c2 0 3.800 1.500 3.800 3.900 0 3-2.300 5.700-7.500 9.300Z', drag: 'M5 9.500h14M5 14.500h14', trash: 'M5.500 7.500h13M9.500 7.500V5.500h5v2M7.500 7.500l.8 11h7.400l.8-11', edit: 'M5 19l.8-3.700L15.500 5.600l2.900 2.900L8.700 18.200Z', gear: 'M5 8h8M17 8h2M5 16h2M11 16h8M13 8a2 2 0 1 0 4 0 2 2 0 0 0-4 0M7 16a2 2 0 1 0 4 0 2 2 0 0 0-4 0', cal: 'M5 19v-5M9.700 19V9M14.300 19v-7M19 19V5', voice: 'M5 10v4h3l4 3.500v-11L8 10ZM15 9.500c1.300 1.500 1.300 3.500 0 5M17.500 7.500c2.500 2.700 2.500 6.300 0 9', mute: 'M5 10v4h3l4 3.500v-11L8 10ZM15.500 10l4 4M19.500 10l-4 4', check: 'M5.500 12.500l4.300 4.300L18.500 7.500', timer: 'M12 8.500V13l2.800 1.800M12 20a7.300 7.300 0 1 0 0-14.600A7.300 7.300 0 0 0 12 20M10 3.500h4', search: 'M10.700 16.400a5.700 5.700 0 1 0 0-11.400 5.700 5.700 0 0 0 0 11.400M15 15l4 4',
  rain: 'M8 5v4M13.500 4v4M18 7.500v4M5.500 12.500v4M11 12v4.500M16 15v4', ocean: 'M3 9c3-3 5.500-3 9 0s6 3 9 0M3 14c3-3 5.500-3 9 0s6 3 9 0M7 19c2-1.700 4-1.700 6.500 0', forest: 'M12 20v-5M12 3.500 6.500 11h3L5 16.500h14L14.500 11h3Z', stream: 'M7 4c5 3-2 6 3 9s0 5 2 7M13 4c5 3-2 6 3 9s0 5 2 7', fire: 'M12 20c-3.800 0-6-2.300-6-5.400C6 10.500 11 9 10.500 4c4 1.800 7.500 6 7.500 10.400C18 17.700 15.800 20 12 20ZM12 20c-1.700 0-2.700-1.100-2.700-2.600 0-1.800 1.900-2.500 2.500-4.600 1.800 1.200 2.900 2.900 2.900 4.600 0 1.500-1 2.600-2.700 2.600', wind: 'M4 9.500h10.500a2.500 2.500 0 1 0-2.400-3.200M4 13h14a2.300 2.300 0 1 1-2.200 3M4 16.500h7.500a2 2 0 1 1-1.900 2.600', garden: 'M5 20V9.500M5 11l9-3.500 5 1.500-8 3.300M14 12.500c0 2.500-1 3.500-1 5M9 20h11M10.500 20c0-1.500 1-2.500 3-2.500h2c2 0 3 1 3 2.500', bowls: 'M4.500 11h15c0 5-3 8-7.500 8s-7.500-3-7.500-8ZM8 5.500c1 1 1 2 0 3M12 4.500c1 1.200 1 2.700 0 4M16 5.500c1 1 1 2 0 3', brown: 'M3.500 15c2.500-6 4.500-6 6.500-1s4 5 5.500 0 3-5 5-1', pink: 'M3.500 12l2-4 2 8 2-9 2 10 2-8 2 6 2-5 3 2', pads: 'M3.500 9h17M5.500 13h13M8.500 17h7'
};
export const icon = (n, s = 24) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[n]}"/></svg>`;
