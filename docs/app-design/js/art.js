/* Food pictures. One flat set, seen from straight above, light from the top left.
   Drawn only with the 13 brand colours. No ids, so any number can sit on one page.
   Art.thali(), Art.full(n), Art.dish(id), Art.item(id) all return an SVG string, viewBox 0 0 200 200.
   Vegan: Art.thali({ vegan: true }), Art.full(n, { vegan: true }). No food at all: Art.lidded() for the thali, Art.lid() for one dish.
   Art.emptyBasket() and Art.cleanPlate() are the empty and finished moments. */
const Art = (() => {
  const G = '#34A853', D = '#137333', M = '#E6F4EA', Y = '#FBBC05', B = '#FEF7E0', O = '#FA7B17', P = '#FEEFE3',
    K = '#FFF7EB', W = '#FFFFFF', S = '#F8F9FA', L = '#DADCE0', E = '#5F6368', I = '#202124';

  /* ---------- Drawing helpers ---------- */
  const f = n => +n.toFixed(1), RAD = Math.PI / 180;
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const c = (x, y, r, fill) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"/>`;
  const p = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
  const s = (d, col, w) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const at = (x, y, rot, k, inner) => `<g transform="translate(${f(x)} ${f(y)})${rot ? ` rotate(${f(rot)})` : ''}${k !== 1 ? ` scale(${+k.toFixed(2)})` : ''}">${inner}</g>`;
  const arc = (x, y, r, a, b) => `M${f(x + r * Math.cos(a * RAD))} ${f(y + r * Math.sin(a * RAD))}A${f(r)} ${f(r)} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${f(x + r * Math.cos(b * RAD))} ${f(y + r * Math.sin(b * RAD))}`;
  const dot = (x, y) => `M${f(x)} ${f(y)}h.1`;
  /* A shape with its lower right side in shade. The side is offset on the page, so the light never turns with the shape. */
  const solid = (d, x, y, rot, k, main, side, off, inner = '') => at(x + off, y + off, rot, k, p(d, side)) + at(x, y, rot, k, p(d, main) + inner);
  const ball = (x, y, r, main, side, k = .16) => c(x, y, r, side) + c(x - r * k * .7, y - r * k * .7, r * (1 - k), main);
  /* Soft uneven closed outline */
  const blob = (x, y, r, seed, wob = .06, n = 10, sy = 1) => {
    const R = rng(seed), q = Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, k = r * (1 + (R() - .5) * 2 * wob); return [x + k * Math.cos(a), y + k * Math.sin(a) * sy]; });
    const m = (a, b) => `${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`;
    return `M${m(q[n - 1], q[0])}` + q.map((a, i) => `Q${f(a[0])} ${f(a[1])} ${m(a, q[(i + 1) % n])}`).join('') + 'Z';
  };
  /* Evenly spread points inside a circle: [x, y, random, random] */
  const spread = (x, y, r, n, gap, seed, sy = 1) => {
    const R = rng(seed), out = [];
    for (let t = 0; t < n * 40 && out.length < n; t++) {
      const a = R() * 6.283, k = r * Math.sqrt(R()), q = [x + k * Math.cos(a), y + k * Math.sin(a) * sy, R(), R()];
      if (out.every(o => (o[0] - q[0]) ** 2 + (o[1] - q[1]) ** 2 > gap * gap)) out.push(q);
    }
    return out;
  };
  const strokes = (pts, len, dx = 0, dy = 0) => pts.map(([x, y, a]) => { const u = a * Math.PI, l = len / 2; return `M${f(x + dx - l * Math.cos(u))} ${f(y + dy - l * Math.sin(u))}l${f(len * Math.cos(u))} ${f(len * Math.sin(u))}`; }).join('');
  const dots = (pts, dx = 0, dy = 0) => pts.map(q => dot(q[0] + dx, q[1] + dy)).join('');

  /* Tapered curl along an arc, for cream and highlights */
  const curl = (x, y, r, a, b, w, fill, grow = 0) => {
    const n = 14, o = [], q = [];
    for (let i = 0; i <= n; i++) { const u = i / n, g = (a + (b - a) * u) * RAD, h = w / 2 * Math.sin(Math.PI * Math.min(1, u * .94 + .05)), k = r + grow * u; o.push(`${f(x + (k + h) * Math.cos(g))} ${f(y + (k + h) * Math.sin(g))}`); q.unshift(`${f(x + (k - h) * Math.cos(g))} ${f(y + (k - h) * Math.sin(g))}`); }
    return p('M' + o.concat(q).join('L') + 'Z', fill);
  };

  /* ---------- Plates and bowls ---------- */
  const PLATE = { deep: [D, D, G, D, I], green: [D, G, M, D, G], yellow: [O, Y, B, O, Y], slate: [I, I, E, E, I] };
  const plate = (kind = 'steel') => {
    if (kind === 'white') return c(100, 100, 98, L) + c(99, 99, 95.5, W) + `<circle cx="99" cy="99" r="88.5" fill="none" stroke="${G}" stroke-width="3"/>` + c(100, 100, 77, L) + c(101.5, 101.5, 75.5, S);
    if (PLATE[kind]) {
      const [side, rim, hi, edge, well] = PLATE[kind], lit = kind === 'deep' || kind === 'slate';
      return c(100, 100, 98, L) + c(100, 100, 95, side) + (side === rim ? '' : c(98.8, 98.8, 93.8, rim)) + (lit ? c(100, 100, 79, kind === 'deep' ? G : E) + c(98.7, 98.7, 77.7, rim) : c(100, 100, 79, edge) + c(101.5, 101.5, 77.5, well)) + s(arc(100, 100, 87, 192, 250), hi, 3);
    }
    const steel = c(100, 100, 98, L) + c(99.5, 99.5, 96, S) + curl(99.5, 99.5, 90.5, 282, 368, 10, L) + curl(99.5, 99.5, 90.5, 14, 92, 12, L) + curl(99.5, 99.5, 90.5, 98, 172, 10, L) + curl(99.5, 99.5, 91, 180, 278, 9, W) + c(100, 100, 83.4, E) + c(100.6, 100.6, 82.9, L) + c(102.2, 102.2, 80, S) + `<circle cx="102" cy="102" r="71" fill="none" stroke="${L}" stroke-width="1.4"/>` + s(arc(102, 102, 75.5, 22, 72), W, 5);
    return kind === 'leaf' ? steel + leafRound(100, 100, 80) : steel;
  };
  /* Banana leaf cut to a circle */
  const leafRound = (x, y, r) => {
    const a = -38 * RAD, ux = Math.cos(a), uy = Math.sin(a); let v = '';
    const reach = (px, py, dx, dy) => { const b = (px - x) * dx + (py - y) * dy, q = (px - x) ** 2 + (py - y) ** 2 - (r - 2) ** 2; return -b + Math.sqrt(Math.max(0, b * b - q)); };
    for (let t = -r + 8; t < r - 6; t += 12) for (const g of [-58, 58]) {
      const w = a + g * RAD, dx = Math.cos(w), dy = Math.sin(w), px = x + ux * t, py = y + uy * t, l = reach(px, py, dx, dy);
      v += `M${f(px)} ${f(py)}l${f(dx * l)} ${f(dy * l)}`;
    }
    return c(x + 1.5, y + 1.5, r, D) + c(x, y, r - .5, G) + s(v, D, 1.1) + s(`M${f(x - ux * (r - 1))} ${f(y - uy * (r - 1))}L${f(x + ux * (r - 1))} ${f(y + uy * (r - 1))}`, M, 3);
  };
  const KIND = { steel: [S, L, L, W], white: [W, L, L, S], deep: [D, I, I, G], yellow: [Y, O, O, B], green: [G, D, D, M] };
  const bowl = (x, y, r, kind, fill, inner = '') => {
    const [rim, side, wall, hi] = KIND[kind], big = r > 80;
    return (big ? c(100, 100, 98, L) : c(x + r * .06, y + r * .06, r, side)) + c(x, y, r, rim) + c(x, y, r * .87, wall) + c(x + r * .03, y + r * .03, r * .83, fill)
      + (kind === 'steel' ? s(arc(x, y, r * .87, 186, 264), E, Math.max(.7, r * .016)) + curl(x, y, r * .935, 280, 360, r * .1, L) + curl(x, y, r * .935, 14, 160, r * .12, L) : '') + s(arc(x, y, r * .935, 190, 250), hi, r * .05) + inner;
  };

  /* ---------- Rice, gravy and other surfaces ---------- */
  const mound = (x, y, r, o = {}) => {
    const { seed = 3, main = W, side = L, len = 5, w = 2.6, sy = 1, dense = 1, mix } = o;
    const n = Math.round(r * r * sy / 13 * dense), pts = spread(x, y, r * .97, n, Math.min(3.4, r / 8), seed, sy);
const Q = rng(seed + 50), m = Math.round(r * 1.25), rim = Array.from({ length: m }, (_, i) => { const t = i / m * 6.283, k = r * (.975 + .055 * Q()); return [x + k * Math.cos(t), y + k * sy * Math.sin(t), Q()]; });
    return s(strokes(rim, len, r * .07, r * .07), side, w) + p(blob(x + r * .07, y + r * .07, r, seed, .03, 12, sy), side)
      + s(strokes(rim, len), main, w) + p(blob(x, y, r, seed, .03, 12, sy), main)
      + s(strokes(pts, len, .9, .9), side, w * .9) + s(strokes(pts, len), main, w * .92)
      + (mix ? mix.map(([col, k, m]) => s(strokes(pts.filter((_, i) => i % k === m), len), col, w * .92)).join('') : '');
  };
  const swirl = (x, y, r, seed, col, w = 1.8, n = 5) => {
    const R = rng(seed); let d = '';
    for (let i = 0; i < n; i++) { const a = R() * 360, k = r * (.3 + .6 * (i + .5) / n); d += arc(x, y, k, a, a + 40 + R() * 50); }
    return s(d, col, w);
  };
  const gravy = (x, y, r, o = {}) => {
    const { seed = 5, main = O, edge = Y, oil = Y, sy = 1, wob = .06, n = 5 } = o;
    return p(blob(x + r * .015, y + r * .015, r, seed, wob, 10, sy), edge) + p(blob(x, y, r * .945, seed, wob, 10, sy), main) + swirl(x, y, r * .9, seed + 1, oil, Math.max(1.2, r * .035), n)
      + s(dots(spread(x, y, r * .82, Math.round(r / 5), r * .2, seed + 2, sy)), oil, Math.max(2, r * .07));
  };

  /* ---------- Garnish ---------- */
  const CORI = 'M0 6C-2 4-6 6-8 3-10 0-7-3-5-3-7-7-4-10-1-9 0-12 5-11 5-7 9-8 11-4 8-1 10 3 6 6 3 4 2 5 1 6 0 6Z';
  const cori = (x, y, k = 1, rot = 0, main = G, vein = D) => solid(CORI, x, y, rot, k, main, vein, .8 * k, s('M0 9V-4M0 0L-4-2M0 0L5-3', vein, 1.3));
  const curryLeaf = (x, y, k = 1, rot = 0, main = D, vein = G) => at(x, y, rot, k, p('M-11 0C-6-6 5-6 12 0 5 6-6 6-11 0Z', main) + s('M-13 0H8', vein, 1.3));
  const flecks = (pts, col, w = 1.6, len = 2.4) => s(strokes(pts, len), col, w);
  const bits = (x, y, r, seed, n = 9, col = D, w = 3) => s(strokes(spread(x, y, r, n, r * .3, seed), 1.8), col, w);
  const chilli = (x, y, k = 1, rot = 0, main = G, side = D) => solid('M-18-2C-10-7 6-6 21 3 8 6-8 7-17 4-20 3-20-1-18-2Z', x, y, rot, k, main, side, 1.4, s('M-12-2C-4-4 4-3 10-.5', main === G ? M : Y, 1.4) + s('M-18 1C-22 1-24-1-26-4', side === D ? D : side, 2.6));
  const dryChilli = (x, y, k = 1, rot = 0) => solid('M-14-1C-8-6 4-7 16 3 4 3-6 5-13 3Z', x, y, rot, k, O, I, 1.6, s('M-9-1C-3-3 3-3 8-1', Y, 1.2) + s('M-14 1L-19-1', I, 2));
  const onion = (x, y, r, k = 1) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${O}" stroke-width="${f(4.4 * k)}"/><circle cx="${f(x - .5)}" cy="${f(y - .5)}" r="${f(r - .3)}" fill="none" stroke="${P}" stroke-width="${f(3 * k)}"/>`;
  const lemon = (x, y, k = 1, rot = 0) => solid('M-17 0A17 17 0 0 0 17 0Z', x, y, rot, k, Y, O, 1.6, p('M-14.5 0A14.5 14.5 0 0 0 14.5 0Z', B) + p('M-12 1.5H-2L-7.5 9.5A12 12 0 0 1-12 1.5ZM12 1.5H2L7.5 9.5A12 12 0 0 0 12 1.5ZM0 2.5L-5.5 11A12 12 0 0 0 5.5 11Z', Y));
  const lemonRound = (x, y, r) => c(x + r * .08, y + r * .08, r, O) + c(x, y, r, Y) + c(x, y, r * .86, B) + at(x, y, 10, r / 12, [0, 60, 120, 180, 240, 300].map(a => `<path transform="rotate(${a})" d="M0-1.200L3.8-8.600A9.4 9.4 0 0 0-3.8-8.600Z" fill="${Y}"/>`).join(''));
  const tomato = (x, y, r, rot = 0) => c(x + r * .1, y + r * .1, r * 1.04, Y) + c(x, y, r * 1.04, P) + c(x, y, r * .94, O) + at(x, y, rot, r / 12, [0, 120, 240].map(a => `<path transform="rotate(${a})" d="M-4.5-3.5C-6-9 6-9 4.5-3.5 3-1.5-3-1.5-4.5-3.5Z" fill="${P}"/><path transform="rotate(${a})" d="M0-6.2V-4.6" stroke="${Y}" stroke-width="2" stroke-linecap="round"/>`).join(''));
  const cucumber = (x, y, r) => c(x + r * .1, y + r * .1, r, D) + c(x, y, r, G) + c(x, y, r * .84, M) + s([0, 60, 120, 180, 240, 300].map(a => { const q = a * RAD + .3; return `M${f(x + r * .3 * Math.cos(q))} ${f(y + r * .3 * Math.sin(q))}L${f(x + r * .52 * Math.cos(q))} ${f(y + r * .52 * Math.sin(q))}`; }).join(''), G, r * .13);
  const peas = pts => s(dots(pts, .8, .8), D, 6.4) + s(dots(pts), G, 5.6) + s(dots(pts, -1, -1), M, 1.5);
  const nut = (x, y, k = 1, rot = 0) => solid('M-6 0C-6-5 6-5 6 0 6 5-6 5-6 0Z', x, y, rot, k, P, O, 1.2, s('M-3.5 0H3.5', O, 1.1));
  const cashew = (x, y, k = 1, rot = 0) => solid('M-8 4C-9-6 9-6 8 4 7 8 3 7 3 4 3 1-3 1-3 4-3 7-7 8-8 4Z', x, y, rot, k, B, Y, 1.3);

  /* ---------- Breads ---------- */
  const spots = (x, y, r, seed, n = 9) => { const q = spread(x, y, r, n, r * .42, seed), b = (g, fill, o) => p(q.map(([a, e, u], i) => o && i % 3 === 0 ? '' : blob(a + o, e + o * .6, r * g * (.6 + .7 * u), seed + i, .28, 7)).join(''), fill);
    return b(.2, P, 0) + b(.125, Y, r * .01) + b(.065, O, r * .04) + s(strokes(q.filter((_, i) => i % 2 === 0).map(([a, e, u, v]) => [a + r * .16, e - r * .1, v]), r * .035), I, r * .06); };
  const roti = (x, y, r, seed = 4) => p(blob(x + r * .05, y + r * .05, r, seed, .025, 12), O) + p(blob(x, y, r, seed, .025, 12), Y) + p(blob(x - r * .01, y - r * .01, r * .95, seed, .03, 12), B)
    + s(arc(x, y, r * .78, 185, 235) + arc(x, y, r * .8, 20, 60), P, r * .1) + spots(x, y, r * .78, seed + 7);
  /* Roti folded in quarters: a wedge with two visible layers */
  const QUARTER = 'M-26 22C-30 20-29 15-26 11L-5-23C-2-28 3-28 6-23L27 12C30 17 29 21 25 23 10 31-12 30-26 22Z';
  const foldRoti = (x, y, k = 1, rot = 0, seed = 2) => solid(QUARTER, x + 2.4 * k, y + 2.4 * k, rot + 6, k, Y, O, 1.4) + solid(QUARTER, x, y, rot, k, B, Y, 1.6, spots(0, 8, 17, seed, 9) + s('M-24 16C-10 23 10 24 25 17', Y, 1.6));
  const papad = (x, y, r, seed = 6) => p(blob(x + r * .05, y + r * .05, r, seed, .05, 14), O) + p(blob(x, y, r, seed, .05, 14), Y) + p(blob(x, y, r * .9, seed, .07, 14), B)
    + spread(x, y, r * .74, 9, r * .36, seed + 1).map(([a, b, u], i) => p(blob(a, b, r * (.07 + .07 * u), seed + i, .3, 7), i % 3 ? W : Y)).join('') + s(strokes(spread(x, y, r * .85, 18, r * .2, seed + 3), r * .07), I, r * .045);

  /* ---------- Main things ---------- */
  const SQ = 'M-8-5.5Q-8-8-5.5-8H5.5Q8-8 8-5.5V5.5Q8 8 5.5 8H-5.5Q-8 8-8 5.5Z';
  const paneer = (x, y, k = 1, rot = 0, side = L) => solid(SQ, x, y, rot, k, W, side, 2.6 * k, s('M-4.5-4.5H1.5', K, 2));
  const cube = (x, y, k, rot, main, side) => solid(SQ, x, y, rot, k, main, side, 2.4 * k);
  const chana = (x, y, r = 6.5) => c(x + r * .16, y + r * .16, r, I) + c(x, y, r, Y) + s(arc(x, y, r * .55, 190, 270), B, r * .26) + s(`M${f(x + r * .05)} ${f(y + r * .62)}q${f(r * .5)} ${f(-r * .02)} ${f(r * .56)} ${f(-r * .56)}`, O, r * .2);
  const BEAN = 'M-11 0C-10-7-4-8.5 1-8 8-8 12-3 11 2 10 7 5 7 2 5 0 3.5-3 4-5 6-8 8-12 5-11 0Z';
  const rajma = (x, y, k = 1, rot = 0) => at(x + .6 * k, y + .6 * k, rot, k * 1.02, p(BEAN, I)) + at(x - .7 * k, y - .7 * k, rot, k * .84, p(BEAN, O) + s('M-6-2.5C-4-5-1-5.5 2-5.2', P, 1.9));
  const EGG = 'M0-19C9-19 14-7 14 1 14 10 8 15 0 15-8 15-14 10-14 1-14-7-9-19 0-19Z';
  const egg = (x, y, k = 1, rot = 0) => { const a = rot * RAD; return solid(EGG, x, y, rot, k, W, L, 2) + ball(x - 1.5 * k * Math.sin(a), y + 1.5 * k * Math.cos(a), 8.2 * k, Y, O, .13) + s(arc(x - 1.5 * k * Math.sin(a), y + 1.5 * k * Math.cos(a), 5 * k, 200, 260), B, 1.6 * k); };
  const LEG = 'M-27-3C-26-15-12-20 1-16 11-13 16-7 25-5L25 5C16 6 12 13 1 16-13 19-28 10-27-3Z';
  const leg = (x, y, k = 1, rot = 0) => at(x + 1.8, y + 1.8, rot, k, s('M22 0H38', L, 9) + c(40, -4, 5.4, L) + c(40, 4, 5.4, L)) + at(x, y, rot, k, s('M22 0H38', W, 9) + c(40, -4, 5.4, W) + c(40, 4, 5.4, W))
    + solid(LEG, x, y, rot, k, Y, I, 2.4, p('M-25 3C-18 13-4 13 6 8 13 4 18 3 25 2L25 5C16 6 12 13 1 16-12 19-24 12-25 3Z', O) + s('M-14-10C-10-12-5-12-1-11', B, 2.6) + s('M-15-2L-9 5M-5-4L1 3M5-5L10 0', I, 2));
  const idli = (x, y, r) => c(x + r * .07, y + r * .07, r, D) + ball(x, y, r, W, L, .13) + s(arc(x - r * .08, y - r * .08, r * .6, 185, 255), L, r * .07) ;
  const potato = (x, y, k, rot, seed = 1) => solid(blob(0, 0, 10, seed, .14, 7, .82), x, y, rot, k, Y, O, 2 * k, s('M-5-3C-3-5 0-5.5 2-5', B, 2));
  const floret = (x, y, k, rot) => at(x, y, rot, k, s('M0 4L0 15', G, 7) + s('M0 6L-7 12M0 6L7 12', G, 4)) + [[-9, 0, 7], [8, 1, 7.5], [-4, -7, 7.5], [5, -7, 6.5], [-1, 3, 7.5]].map(([a, b, r]) => { const t = rot * RAD, X = x + k * (a * Math.cos(t) - b * Math.sin(t)), Q = y + k * (a * Math.sin(t) + b * Math.cos(t)); return ball(X, Q, r * k, K, Y, .17); }).join('') ;
  /* Okra: ribbed pods and cut wheels */
  const okraWheel = (x, y, r, rot) => { const d = Array.from({ length: 10 }, (_, i) => { const a = (i * 36 + rot) * RAD, k = i % 2 ? r * .84 : r * 1.08; return `${i ? 'L' : 'M'}${f(x + k * Math.cos(a))} ${f(y + k * Math.sin(a))}`; }).join('') + 'Z'; const q = Array.from({ length: 5 }, (_, i) => { const a = (i * 72 + rot) * RAD; return dot(x + r * .45 * Math.cos(a), y + r * .45 * Math.sin(a)); }).join(''); return `<path d="${d}" fill="${G}" stroke="${D}" stroke-width="2" stroke-linejoin="round"/>` + c(x, y, r * .7, M) + s(q, W, r * .36) + s(q, G, r * .16); };
  const okra = (x, y, k, rot) => solid('M-17-4C-8-8 6-6 19 0 6 6-8 8-17 4Z', x, y, rot, k, G, D, 1.6, s('M-14-1.5C-4-3 6-2 13-.3', M, 1.5) + s('M-14 2.800C-4 4 4 3 10 1.5', D, 1.2) + p('M-17-5L-21-3V3L-17 5Z', D));
  const STEAK = 'M0-23C17-23 27-12 26 2 25 14 18 22 11 23.4 7 24 5.6 21 4.6 16 3.6 11 1.6 8.5 0 8.5-1.6 8.5-3.6 11-4.6 16-5.6 21-7 24-11 23.4-18 22-25 14-26 2-27-12-17-23 0-23Z';
  const fish = (x, y, k, rot) => at(x + 2.2, y + 2.2, rot, k, p(STEAK, I)) + at(x, y, rot, k, p(STEAK, L) + s('M-20-13C-25-5-25 4-20 10M20-13C25-5 25 4 20 10', E, 1.6) + `<g transform="translate(0 -.6) scale(.8 .82)">${p(STEAK, P)}</g>` + s('M-5-13C-12-12-16-6-15 2M-6-6C-10-4-10 2-8 7M5-13C12-12 16-6 15 2M6-6C10-4 10 2 8 7', O, 1.5) + s('M0-3V-17M0-3L-9 6M0-3L9 6', W, 2.4) + c(0, -3, 4.4, L) + c(-.6, -3.6, 3.7, W));
  const jalebi = (x, y, r) => { let d = ''; for (let i = 0; i <= 44; i++) { const a = i * 24 * RAD, k = r * (.12 + .88 * i / 44); d += `${i ? 'L' : 'M'}${f(x + k * Math.cos(a))} ${f(y + k * Math.sin(a))}`; } return at(1.2, 1.2, 0, 1, s(d, I, r * .24)) + s(d, O, r * .24) + s(d, Y, r * .07); };
  const drum = (x, y, k, rot) => solid('M-12-4H12V4H-12Z', x, y, rot, k, G, D, 1.4, s('M-11-4V4M11-4V4', M, 2.4) + s('M-7-1.200H7', M, 1.2));
  const carrot = (x, y, r) => c(x + r * .16, y + r * .16, r, O) + c(x, y, r, Y) + c(x, y, r * .84, O) + s([0, 72, 144, 216, 288].map(a => { const q = a * RAD + .5; return `M${f(x + r * .22 * Math.cos(q))} ${f(y + r * .22 * Math.sin(q))}L${f(x + r * .56 * Math.cos(q))} ${f(y + r * .56 * Math.sin(q))}`; }).join(''), Y, r * .15);
  const sambar = (x, y, r, kind = 'steel', seed = 9) => bowl(x, y, r, kind, O, swirl(x, y, r * .74, seed, Y, r * .06, 4) + s(arc(x, y, r * .7, 200, 245), P, r * .05) + drum(x - r * .18, y + r * .24, r / 34, -35) + carrot(x + r * .3, y + r * .3, r * .19) + curryLeaf(x + r * .08, y - r * .26, r / 34, 18) + s(dots(spread(x, y, r * .66, 7, r * .3, seed + 2)), I, r * .08));
  const coconut = (x, y, r, kind = 'steel', seed = 4) => bowl(x, y, r, kind, W, swirl(x, y, r * .72, seed, L, r * .07, 5) + curryLeaf(x - r * .1, y - r * .16, r / 28, -35) + curryLeaf(x + r * .16, y + r * .06, r / 34, 25) + s(strokes(spread(x + r * .05, y + r * .1, r * .55, 9, r * .2, seed + 1), .1), I, r * .1) + s(`M${f(x - r * .36)} ${f(y + r * .06)}l${f(r * .22)} ${f(r * .4)}`, O, r * .13));
  const mint = (x, y, r, kind = 'steel', seed = 7) => bowl(x, y, r, kind, G, swirl(x, y, r * .7, seed, D, r * .08, 4) + s(arc(x, y, r * .45, 190, 260), M, r * .08) + curl(x, y, r * .32, 280, 440, r * .11, D));
  const dal = (x, y, r, kind = 'steel', seed = 11) => bowl(x, y, r, kind, Y, swirl(x, y, r * .74, seed, O, r * .055, 4) + s(arc(x, y, r * .68, 195, 245), B, r * .06) + dryChilli(x + r * .08, y - r * .02, r / 26, -28) + flecks(spread(x, y, r * .62, 10, r * .22, seed + 1), I, r * .05, r * .1) + cori(x - r * .3, y + r * .34, r / 40, 20) + cori(x + r * .38, y + r * .34, r / 52, -30));

  const svg = (inner, label) => `<svg viewBox="0 0 200 200" width="100%" height="100%" role="img" aria-label="${label}">${inner}</svg>`;

  const vada = (x, y, r) => c(x + r * .08, y + r * .08, r, I) + ball(x, y, r, Y, O, .12) + c(x - r * .05, y - r * .05, r * .3, O) + c(x + r * .02, y + r * .02, r * .22, D) + s(arc(x, y, r * .66, 190, 255), B, r * .1) + s(dots(spread(x, y, r * .8, 12, r * .3, 5).filter(q => Math.hypot(q[0] - x, q[1] - y) > r * .42)), O, r * .12);
  /* Dosa: a cone lying along x, open end on the left with the potato filling showing */
  const dosa = (x, y, k, rot) => solid('M-112-25C-60-23 60-14 122-5 128-3 128 3 122 5 60 14-60 27-112 29-120 20-120-16-112-25Z', x, y, rot, k, Y, O, 4.5, p('M-116 14C-60 14 60 6 126 1 126 3 125 4 122 5 60 14-60 27-112 29-115 26-116 20-116 14Z', O)
    + s('M-84-21C-76-8-76 10-85 25M-58-20C-50-7-50 9-59 23M-32-18C-25-6-25 8-33 20M-6-16C0-5 0 7-7 17M20-13.5C25-4 25 5 19 14M45-11C49-3 49 4 44 11M69-9C72-3 72 3 68 8M91-7C93-2 93 2 90 5.5', O, 1.8)
    + p(blob(-68, -5, 7, 3, .3, 7) + blob(-14, -3, 6, 5, .3, 7) + blob(-42, 3, 4.5, 8, .3, 7) + blob(34, -3, 4, 6, .3, 7) + blob(8, 4, 3.5, 9, .3, 7) + blob(80, -1, 2.6, 6, .3, 7), O) + s('M-94-17C-40-16 20-10 58-6.5M70-5.5L78-4.8', B, 3)
    + p('M-112-25C-104-14-104 18-112 29-121 20-121-16-112-25Z', O) + p('M-113-19C-108-10-108 14-113 23-118 14-118-10-113-19Z', B) + c(-113, -7, 3.6, Y) + c(-112.5, 1, 3.8, Y) + c(-113, 9, 3.6, Y) + s('M-114-2.5h.1M-111.5 5h.1M-113 14.5h.1', D, 2.6));
  const toast = (x, y, k, rot) => solid('M-24 16C-28 14-27 9-24 6L-3-21C-1-24 2-24 4-21L25 6C28 10 28 14 24 16Z', x, y, rot, k, O, I, 2, p('M-20 11.5L0-15.5C.3-16 .7-16 1-15.5L21 11.5Z', B) + s('M-9 6L-1-5M2 7L5 3', Y, 2.4));
  const half = 'M-66-12C-68-20-60-22-52-22-20-25 22-25 52-22 60-22 68-20 66-12 62 28 34 46 0 46-34 46-62 28-66-12Z';
  const ovals = (pts, fn) => pts.map(fn).join('');
  const curryLeaves = (...q) => q.map(([x, y, k, r]) => curryLeaf(x, y, k, r)).join('');
  const naan = (x, y, k, rot) => solid('M-6-50C6-60 18-46 26-26 36 0 44 26 26 42 10 54-20 52-32 38-44 22-34-2-24-22-18-36-14-44-6-50Z', x, y, rot, k, B, O, 3.4, s('M-13-34C-22-18-31 2-30 18', W, 4) + [[-4, -32, 6], [10, -14, 8], [-12, 0, 9], [14, 14, 9], [-12, 28, 8], [8, 36, 6], [24, 4, 4]].map(([a, b, r], i) => p(blob(a, b, r, i + 2, .22, 7), i % 2 ? O : Y) + p(blob(a + r * .3, b + r * .2, r * .5, i + 5, .3, 6), i % 2 ? Y : O)).join('') + s(strokes(spread(0, 10, 28, 9, 12, 4), 2.6), D, 3));
  const chai = (x, y, r) => s(`M${f(x + r * .7)} ${f(y - r * .7)}L${f(x + r * 1.12)} ${f(y - r * 1.12)}`, L, r * .42) + s(`M${f(x + r * .7)} ${f(y - r * .7)}L${f(x + r * 1.1)} ${f(y - r * 1.14)}`, W, r * .28) + bowl(x, y, r, 'white', O, s(arc(x, y, r * .72, 0, 359), Y, r * .14) + curl(x, y, r * .4, 170, 330, r * .12, Y) + s(dots([[x + r * .4, y + r * .45], [x + r * .52, y + r * .3], [x + r * .3, y + r * .56]]), P, r * .1));
  const rasam = (x, y, r) => bowl(x, y, r, 'steel', O, swirl(x, y, r * .76, 8, Y, r * .045, 5) + s(dots(spread(x, y, r * .74, 12, r * .22, 12)), Y, r * .1) + tomato(x - r * .26, y - r * .14, r * .27, 20) + tomato(x + r * .3, y + r * .2, r * .24, 70) + cori(x + r * .16, y - r * .36, r / 36, 30) + cori(x - r * .16, y + r * .42, r / 42, -30) + s(dots(spread(x, y, r * .7, 9, r * .25, 14)), I, r * .06));
  const paneerCurry = (x, y, r, kind) => bowl(x, y, r, kind, O, swirl(x, y, r * .8, 6, Y, r * .035, 7) + s(dots(spread(x, y, r * .76, 16, r * .24, 4)), Y, r * .05)
    + [[-.36, -.42, 12], [.1, -.5, -16], [.5, -.24, 34], [-.56, .06, -14], [.48, .28, 6], [-.34, .46, 20], [.12, .52, -28], [-.1, -.04, 44]].map(([a, b, q]) => paneer(x + r * a, y + r * b, r / 56, q, Y)).join('')
    + curl(x, y, r * .3, 100, 330, r * .11, P, r * .12) + curl(x, y, r * .3, 280, 480, r * .09, P, -r * .14) + curl(x, y, r * .66, 150, 235, r * .08, P) + curl(x, y, r * .66, -10, 62, r * .08, P) + flecks(spread(x, y, r * .72, 22, r * .2, 3), D, r * .035, r * .05));
  const palak = (x, y, r, kind, cubes = [[-.34, -.3, 14], [.24, -.4, -20], [.46, .14, 32], [-.44, .26, -10], [.02, .04, 42], [.1, .5, 8]]) => bowl(x, y, r, kind, D, swirl(x, y, r * .78, 12, G, r * .07, 7) + s(dots(spread(x, y, r * .75, 10, r * .28, 6)), G, r * .1)
    + cubes.map(([a, b, q]) => paneer(x + r * a, y + r * b, r / 50, q, L)).join('') + s(arc(x, y, r * .68, 200, 250), M, r * .05));

  /* ---------- Dishes ---------- */
  const DISH = {
    poha: ['Poha', () => plate('white') + mound(99, 100, 68, { seed: 21, main: Y, side: O, len: 6, w: 5.4, dense: .55, mix: [[B, 8, 2]] })
      + peas(spread(100, 102, 54, 12, 20, 8)) + spread(98, 104, 54, 10, 25, 33).map(([x, y, u]) => nut(x, y, 1.1, u * 180)).join('') + flecks(spread(100, 100, 60, 20, 11, 5), I, 2, 1) + lemon(146, 142, 1.4, -40) + cori(88, 84, 1.5, -20) + cori(108, 76, 1.2, 40)],
    idli_sambar: ['Idli and sambar', () => plate('leaf') + sambar(66, 62, 38) + coconut(142, 58, 27) + idli(58, 130, 31) + idli(140, 122, 31) + idli(101, 148, 31)],
    besan_chilla: ['Besan chilla', () => plate('white') + [[114, 84, 52, 3], [86, 108, 58, 9]].map(([x, y, r, q]) => p(blob(x + 3, y + 3, r, q, .035, 13), O) + p(blob(x, y, r, q, .035, 13), Y) + s(arc(x, y, r * .86, 190, 250), B, 4)
      + spread(x, y, r * .8, 13, 16, q).map(([a, b, u], i) => p(blob(a, b, 3 + 4 * u, i + q, .25, 6), O)).join('') + bits(x, y, r * .8, q + 4, 12, D, 3.4) + flecks(spread(x, y, r * .75, 8, 16, q + 8), P, 3, 4)).join('') + mint(148, 146, 29)],
    masala_omelette: ['Masala omelette', () => plate('white') + toast(136, 52, 1.25, 24) + toast(98, 46, 1.25, -14)
      + at(98, 120, -16, 1.08, at(4, 5, 0, 1, p(half, O)) + at(1.5, 2.5, 0, 1, p(half, B)) + p(half, Y) + s('M-52-15C-20-18 18-18 46-15', B, 3.4)
        + p([[-40, 2, 6], [-12, -4, 5], [14, 4, 7], [40, -2, 6], [-20, 18, 6], [8, 26, 6], [30, 18, 4.5], [-4, 9, 3.5]].map(([a, b, r], i) => blob(a, b, r, i + 3, .3, 7)).join(''), O)
        + s('M-46-7l7-2M-28 8l5 4M-2 18l6-3M22-8l6 3M34 8l3 6M-10 32l7 1M-32 24l5-3M2-9l6-1', P, 3.6) + s('M-52 8l2 4M-22-8l4 1M0 2l2 4M24 12l4-2M50 0l-2 4M-14 24l4 2M20 32l4-3M-36 14l3 1M8-14l4 1', D, 3.6)) + cori(150, 146, 1.3, 30) + tomato(48, 66, 14, 10)],
    egg_bhurji_roti: ['Egg bhurji and roti', () => plate('deep') + foldRoti(74, 62, 1.35, -28, 3) + foldRoti(56, 94, 1.35, -52, 8)
      + ovals(spread(118, 118, 46, 34, 11, 14), ([x, y, u, v], i) => p(blob(x + 1.6, y + 1.8, 8 + 5 * u, i + 2, .24, 8), O) + p(blob(x, y, 8 + 5 * u, i + 2, .24, 8), i % 4 === 0 ? B : Y)) + ovals(spread(118, 118, 40, 9, 20, 44), ([x, y, u]) => cube(x, y, .42, u * 90, O, I))
      + flecks(spread(118, 118, 42, 10, 18, 23), P, 3.4, 5) + bits(118, 118, 44, 9, 14, D, 3.8) + cori(120, 104, 1.4, 14) + chilli(146, 62, 1, 40)],
    rajma_chawal: ['Rajma chawal', () => plate('yellow') + mound(98, 98, 72, { seed: 5 }) + gravy(104, 104, 55, { seed: 8 })
      + [[80, 76, 12], [108, 68, -30], [136, 82, 40], [72, 104, -50], [98, 98, 24], [126, 110, -20], [148, 118, 62], [82, 132, 30], [108, 130, -36], [130, 142, 20]].map(([x, y, r]) => rajma(x, y, 1.36, r)).join('') + cori(114, 90, 1.5, 10) + cori(94, 116, 1.2, -40) + onion(44, 138, 13, 1.1) + onion(56, 150, 13, 1.1)],
    dal_tadka_rice: ['Dal tadka and rice', () => plate('deep') + mound(74, 86, 58, { seed: 7 }) + chilli(84, 164, 1.2, 12) + lemon(50, 148, 1.25, 30) + dal(128, 112, 58, 'steel') + cori(60, 74, 1.5, -20)],
    chana_masala_roti: ['Chana masala and roti', () => plate('steel') + roti(76, 78, 50, 4) + foldRoti(58, 122, 1.25, -30, 5) + bowl(130, 116, 50, 'yellow', O, swirl(130, 116, 38, 4, Y, 2, 5) + ovals(spread(130, 116, 34, 17, 14.5, 9), ([x, y]) => chana(x, y, 7.4)) + bits(130, 116, 36, 5, 9, D, 3) + cori(130, 112, 1.2, 20)) + onion(96, 162, 10, 1)],
    palak_paneer_roti: ['Palak paneer and roti', () => plate('white') + roti(132, 128, 46, 9) + foldRoti(148, 88, 1.2, 40, 6) + palak(80, 88, 58, 'yellow') + lemon(74, 162, 1, -8)],
    aloo_gobi_roti: ['Aloo gobi and roti', () => plate('white') + roti(70, 72, 50, 14) + foldRoti(128, 52, 1.25, 18, 11)
      + p(blob(110, 122, 58, 3, .07, 10), I) + p(blob(108, 120, 57, 3, .07, 10), O) + swirl(108, 120, 54, 3, Y, 2.6, 6) + [[82, 92, 1.1, 20, 2], [128, 126, 1.3, -30, 4], [152, 94, 1.1, 40, 6], [72, 134, 1.1, -10, 8], [106, 162, 1.2, 12, 3]].map(q => potato(...q)).join('')
      + [[108, 88, 1.35, 10], [148, 122, 1.25, 50], [98, 126, 1.45, -14], [136, 154, 1.3, 24]].map(q => floret(...q)).join('') + peas([[80, 112], [128, 106], [118, 144], [84, 152], [152, 142], [64, 118]]) + bits(110, 122, 50, 6, 10, D, 3.2) + cori(122, 116, 1.4, 0)],
    paneer_butter_masala: ['Paneer butter masala', () => paneerCurry(100, 100, 96, 'deep') + cori(116, 104, 1.9, 14)],
    veg_pulao: ['Veg pulao', () => plate('deep') + mound(99, 100, 70, { seed: 12, len: 7, w: 2.8, mix: [[Y, 4, 1]] }) + ovals(spread(99, 101, 56, 10, 23, 5), ([x, y, u]) => cube(x, y, .56, u * 90, O, I)) + peas(spread(101, 99, 60, 17, 15, 71))
      + ovals(spread(100, 100, 56, 8, 27, 19), ([x, y, u]) => s(strokes([[x + 1, y + 1, u]], 13), D, 5) + s(strokes([[x, y, u]], 13), G, 4.6)) + floret(78, 78, .9, -20) + floret(122, 116, .9, 24) + cashew(112, 74, 1, 20) + cashew(76, 122, 1, -40) + cashew(138, 92, 1, 80) + cori(98, 98, 1.4, 8)],
    moong_khichdi: ['Moong dal khichdi', () => bowl(100, 100, 96, 'steel', O) + mound(102, 102, 74, { seed: 5, main: Y, side: O, len: 3, w: 3.4, dense: .62, mix: [[B, 5, 2], [G, 17, 3]] })
      + p(blob(103, 104, 35, 4, .12, 9), O) + p(blob(101, 102, 32.5, 4, .12, 9), Y) + s(arc(102, 103, 25, 190, 250), B, 3.4) + s(arc(102, 103, 24, 20, 50), B, 2.4) + dryChilli(94, 98, 1.3, -30) + flecks(spread(102, 104, 40, 26, 8, 6), I, 1.8, 3.6) + cori(118, 86, 1.6, 30) + cori(80, 122, 1.4, -30)],
    sambar_rice: ['Sambar rice', () => bowl(100, 100, 96, 'white', O) + swirl(103, 103, 74, 4, Y, 3, 6) + mound(102, 102, 66, { seed: 6, main: Y, side: O, len: 5, w: 3, dense: .8, mix: [[O, 3, 1], [B, 5, 2]] })
      + drum(76, 88, 1.35, -32) + drum(126, 124, 1.35, 20) + drum(112, 66, 1.1, 48) + carrot(100, 104, 11) + carrot(134, 92, 9) + carrot(82, 132, 10) + curryLeaves([98, 82, 1.2, -14], [112, 146, 1.1, 24], [66, 112, 1, 60]) + dryChilli(104, 128, 1.1, -14) + s(dots(spread(102, 102, 62, 22, 14, 8)), I, 3)],
    lemon_rice: ['Lemon rice', () => plate('leaf') + mound(94, 98, 62, { seed: 9, main: Y, side: O, len: 6, w: 2.8, mix: [[B, 4, 1]] }) + ovals(spread(94, 100, 48, 11, 24, 3), ([x, y, u]) => nut(x, y, 1.15, u * 180)) + curryLeaves([84, 74, 1.2, -20], [112, 104, 1.2, 40], [70, 120, 1.1, 10])
      + dryChilli(98, 90, 1.2, 24) + dryChilli(86, 134, 1.1, -20) + s(dots(spread(94, 98, 54, 24, 12, 8)), I, 2.8) + lemonRound(146, 140, 20) + lemonRound(156, 106, 17)],
    curd_rice: ['Curd rice', () => bowl(100, 100, 96, 'deep', W) + s(strokes(spread(103, 103, 74, 190, 8, 5), 5, 1, 1), L, 2.4) + s(strokes(spread(103, 103, 74, 190, 8, 5), 5), W, 2.4) + swirl(103, 103, 72, 3, L, 2.4, 5)
      + curryLeaves([92, 76, 1.6, -24], [112, 92, 1.5, 34], [82, 106, 1.4, 70]) + dryChilli(120, 124, 1.4, -24) + s(dots(spread(100, 104, 52, 26, 11, 8)), I, 3.4) + ovals(spread(104, 106, 58, 15, 18, 28), ([x, y, u]) => c(x + .8, y + .8, 4.2, Y) + c(x, y, 4, O) + s(dot(x - 1.2, y - 1.2), P, 1.6)) + chilli(72, 136, 1, 16)],
    masala_dosa: ['Masala dosa', () => plate('leaf') + sambar(62, 58, 31) + coconut(150, 116, 22) + mint(116, 152, 22) + dosa(99, 99, .97, -45)],
    tomato_rasam_rice: ['Tomato rasam and rice', () => plate('leaf') + papad(140, 62, 33, 6) + mound(122, 122, 56, { seed: 15 }) + rasam(74, 80, 54) + curryLeaves([138, 124, 1.4, -30]) + s(dots(spread(140, 128, 20, 8, 8, 3)), I, 2.8)],
    egg_curry_rice: ['Egg curry and rice', () => plate('green') + mound(74, 76, 58, { seed: 18 }) + gravy(114, 116, 62, { seed: 14 }) + bits(114, 116, 54, 8, 14, D, 3.4) + egg(82, 140, 1.36, -52) + egg(112, 113, 1.36, -40) + egg(143, 88, 1.36, -30) + cori(138, 134, 1.7, 20) + cori(82, 92, 1.4, -30)],
    chicken_curry_rice: ['Chicken curry and rice', () => plate('slate') + mound(74, 74, 58, { seed: 22 }) + gravy(112, 116, 62, { seed: 16 }) + leg(102, 92, 1.3, -12) + leg(96, 134, 1.3, 14) + cori(74, 114, 1.4, -20) + cori(144, 108, 1.5, 40) + bits(112, 116, 54, 5, 9, D, 3.2)],
    chicken_pulao: ['Chicken pulao', () => plate('slate') + mound(99, 99, 71, { seed: 27, len: 7, w: 2.8, main: B, side: Y, mix: [[W, 3, 1], [O, 9, 2]] }) + s(strokes(spread(100, 100, 60, 26, 14, 31), 9), I, 2) + s(strokes(spread(100, 100, 60, 26, 14, 32), 8), O, 2.2) + leg(82, 82, 1.15, -8) + leg(118, 122, 1.15, 172)
      + cori(136, 80, 1.5, 30) + cori(66, 124, 1.4, -30) + lemon(146, 146, 1.1, -45)],
    fish_curry_rice: ['Fish curry and rice', () => plate('leaf') + mound(128, 72, 54, { seed: 31 }) + gravy(86, 114, 62, { seed: 19, main: Y, edge: O, oil: O }) + s(dots(spread(86, 114, 54, 18, 14, 8)), I, 2.8) + fish(62, 100, 1.2, -24) + fish(112, 130, 1.25, 18) + chilli(112, 86, 1.1, -20) + curryLeaves([66, 148, 1.3, 20], [88, 68, 1.2, -30])],
    bhindi_roti: ['Bhindi and roti', () => plate('steel') + roti(126, 74, 48, 21) + foldRoti(62, 62, 1.2, -16, 14) + at(-22, -28, 0, 1.22, p(blob(98, 124, 48, 6, .08, 10, .86), O) + p(blob(96, 122, 45, 6, .08, 10, .86), Y)
      + [[74, 104, 1.15, -30], [112, 100, 1.15, 14], [132, 128, 1.15, 60], [90, 142, 1.15, 8], [64, 130, 1, 48]].map(q => okra(...q)).join('') + [[92, 118, 8.5, 0], [116, 122, 9, 20], [112, 146, 8.5, 10], [136, 106, 7.5, 30], [78, 124, 7.5, 50], [56, 114, 7, 12], [134, 148, 7, 5]].map(q => okraWheel(...q)).join('') + flecks(spread(98, 124, 40, 8, 20, 3), P, 3.4, 6) + s(dots(spread(98, 124, 40, 12, 14, 13)), I, 2.4))],
    upma: ['Upma', () => plate('green') + mound(92, 94, 66, { seed: 34, main: K, side: Y, len: 1.6, w: 4.4, dense: .8 }) + peas(spread(92, 94, 52, 11, 22, 8)) + ovals(spread(92, 94, 52, 11, 22, 15), ([x, y, u]) => cube(x, y, .52, u * 90, O, I)) + cashew(74, 72, 1.4, -20) + cashew(112, 110, 1.4, 30) + cashew(70, 118, 1.3, 60) + cashew(118, 66, 1.2, 10) + curryLeaves([98, 76, 1.5, 20], [86, 98, 1.4, -40])
      + s(dots(spread(92, 94, 56, 26, 12, 9)), I, 3) + coconut(148, 146, 31)]
  };

  /* ---------- Pantry, meals, diets, regions ---------- */
  const lentil = (pts, main, side, w) => s(dots(pts, 1.1, 1.1), side, w) + s(dots(pts), main, w) + s(dots(pts, -w * .18, -w * .18), B, w * .24);
  const pin = (x, y, k, rot) => at(x + 2, y + 2.4, rot, k, s('M-108 0H108', O, 8) + s('M-72 0H72', I, 21)) + at(x, y, rot, k, s('M-108 0H108', Y, 8) + s('M-72 0H72', O, 21) + s('M-70-5H52', Y, 4) + s('M-104-1.500H-90M92-1.500H102', B, 2.4) + s('M-83-4V4M83-4V4', O, 2.4));
  const sunny = (x, y, k, seed = 5) => p(blob(x + 3, y + 3, 50 * k, seed, .13, 9), L) + p(blob(x, y, 50 * k, seed, .13, 9), W) + ball(x - 3 * k, y - 2 * k, 22 * k, Y, O, .12) + s(arc(x - 3 * k, y - 2 * k, 14 * k, 190, 255), B, 4 * k);
  /* Raw spice bowls for the masala box */
  const spice = (x, y, r, k) => bowl(x, y, r, 'steel', [Y, O, B, G, I, E, K][k],
    k === 2 || k === 6 ? s(strokes(spread(x, y, r * .7, 26, r * .2, 4), r * .16), k === 2 ? E : D, r * .1) : k === 3 ? s(strokes(spread(x, y, r * .62, 9, r * .36, 6), r * .26, 1, 1), D, r * .24) + s(strokes(spread(x, y, r * .62, 9, r * .36, 6), r * .26), M, r * .2)
      : k === 4 ? s(dots(spread(x, y, r * .7, 24, r * .22, 7)), E, r * .15) : swirl(x, y, r * .66, k + 2, k === 5 ? I : k ? Y : O, r * .08, 4) + s(arc(x, y, r * .5, 195, 255), k === 5 ? L : B, r * .09));
  const pepper = (x, y, k, rot, main = G, side = D) => solid('M-9-7C-5-10 5-10 9-7 11-2 11 4 8 8 3 6-3 6-8 8-11 4-11-2-9-7Z', x, y, rot, k, main, side, 2 * k, s('M-5-5C-2-6.5 1-6.5 3-6', main === G ? M : Y, 2));
  const skewer = (x, y, rot, k = 1) => { const a = rot * RAD, on = t => [x + t * k * Math.cos(a), y + t * k * Math.sin(a)]; let o = at(x, y, rot, k, s('M-98 0H92', E, 3) + s('M-98-.8H92', L, 1.4));
    return o + [-66, -46, -26, -6, 14, 34, 54].map((t, i) => { const [u, v] = on(t); return i % 2 ? pepper(u, v, k * (i === 3 ? 1.05 : 1.1), rot + 90, i === 3 ? O : G, i === 3 ? I : D) : cube(u, v, k * 1.35, rot + 4 * (i - 2), B, O) + at(u, v, rot, k, s('M-5-5L-1 5M2-5.5L6 5', O, 2.2)); }).join(''); };

  /* Foods people often leave out (Q9) */
  const KARELA = 'M-74 2C-60-12-34-24-4-25 28-25 54-15 76 2 54 17 28 25-4 24-34 23-60 13-74 2Z';
  const karela = (x, y, k, rot) => solid(KARELA, x, y, rot, k, G, D, 3.4 * k, s('M-80 4L-73 2M76 2L84-1', D, 5) + s('M-54-6C-30-15 26-16 56-3M-56 5C-28 0 26-1 60 4M-46 12C-24 15 22 16 46 10', D, 3)
    + s('M-44-13h5M-24-18h6M-2-19h6M20-18h6M41-12h5M-50 0h5M-30-6h6M-8-8h6M14-8h6M36-4h6M-38 9h6M-16 8h6M6 8h6M28 8h6M-20 18h5M4 19h5', M, 3.6));
  const karelaRound = (x, y, r) => { const o = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 6.283, q = r * (i % 2 ? .9 : 1.06); return [x + q * Math.cos(a), y + q * Math.sin(a)]; }), d = 'M' + o.map(q => `${f(q[0])} ${f(q[1])}`).join('L') + 'Z';
    return `<g transform="translate(${f(r * .12)} ${f(r * .12)})">${p(d, D)}</g>` + p(d, G) + c(x, y, r * .74, M) + c(x, y, r * .5, B) + s([20, 110, 200, 290].map(a => { const q = a * RAD; return dot(x + r * .28 * Math.cos(q), y + r * .28 * Math.sin(q)); }).join(''), Y, r * .2); };
  const LAUKI = 'M-86 1C-86-9-78-14-66-14-42-14-26-20-4-30 24-42 74-40 82-2 78 36 28 42-2 31-26 22-42 17-66 16-78 16-86 11-86 1Z';
  const lauki = (x, y, k, rot) => solid(LAUKI, x, y, rot, k, M, G, 4 * k, p('M-102-5C-96-9-88-9-82-6L-82 8C-88 11-96 10-102 7Z', G) + s('M-62-6C-36-6-16-14 6-22 28-29 52-25 64-14', W, 5) + s('M-20 12h7M8 18h8M34 20h7M22 2h6M50 6h7M-44 5h6M-2 0h6', G, 3.2));
  const laukiRound = (x, y, r) => c(x + r * .1, y + r * .1, r, D) + c(x, y, r, G) + c(x, y, r * .88, M) + c(x, y, r * .7, W) + s([0, 60, 120, 180, 240, 300].map(a => { const q = a * RAD + .3; return `M${f(x + r * .26 * Math.cos(q))} ${f(y + r * .26 * Math.sin(q))}L${f(x + r * .42 * Math.cos(q))} ${f(y + r * .42 * Math.sin(q))}`; }).join(''), G, r * .1);
  const CAP = 'M-30 2C-32-18-16-30 0-30 16-30 32-18 30 2 29 8 14 9 9 8L9 22C9 30-9 30-9 22L-9 8C-14 9-29 8-30 2Z';
  const mushroomCut = (x, y, k, rot) => solid(CAP, x, y, rot, k, K, L, 3 * k, s('M-22 1C-22-13-11-22 0-22 11-22 22-13 22 1', L, 3) + p('M-17 2C-14-5 14-5 17 2 12 6 8 5 6 4H-6C-8 5-12 6-17 2Z', E) + s('M0 9V21', L, 3));
  const mushroom = (x, y, r) => c(x + r * .1, y + r * .12, r, E) + ball(x, y, r, K, L, .13) + s(arc(x - r * .06, y - r * .06, r * .62, 190, 255), W, r * .14) + s(dots(spread(x, y, r * .55, 5, r * .4, Math.round(x))), L, r * .13);

  /* ---------- Pantry, meals, diets, regions ---------- */
  const ITEM = {
    brinjal: ['Brinjal', () => plate('yellow') + brinjal(84, 84, 1.5, -34) + brinjal(116, 128, 1.35, -14)],
    karela: ['Karela', () => plate('white') + karela(96, 76, 1, -24) + karela(98, 116, 1, -16) + karelaRound(66, 150, 15) + karelaRound(98, 160, 14) + karelaRound(132, 152, 13)],
    lauki: ['Lauki', () => plate('deep') + lauki(106, 84, .9, -26) + laukiRound(78, 142, 24) + laukiRound(124, 144, 22)],
    mushroom: ['Mushroom', () => plate('slate') + mushroom(66, 68, 30) + mushroom(122, 60, 26) + mushroomCut(76, 124, 1.05, -22) + mushroomCut(132, 114, 1, 18) + mushroom(108, 152, 18)],
    paneer: ['Paneer', () => plate('yellow') + [[62, 70, 14], [104, 58, -16], [144, 76, 24], [78, 112, -24], [122, 106, 8], [154, 118, -14], [96, 150, 18], [136, 148, -28]].map(([x, y, r]) => paneer(x, y, 2.15, r, L)).join('')],
    coriander: ['Coriander', () => plate('steel') + s('M100 178C96 150 98 122 100 100M112 176C116 148 122 124 132 108M90 176C84 150 76 128 64 110M100 140C92 122 84 104 78 84M104 136C112 116 116 96 116 74', D, 5) + p('M80 150H122V161H80Z', Y) + p('M80 157H122V161H80Z', O)
      + [[58, 104, 2.7, -40], [140, 104, 2.7, 34], [72, 68, 2.8, -20], [126, 66, 2.8, 22], [99, 48, 2.7, 0], [88, 102, 2.5, -14], [116, 104, 2.5, 18]].map((q, i) => cori(...q, i > 4 ? G : i % 2 ? D : G, i > 4 || !(i % 2) ? D : G)).join('')],
    rice: ['Rice', () => bowl(100, 100, 96, 'deep', L) + mound(102, 102, 76, { seed: 41, len: 8, w: 3.4, dense: .8 }) + at(128, 122, 38, 1.15, at(2.4, 2.4, 0, 1, s('M20 0H66', I, 11)) + s('M20 0H66', O, 11) + s('M24-2H62', Y, 3)) + solid('M-34 0C-34-26 20-30 30-8 32-4 32 4 30 8 20 30-34 26-34 0Z', 120, 116, 38, 1.15, Y, I, 3, p('M-29 0C-28-19 16-23 25-6 27-3 27 3 25 6 16 23-28 19-29 0Z', O)) + mound(114, 111, 21, { seed: 44, len: 7, w: 3.2, sy: .9 })],
    atta: ['Atta', () => c(100, 100, 98, L) + c(100, 100, 95, O) + c(98, 98, 92.5, Y) + s(arc(98, 98, 80, 200, 245) + arc(98, 98, 84, 30, 62) + arc(98, 98, 74, 100, 128), O, 2.4) + s(arc(98, 98, 87, 190, 250), B, 3) + p(blob(94, 84, 56, 5, .05, 11), O) + p(blob(91, 81, 55, 5, .05, 11), B) + s(arc(91, 81, 45, 190, 245), W, 5)
      + s(dots(spread(100, 100, 82, 44, 11, 7)), W, 3.6) + ball(148, 58, 17, B, O, .14) + ball(62, 154, 19, B, O, .14) + ball(100, 164, 16, B, O, .14) + pin(111, 118, .95, -38)],
    dal: ['Dal', () => bowl(100, 100, 96, 'steel', O) + lentil(spread(102, 102, 76, 330, 7.4, 3), Y, O, 8.4) + at(130, 128, 45, 1.1, at(2.4, 2.4, 0, 1, s('M20 0H62', E, 10)) + s('M20 0H62', S, 10) + s('M24-2H58', W, 3)) + c(117.5, 116.5, 34, E) + c(115, 114, 34, S) + c(115, 114, 29.5, L) + lentil(spread(115.5, 114.5, 25, 44, 6.6, 9), O, I, 7.6)],
    oil: ['Oil', () => c(100, 100, 98, L) + c(100, 100, 95.5, M) + s(arc(100, 100, 87, 192, 250), W, 4) + p(blob(150, 146, 21, 4, .1, 8), O) + p(blob(148.5, 144.5, 20, 4, .1, 8), Y) + s(arc(148, 144, 13, 195, 255), B, 3) + c(121, 170, 7, O) + c(120.3, 169.3, 6.2, Y)
      + solid('M-92-24C-92-30-88-33-82-33H18C38-33 44-13 62-12H78V12H62C44 13 38 33 18 33H-82C-88 33-92 30-92 24Z', 90, 104, -45, 1, Y, O, 5, p('M-92 14H22C40 14 46 6 62 4H78V12H62C44 13 38 33 18 33H-82C-88 33-92 30-92 24Z', O) + p('M-64-33H4V33H-64Z', W) + p('M-64 14H4V33H-64Z', L) + p('M-30-20C-18-6-14 0-14 7-14 16-21 22-30 22-39 22-46 16-46 7-46 0-42-6-30-20Z', G) + s('M-38 8C-38 13-34 16-30 16', M, 3.4) + s('M-84-23H-72M12-24C24-23 30-14 38-9', B, 5) + p('M76-16H102C105-16 106-14 106-12V12C106 14 105 16 102 16H76Z', D) + s('M82-9H100M82-2H100', G, 3)) ],
    masalas: ['Masalas', () => plate() + [0, 1, 2, 3, 4, 5].map(i => { const a = (i * 60 - 90) * RAD; return spice(101 + 51 * Math.cos(a), 101 + 51 * Math.sin(a), 25.5, i); }).join('') + spice(101, 101, 25, 6) + at(118, 118, 45, 1, at(1.6, 1.6, 0, 1, s('M0 0H40', E, 5)) + s('M0 0H40', L, 5) + s('M4-1H36', W, 1.6)) + c(113.5, 113.5, 12, E) + c(112, 112, 12, L) + c(113, 113, 9, O)],
    breakfast: ['Breakfast', () => plate('white') + roti(86, 110, 60, 33) + bits(86, 110, 46, 8, 22, D, 3.4) + p(blob(82, 112, 22, 4, .16, 8), Y) + solid(SQ, 80, 106, 16, 1.6, B, O, 3, s('M-4-4H2', W, 2.4)) + chai(142, 62, 34) + ovals([[146, 128], [158, 142], [140, 150]], ([x, y]) => tomato(x, y, 13, x))],
    lunch: ['Lunch', () => plate('green') + mound(100, 116, 38, { seed: 51, main: W }) + foldRoti(146, 128, 1.1, 24, 7) + dal(66, 62, 30) + palak(134, 62, 32, 'steel') + p(blob(52, 124, 25, 7, .1, 9), O) + ovals([[44, 112, .7, 0], [60, 122, .75, 30], [46, 134, .7, -30]], q => floret(...q)) + peas([[54, 112], [38, 124], [58, 138]]) + cucumber(88, 160, 12) + cucumber(104, 166, 12) + tomato(120, 160, 11) + cori(98, 108, 1.3, 10)],
    dinner: ['Dinner', () => plate('deep') + roti(74, 84, 47, 18) + foldRoti(64, 124, 1.25, -34, 9) + paneerCurry(130, 118, 48, 'yellow') + onion(126, 52, 13, 1.1) + onion(142, 58, 12, 1.1) + lemon(104, 50, 1.05, 160)],
    vegan: ['Vegan', () => plate('white') + p(blob(100, 100, 58, 5, .1, 12), D) + p(blob(99, 99, 57, 5, .1, 12), G) + ovals([[60, 60, 3, -40], [94, 46, 3, 0], [134, 58, 3, 34], [48, 104, 3, -80], [152, 100, 3, 80], [58, 144, 3, -130], [98, 158, 3, 180], [140, 142, 3, 130]], q => cori(q[0], q[1], q[2], q[3], q[0] % 4 ? G : M, D)) + ovals(spread(100, 102, 42, 18, 16, 3), ([x, y]) => chana(x, y, 8)) + cucumber(66, 78, 17) + cucumber(140, 118, 18) + cucumber(86, 142, 16) + tomato(128, 70, 17, 10) + tomato(60, 116, 16, 60) + carrot(116, 146, 13) + carrot(98, 62, 12) + ovals([[100, 98, 1.2], [84, 104, -30], [118, 104, 40]], ([x, y, a]) => nut(x, y, 1.3, a)) + peas([[92, 84], [110, 86], [104, 122], [84, 122], [124, 92]]) + lemon(148, 78, 1.1, -70)],
    veg: ['Vegetarian', () => plate('white') + skewer(97, 68, -20, 1.04) + skewer(105, 112, -20, 1.04) + mint(74, 156, 25) + onion(126, 154, 13, 1.2) + onion(142, 148, 12, 1.2)],
    egg: ['Eggs', () => plate('slate') + sunny(88, 88, 1.12) + s(dots(spread(86, 86, 48, 26, 9, 4).filter(q => Math.hypot(q[0] - 85, q[1] - 86) > 27)), I, 2.6) + egg(140, 134, 1.35, 28) + cori(98, 154, 1.5, -20) + cori(150, 86, 1.3, 30) + bits(86, 86, 48, 12, 8, G, 3.4)],
    non_veg: ['Non-veg', () => plate('deep') + cori(60, 70, 2, -30) + cori(148, 128, 2, 60) + leg(82, 84, 1.6, 14) + leg(94, 128, 1.6, -8) + lemon(62, 152, 1.15, 20) + onion(140, 62, 13, 1.2) + onion(150, 76, 12, 1.2)],
    south_indian: ['South Indian', () => plate('leaf') + solid('M-46 34C-50 30-50 26-47 22L-6-40C-3-45 3-45 6-40L47 22C50 26 50 30 46 34 20 48-20 48-46 34Z', 78, 122, -8, 1.02, Y, O, 4, s('M0-30L-24 34M2-28L4 38M4-30L30 32', O, 2) + s('M-30 12L-6-26', B, 3.4) + p(blob(-6, 12, 5, 3, .3, 7) + blob(14, 26, 6, 5, .3, 7) + blob(9, 2, 3.5, 6, .3, 7) + blob(-28, 27, 4.5, 7, .3, 7) + blob(-8, 32, 3.5, 4, .3, 7), O)) + sambar(66, 58, 32) + coconut(118, 46, 22) + idli(146, 90, 26) + vada(136, 138, 25)],
    north_indian: ['North Indian', () => plate('slate') + naan(68, 96, 1.4, 6) + paneerCurry(130, 104, 54, 'steel') + onion(106, 162, 11, 1.1) + onion(120, 164, 11, 1.1) + chilli(74, 168, .8, 12)],
    mix: ['North and south', () => { const a = 118 * RAD, ux = Math.cos(a), uy = Math.sin(a), r = 79; let v = ''; for (let k = -60; k < 66; k += 13) { const x0 = 102 + ux * k, y0 = 102 + uy * k, b = k * -.42, l = -b * 1 + Math.sqrt(b * b + r * r - k * k) - 2; const w = a + Math.acos(-.42); v += `M${f(x0)} ${f(y0)}l${f(l * Math.cos(w))} ${f(l * Math.sin(w))}`; }
      return plate() + p(`M${f(102 - ux * r)} ${f(102 - uy * r)}A${r} ${r} 0 0 0 ${f(102 + ux * r)} ${f(102 + uy * r)}Z`, G) + s(v, D, 1.2) + s(`M${f(102 - ux * r)} ${f(102 - uy * r)}L${f(102 + ux * r)} ${f(102 + uy * r)}`, M, 3.4) + idli(58, 76, 29) + idli(50, 120, 29) + coconut(98, 50, 25) + roti(142, 116, 46, 3) + foldRoti(150, 78, 1.2, 30, 6) + paneerCurry(104, 134, 40, 'yellow'); }]
  };

  /* ---------- Goals, shop, food vibes, kitchen things and calorie choices: same plates, same light ---------- */
  const rr = (x, y, w, h, r) => `M${f(x + r)} ${f(y)}H${f(x + w - r)}Q${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + r)}V${f(y + h - r)}Q${f(x + w)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)}H${f(x + r)}Q${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - r)}V${f(y + r)}Q${f(x)} ${f(y)} ${f(x + r)} ${f(y)}Z`;
  const coin = (x, y, r, rot = 0) => c(x + r * .13, y + r * .15, r, I) + c(x + r * .07, y + r * .08, r, O) + c(x, y, r, Y) + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * .8)}" fill="none" stroke="${O}" stroke-width="${f(r * .07)}"/>` + s(arc(x, y, r * .9, 192, 250), B, r * .09)
    + at(x, y, rot, r / 34, s('M-12-15H13M-12-6H13M-12 3L4 19M-12 3H-6C6 3 6-15-6-15', D, 5));
  const wedge = (x, y, r, a, b, fill) => p(`M${f(x)} ${f(y)}L${f(x + r * Math.cos(a * RAD))} ${f(y + r * Math.sin(a * RAD))}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${f(x + r * Math.cos(b * RAD))} ${f(y + r * Math.sin(b * RAD))}Z`, fill);
  const bigCarrot = (x, y, k, rot) => [[-16, -18], [0, 0], [-16, 18]].map(([a, b], i) => { const t = rot * RAD, u = -58; return cori(x + k * ((u + a) * Math.cos(t) - b * Math.sin(t)), y + k * ((u + a) * Math.sin(t) + b * Math.cos(t)), 1.9 * k, rot - 90 + (i - 1) * -30); }).join('')
    + solid('M-54-10C-52-20-40-23-28-20L52-4C60-2 60 3 52 5L-28 20C-42 23-55 14-54-10Z', x, y, rot, k, O, I, 3.4, s('M-40-13C-20-13 0-8 18-5', Y, 4) + s('M-30 8L-22 17M-6 5L-1 13M-14-17L-9-8M16 2L20 8', I, 2.4));
  const wholeTomato = (x, y, r) => c(x + r * .1, y + r * .1, r, I) + ball(x, y, r, O, Y, .1) + s(arc(x, y, r * .66, 190, 250), P, r * .12) + at(x, y - r * .1, 0, r / 24, p('M0-3L-3-13 3-13ZM0-3L-14-9-11 1ZM0-3L14-9 11 1ZM0-3L-9 9-1 7ZM0-3L9 9 2 8Z', D) + c(0, -2, 4, G));
  const brinjal = (x, y, k, rot) => solid('M-36-6C-34-20-14-19 2-20 24-22 40-12 40 2 40 17 22 24 2 21-14 19-36 12-36-6Z', x, y, rot, k, E, I, 3, s('M-8-12C4-15 18-14 26-8', L, 3.4)) + at(x, y, rot, k, p('M-38-13C-28-18-20-13-17-6-22-5-22 0-17 5-22 12-30 12-38 7Z', G) + s('M-38-3H-50', D, 7));
  const handle = (x, y, rot, l, w = 17) => at(x + 3, y + 3.4, rot, 1, s(`M0 0H${l}`, L, w)) + at(x, y, rot, 1, s(`M0 0H${l}`, I, w) + s(`M4-${f(w * .2)}H${l - 4}`, E, w * .2));
  const flame = (r1, r2, n, col, w) => s(Array.from({ length: n }, (_, i) => { const a = i * 360 / n * RAD; return `M${f(100 + r1 * Math.cos(a))} ${f(100 + r1 * Math.sin(a))}L${f(100 + r2 * Math.cos(a))} ${f(100 + r2 * Math.sin(a))}`; }).join(''), col, w);
  /* Spinach leaves in a bunch, stalks together */
  const LEAFY = 'M0 6C-9 3-21-2-22-15-23-24-17-29-18-36-19-46-9-57 0-62 9-57 19-46 18-36 17-29 23-24 22-15 21-2 9 3 0 6Z';
  const greens = (x, y, k) => [[-52, 0], [50, 0], [-22, 1], [24, 1], [0, 0]].map(([r, m]) => solid(LEAFY, x, y + 18 * k, r, k, m ? G : D, m ? D : I, 2 * k, s('M0 14V-46M0-4L-12-13M0-4L12-13M0-20L-11-29M0-20L11-29M0-34L-7-41M0-34L7-41', m ? D : G, 2.6))).join('');
  Object.assign(ITEM, {
    save_money: ['Coins on a plate', () => plate('green') + coin(136, 74, 34, 14) + coin(66, 78, 38, -12) + coin(128, 142, 32, -20) + coin(76, 142, 30, 10) + coin(101, 106, 40, 0)],
    order_out_less: ['A takeaway box', () => plate('slate') + at(100, 102, -14, 1, at(3, 4, 0, 1, p('M-42-42L-30-78H34L42-42 78-32V32L42 42 32 78H-32L-42 42-78 32V-32Z', D)) + p('M-42-42L-30-78H34L42-42ZM-42 42L-32 78H32L42 42Z', B) + p('M42-42L78-32V32L42 42ZM-42-42L-78-32V32L-42 42Z', W) + s('M-26-68H28M-26 68H26', Y, 4) + s('M68-22V22M-68-22V22', L, 4) + p(rr(-43, -43, 86, 86, 8), O) + p(rr(-39, -39, 78, 78, 6), Y))
      + at(100, 102, -14, 1, s([-30, -20, -10, 0, 10, 20, 30].map((y, i) => `M-33 ${y}C-18 ${y - 9 + i % 3 * 5} 4 ${y + 10 - i % 2 * 8} 33 ${y - 2}`).join(''), O, 5) + s([-26, -15, -4, 7, 17, 27].map((y, i) => `M-31 ${y}C-12 ${y + 9 - i % 3 * 4} 10 ${y - 9} 32 ${y + 3}`).join(''), B, 3.6)) + peas([[84, 90], [116, 84], [106, 122], [82, 124], [124, 110]]) + ovals([[98, 104, 20], [118, 124, 80], [80, 108, -30]], ([x, y, a]) => cube(x, y, .6, a, O, I)) + cori(112, 100, 1.4, 20)],
    eat_healthier: ['Fresh vegetables', () => plate('white') + greens(78, 88, 1.0) + bigCarrot(106, 118, .92, -28) + wholeTomato(140, 74, 25) + cucumber(66, 140, 19) + cucumber(92, 154, 17) + lemonRound(142, 142, 19)],
    save_time: ['A plate set like a clock', () => plate('white') + wedge(100, 100, 66, -90, 30, Y) + s(arc(100, 100, 57, -80, 20), B, 5) + s(Array.from({ length: 12 }, (_, i) => { const a = i * 30 * RAD, q = i % 3 ? 60 : 54; return `M${f(100 + q * Math.cos(a))} ${f(100 + q * Math.sin(a))}L${f(100 + 67 * Math.cos(a))} ${f(100 + 67 * Math.sin(a))}`; }).join(''), D, 5) + s('M102.500 102.500V55M102.500 102.500L139 124', L, 11) + s('M100 100V52', I, 10) + s('M100 100L136 121', O, 10) + c(100, 100, 11, I) + c(98.6, 98.6, 4, W)],
    learn_to_cook: ['An open recipe book', () => plate('deep') + at(98, 98, -12, .98, at(4, 6, 0, 1, p('M-88-58H88V60H-88Z', I)) + p('M-88-58H88V58H-88Z', O) + p('M0-52C-22-62-58-62-80-54V50C-58 42-22 42 0 54Z', W) + p('M0-52C22-62 58-62 80-54V50C58 42 22 42 0 54Z', S) + p('M0-52C8-56 14-57 20-58V45C12 46 6 49 0 54Z', L) + c(-41, -14, 29, G) + c(-42, -15, 24, W) + c(-42, -15, 12, Y) + s('M-60 30C-48 26-34 27-22 31', D, 5) + s('M32-38C44-40 56-39 66-36M32-22C44-24 56-23 66-20M32-6C44-8 56-7 66-4', E, 4.6) + s('M32 14C40 12 48 12 54 14', O, 5) + p('M50 24H64V56L57 48 50 56Z', Y))],
    waste_less_food: ['Leftovers in a steel box', () => plate('leaf') + c(133, 137, 47, E) + ball(130, 134, 46, S, L, .08) + `<circle cx="129" cy="133" r="30" fill="none" stroke="${L}" stroke-width="3"/>` + s(arc(129, 133, 38, 190, 250), W, 5) + bowl(82, 82, 60, 'steel', L, mound(83, 83, 46, { seed: 12, main: Y, side: O, len: 5, w: 2.8, mix: [[B, 4, 1]] }) + peas(spread(83, 83, 34, 9, 18, 71)) + ovals(spread(83, 83, 34, 7, 20, 5), ([x, y, u]) => cube(x, y, .52, u * 90, O, I)) + cori(86, 78, 1.4, 12))],
    local_market: ['A basket of vegetables', () => c(100, 100, 98, L) + c(100, 100, 95, O) + s([88, 80].map((r, j) => Array.from({ length: 30 }, (_, i) => { const a = (i * 12 + j * 6) * RAD; return `M${f(100 + r * Math.cos(a))} ${f(100 + r * Math.sin(a))}l${f(-7 * Math.sin(a))} ${f(7 * Math.cos(a))}`; }).join('')).join(''), Y, 5) + c(100, 100, 73, I) + c(102, 102, 71, D) + greens(76, 78, 1.0) + brinjal(130, 62, .95, 30) + bigCarrot(112, 108, .82, -8) + wholeTomato(62, 116, 25) + wholeTomato(96, 146, 24) + lemonRound(142, 134, 21) + chilli(66, 88, 1.3, 24)],

    quick: ['A quick dish in a pan', () => handle(66, 134, 135, 74, 20) + c(104, 100, 90, E) + c(102, 98, 90, I) + c(103, 99, 78, E) + c(104, 100, 77, I) + s(arc(102, 98, 84, 192, 250), E, 3) + p(blob(107, 103, 60, 5, .04, 12), O) + p(blob(104, 100, 60, 5, .04, 12), Y) + p(blob(103, 99, 53, 6, .05, 12), B) + ovals([[84, 82, 13, 10], [124, 92, 12, 50], [96, 126, 13, 80]], q => tomato(...q)) + onion(110, 70, 10, 1) + onion(72, 108, 10, 1) + onion(128, 124, 10, 1) + chilli(104, 100, .9, 24) + bits(104, 100, 48, 6, 12, D, 3.4) + cori(118, 108, 1.2, 20)],
    one_pot: ['Everything in one pot', () => s('M27 66C2 78 2 122 27 134M173 66C198 78 198 122 173 134', I, 12) + bowl(100, 100, 79.5, 'steel', O) + mound(101, 101, 60, { seed: 6, main: Y, side: O, len: 5, w: 3, dense: .85, mix: [[B, 5, 2]] }) + peas(spread(100, 100, 50, 14, 18, 71)) + ovals([[76, 82, 12], [118, 74, 10], [130, 116, 12], [84, 126, 11]], q => carrot(...q)) + floret(104, 100, 1.1, -12) + floret(66, 104, .9, 30) + drum(110, 136, 1.2, 20) + curryLeaves([134, 90, 1.2, 40]) + at(144, 58, -38, 1, at(2, 3, 0, 1, s('M0 0H76', E, 9)) + s('M0 0H76', L, 9) + s('M4-1.500H70', W, 2.6)) + c(142, 62, 18, E) + c(140, 60, 18, L) + c(141, 61, 14, Y)],
    cook_once_eat_twice: ['The same dish, twice', () => [[66, 66], [132, 132]].map(([x, y]) => c(x + 2.500, y + 3, 64, E) + bowl(x, y, 63, 'green', O, swirl(x, y, 47, 4, Y, 2.4, 5) + ovals(spread(x, y, 40, 14, 17, 9), ([a, b]) => chana(a, b, 9)) + bits(x, y, 42, 5, 8, D, 3.6) + cori(x + 4, y - 4, 1.7, 20))).join('')],
    ghar_jaisa: ['A plate of home food', () => plate() + mound(118, 122, 40, { seed: 3, len: 6, w: 3 }) + roti(70, 116, 42, 4) + dal(76, 60, 32) + palak(134, 64, 30, 'steel', []) + cucumber(82, 158, 13) + cori(122, 116, 1.4, 10)],
    light: ['A light salad', () => plate('white') + greens(98, 88, 1.12) + cucumber(66, 116, 21) + cucumber(98, 130, 21) + cucumber(132, 114, 20) + tomato(74, 78, 17, 10) + tomato(124, 74, 17, 60) + carrot(100, 98, 12) + lemon(132, 148, 1.2, -30) + peas([[84, 100], [116, 100], [108, 66]])],
    restaurant_style: ['A restaurant style plate', () => plate('slate') + naan(136, 78, 1.18, 24) + bowl(82, 108, 56, 'yellow', O, swirl(82, 108, 42, 4, Y, 2.4, 5) + ovals(spread(82, 108, 34, 13, 16, 9), ([x, y]) => chana(x, y, 8)) + bits(82, 108, 38, 5, 8, D, 3.4) + cori(86, 106, 1.7, 20)) + onion(132, 146, 12, 1.2) + onion(146, 136, 12, 1.2) + lemon(72, 40, 1.1, 150)],

    gas: ['A gas burner', () => c(102, 103, 94, E) + c(100, 100, 94, L) + c(100, 100, 84, S) + flame(34, 66, 18, O, 13) + flame(34, 56, 18, Y, 8) + s('M100 100V14M100 100V186M100 100H14M100 100H186', I, 11) + c(102, 103, 35, E) + c(100, 100, 35, I) + c(100, 100, 21, E) + s(arc(100, 100, 28, 192, 250), L, 4)],
    induction: ['An induction cooktop', () => p(rr(11, 12, 184, 184, 26), E) + p(rr(6, 6, 184, 184, 26), I) + `<circle cx="98" cy="86" r="64" fill="none" stroke="${O}" stroke-width="8"/><circle cx="98" cy="86" r="45" fill="none" stroke="${Y}" stroke-width="7"/><circle cx="98" cy="86" r="26" fill="none" stroke="${O}" stroke-width="7"/>` + c(98, 86, 9, Y) + s('M24 40V32Q24 24 32 24H50', E, 5) + s('M60 170H136', E, 8) + s('M60 170H98', G, 8) + c(36, 170, 7, G) + c(160, 170, 7, L)],
    cooker: ['A pressure cooker', () => handle(150, 52, -45, 44, 24) + s('M36 164L22 178', I, 24) + c(98, 105, 82, E) + c(95, 101, 82, L) + c(95, 101, 74, S) + `<circle cx="95" cy="101" r="60" fill="none" stroke="${L}" stroke-width="4"/>` + s(arc(95, 101, 68, 190, 252), W, 7) + at(98, 104, -45, 1, s('M-34 0H76', E, 27)) + at(95, 100, -45, 1, s('M-34 0H76', I, 26) + s('M4-6H70', E, 5)) + c(97, 103, 20, E) + ball(94, 99, 20, L, E, .1) + c(94, 99, 9, O) + c(58, 142, 9, O) + c(56.5, 140.5, 6, Y)],
    mixer: ['A mixer jar', () => p(rr(16, 20, 176, 176, 44), E) + p(rr(10, 12, 176, 176, 44), O) + s('M30 56C32 40 42 32 58 30', Y, 7) + s('M150 104H184', I, 26) + s('M160 98H182', E, 5) + bowl(94, 100, 70, 'steel', G, swirl(94, 100, 52, 7, D, 6, 6) + bits(94, 100, 48, 4, 12, M, 3.6)) + at(96, 103, 24, 1, p('M0-7C14-12 30-24 44-20 40-4 18 6 7 7ZM0 7C-14 12-30 24-44 20-40 4-18-6-7-7ZM7 0C12 14 24 30 20 44 4 40-6 18-7 7ZM-7 0C-12-14-24-30-20-44-4-40 6-18 7-7Z', E)) + at(94, 100, 24, 1, p('M0-7C14-12 30-24 44-20 40-4 18 6 7 7ZM0 7C-14 12-30 24-44 20-40 4-18-6-7-7ZM7 0C12 14 24 30 20 44 4 40-6 18-7 7ZM-7 0C-12-14-24-30-20-44-4-40 6-18 7-7Z', S)) + c(94, 100, 10, I) + c(92.6, 98.6, 4, L)],

    keep_simple: ['A balanced plate', () => plate('white') + wedge(98, 100, 70, 90, 270, G) + greens(68, 86, .82) + cucumber(56, 124, 16) + cucumber(80, 142, 15) + tomato(78, 112, 14, 20) + mound(136, 72, 31, { seed: 3, len: 5, w: 2.8 }) + dal(132, 136, 33) + cori(136, 70, 1.2, 10)],
    calorie_target: ['A kitchen scale', () => p(rr(20, 20, 170, 172, 34), E) + p(rr(14, 12, 170, 172, 34), D) + p(rr(56, 146, 86, 27, 10), I) + s('M70 160H92M102 160H128', Y, 7) + c(101, 81, 67, I) + c(99, 78, 66, S) + c(100, 80, 55, L) + c(101, 81, 53, W) + s(arc(99, 78, 60, 190, 250), W, 5) + mound(100, 82, 38, { seed: 5, len: 6, w: 3 }) + peas([[84, 70], [112, 66], [120, 90], [92, 100], [76, 90]]) + cori(102, 80, 1.7, 14)]
  });
  /* More kitchen things, and a plate for each kitchen outside India */
  const box = (x, y, w, h, r, main, side) => p(rr(x + 6, y + 7, w, h, r), side) + p(rr(x, y, w, h, r), main);
  const noodles = (x, y, r, col, hi) => swirl(x, y, r, 5, col, r * .13, 9) + swirl(x + 3, y - 2, r * .86, 12, hi, r * .07, 7);
  const momo = (x, y, r) => c(x + r * .12, y + r * .14, r, L) + c(x, y, r, W) + s([0, 45, 90, 135, 180, 225, 270, 315].map(a => { const q = a * RAD, k = q + .55; return `M${f(x + r * .24 * Math.cos(k))} ${f(y + r * .24 * Math.sin(k))}L${f(x + r * .8 * Math.cos(q))} ${f(y + r * .8 * Math.sin(q))}`; }).join(''), E, r * .07) + c(x, y, r * .17, L);
  const sticks = (x, y, rot) => at(x + 3, y + 4, rot, 1, s('M-84-6H84M-84 8H84', E, 7)) + at(x, y, rot, 1, s('M-84-6H84M-84 8H84', O, 7));
  Object.assign(ITEM, {
    wet_grinder: ['A wet grinder', () => c(104, 106, 92, E) + c(99, 99, 92, O) + s(arc(99, 99, 84, 192, 250), Y, 7) + bowl(99, 99, 72, 'steel', W, swirl(99, 99, 58, 5, L, 5, 5)) + s('M99 99L62 74M99 99L136 124', I, 13) + box(40, 52, 44, 42, 12, E, I) + box(114, 104, 44, 42, 12, E, I) + c(99, 99, 17, I) + c(96, 96, 6, L)],
    microwave: ['A microwave', () => box(6, 34, 182, 126, 20, L, E) + p(rr(18, 48, 118, 98, 12), I) + c(77, 104, 38, E) + c(77, 102, 34, W) + mound(77, 101, 24, { seed: 5, len: 5, w: 3 }) + cori(77, 100, 1.2, 10) + s('M28 66L42 56', W, 5) + p(rr(146, 50, 32, 20, 5), G) + s(dots([[153, 88], [171, 88], [153, 104], [171, 104]]), E, 9) + c(162, 130, 11, O)],
    oven: ['An oven', () => box(6, 26, 182, 142, 18, E, I) + p(rr(18, 54, 122, 100, 10), I) + s('M28 66H130', O, 6) + s('M28 142H130', O, 6) + s('M24 116H134', L, 4) + p('M40 114C36 84 52 80 79 80 106 80 122 84 118 114Z', O) + p('M46 108C44 88 58 85 79 85 98 85 108 88 110 96 90 90 62 92 46 108Z', Y) + s('M30 40H128', L, 8) + c(164, 74, 12, W) + c(164, 108, 12, W) + c(164, 142, 12, Y) + s('M164 74V65M164 108L171 102M164 142L156 137', I, 4)],
    air_fryer: ['An air fryer', () => p('M52 14H140C164 14 172 34 174 62L180 160C181 178 172 188 156 188H40C24 188 16 178 17 160L22 62C24 34 30 14 52 14Z', E) + p('M48 8H138C158 8 166 28 168 56L173 156C174 174 166 182 150 182H36C20 182 12 174 13 156L18 56C20 28 28 8 48 8Z', I) + p(rr(56, 26, 74, 30, 15), E) + s('M70 41H92', G, 7) + c(113, 41, 6, Y) + p('M20 78H166L170 154C171 168 164 174 150 174H36C22 174 15 168 16 154Z', E) + p('M28 88H158L161 150C162 160 156 164 148 164H38C30 164 24 160 25 150Z', I) + s([[44, 104, 62, 122], [66, 100, 58, 124], [82, 122, 102, 102], [110, 100, 124, 122], [138, 102, 126, 122]].map(q => `M${q[0]} ${q[1]}L${q[2]} ${q[3]}`).join(''), Y, 10) + p(rr(70, 128, 46, 60, 16), L) + p(rr(78, 136, 30, 40, 10), S)],
    rice_cooker: ['A rice cooker', () => s('M22 100H178', E, 34) + s('M20 97H176', I, 34) + c(103, 104, 80, L) + c(99, 99, 80, W) + s(arc(99, 99, 73, 192, 250), S, 6) + bowl(99, 99, 60, 'steel', W, '') + mound(100, 100, 48, { seed: 9, len: 7, w: 3.4 }) + p(rr(74, 160, 50, 15, 7), O) + c(86, 167, 4, W)],
    idli_steamer: ['An idli steamer', () => s('M18 100H182', E, 26) + s('M16 97H180', I, 26) + c(103, 104, 86, E) + c(99, 99, 86, L) + c(99, 99, 78, S) + [[99, 56], [140, 86], [125, 135], [73, 135], [58, 86]].map(([x, y]) => c(x, y, 26, L) + idli(x, y, 22)).join('') + c(99, 99, 10, E) + c(97, 97, 6, I)],

    indo_chinese: ['Hakka noodles', () => plate('slate') + c(100, 100, 70, O) + (noodles(100, 100, 62, Y, B) + s(strokes(spread(100, 98, 52, 9, 24, 3), 20), G, 6) + s(strokes(spread(104, 104, 50, 7, 26, 8), 18), O, 6) + bits(100, 100, 56, 6, 12, D, 4)) + sticks(118, 60, -28)],
    tibetan: ['Momos with chutney', () => plate('green') + momo(66, 74, 32) + momo(124, 62, 30) + momo(60, 134, 30) + bowl(130, 128, 34, 'white', O, swirl(130, 128, 24, 4, Y, 2.6, 4) + bits(130, 128, 20, 3, 6, I, 3))],
    italian: ['A pizza', () => c(104, 105, 94, I) + c(99, 99, 94, O) + p(blob(99, 99, 88, 6, .02, 16), Y) + p(blob(99, 99, 74, 3, .04, 14), O) + p(blob(99, 99, 70, 8, .06, 14), B) + tomato(68, 72, 17, 10) + tomato(130, 80, 17, 50) + tomato(94, 138, 17, 80) + [[100, 62, 10], [62, 116, 80], [132, 122, -30], [100, 100, 40]].map(([x, y, r]) => curryLeaf(x, y, 1.7, r, G, D)).join('') + s('M99 99L99 8M99 99L178 146M99 99L20 146', O, 3)],
    american: ['A burger', () => plate('yellow') + at(98, 104, 0, 1.12, p('M-54 26H58C58 46 46 50 34 50H-30C-44 50-54 44-54 26Z', O) + p('M-56 22H54C54 40 42 45 30 45H-34C-48 45-56 40-56 22Z', Y) + s('M-52 18H50', I, 15) + p('M-58 2H54L30 20 14 4H-6L-22 18-38 4Z', Y) + s('M-54 0Q-44 10-34 0T-14 0T6 0T26 0T48 0', G, 9) + s('M-48-10H46', O, 9) + p('M-56-16C-56-46-32-56 0-56S56-46 56-16Z', O) + p('M-58-19C-58-48-34-59-2-59S50-48 52-22C20-26-20-26-58-19Z', Y) + s('M-30-40L-24-42M-8-48L-2-47M16-42L22-39M-14-34L-8-34M32-32L36-29', W, 5))],
    mexican: ['Tacos', () => plate('deep') + [[96, 74, -10], [104, 126, -10]].map(([x, y, r]) => at(x, y, r, 1, s('M-46-8Q-36-26-24-12T-2-14T20-12T44-8', G, 13) + s(dots([[-30, -12], [-6, -17], [16, -14], [36, -10]]), O, 13) + s(dots([[-18, -16], [6, -16], [27, -14]]), B, 9) + p('M-60-2C-52 40-26 48 4 48S58 38 64-2C30 6-26 6-60-2Z', O) + p('M-62-5C-54 34-28 42 0 42S54 32 60-5C28 3-28 3-62-5Z', Y) + s('M-34 14L-30 18M-8 20L-3 22M20 16L25 13M4 32L9 32', O, 5))).join('') + lemon(158, 62, .9, 40)],
    japanese: ['A ramen bowl', () => bowl(100, 100, 94, 'deep', O, noodles(112, 112, 52, Y, B) + cucumber(64, 118, 0) + s(strokes(spread(66, 128, 24, 9, 10, 4), 13), G, 6)) + p(rr(108, 26, 46, 52, 4), I) + s('M116 36V66', D, 3) + egg(70, 74, 1.35, -20) + c(134, 122, 20, L) + c(132, 120, 19, W) + swirl(132, 120, 12, 5, O, 3.4, 3) + sticks(112, 158, -14)],
    thai: ['A green curry', () => bowl(94, 104, 88, 'white', G, swirl(94, 104, 64, 7, M, 4, 6) + brinjal(66, 86, .62, -20) + cube(116, 78, 1.6, 20, W, L) + cube(82, 128, 1.6, -14, W, L) + cube(126, 122, 1.5, 36, W, L) + chilli(96, 104, 1.5, 24, O, I) + curryLeaf(58, 122, 1.6, 40) + curryLeaf(128, 98, 1.6, -30)) + lemon(162, 42, 1.4, 30)],
    middle_eastern: ['Hummus and falafel', () => plate('white') + foldRoti(142, 70, 1.5, 20, 4) + bowl(78, 88, 50, 'yellow', B, swirl(78, 88, 38, 4, Y, 4, 5) + c(78, 88, 9, O) + cori(90, 76, 1.3, 20)) + [[128, 128], [96, 152], [144, 156]].map(([x, y]) => c(x + 2, y + 3, 18, I) + ball(x, y, 18, O, E, .1) + bits(x, y, 12, x, 5, D, 3.4)).join('')],
    continental: ['Pasta and vegetables', () => plate('slate') + noodles(82, 92, 46, Y, B) + tomato(76, 78, 13, 10) + curryLeaf(92, 96, 1.7, -30, G, D) + curryLeaf(78, 104, 1.5, 40, G, D) + floret(142, 76, 1.25, 10) + floret(128, 132, 1.2, -30) + carrot(154, 114, 12) + carrot(98, 154, 12) + carrot(142, 158, 0)]
  });
  /* The fridge is the one tall picture: door open, seen from the front */
  const TALL = () => { const W0 = 160, bottle = (x, y, col, cap) => p(rr(x, y, 19, 40, 6), L) + p(rr(x, y, 16, 40, 6), col) + p(rr(x + 3, y - 10, 10, 13, 3), cap), jar = (x, y, w, h, col, cap) => p(rr(x + 2, y, w, h, 5), L) + p(rr(x, y, w - 1, h, 5), col) + p(rr(x - 1, y - 7, w + 1, 10, 3), cap);
    const inn = p(rr(8, 8, 150, 236, 16), E) + p(rr(2, 2, 150, 236, 16), W) + p(rr(11, 11, 132, 218, 9), M)
      + p(rr(11, 11, 132, 42, 9), S) + s('M11 54H143', L, 6) + ovals([[24, 27, 0], [48, 27, 8], [36, 27, -6]], ([x, y, a]) => at(x + 6, y + 8, a, 1, p(rr(-9, -9, 18, 18, 5), L) + p(rr(-9, -9, 16, 16, 5), W))) + p(rr(84, 24, 48, 26, 6), O) + p(rr(84, 24, 48, 9, 5), Y)
      + bottle(24, 78, W, G) + bottle(47, 78, Y, O) + p(rr(76, 90, 56, 29, 13), I) + p(rr(76, 88, 54, 28, 13), O) + p(rr(72, 83, 63, 9, 4), L) + c(103, 81, 5, I) + s('M11 121H143', L, 6)
      + jar(24, 145, 27, 32, O, D) + jar(58, 151, 24, 26, Y, D) + ovals([[100, 168], [118, 168], [109, 155], [130, 168]], ([x, y]) => at(x, y, 0, .62, p(EGG, L)) + at(x - 1, y - 1, 0, .6, p(EGG, x === 109 ? P : W))) + s('M11 180H143', L, 6)
      + greens(38, 208, .6) + wholeTomato(78, 208, 14) + wholeTomato(104, 208, 14) + lemonRound(127, 209, 11) + p(rr(11, 212, 132, 17, 8), L) + s('M60 220H94', E, 4);
    return `<svg viewBox="0 0 ${W0} 246" width="100%" height="100%" role="img" aria-label="An open fridge">${inn}</svg>`; };

  /* ---------- The thali. Drawing order is depth; data-i is the question that puts the food there. ---------- */
  const THALI = [
    [1, () => leafRound(90, 114, 62) + mound(92, 108, 39, { seed: 3, len: 6, w: 3 })],
    [7, () => papad(158, 124, 35, 6)],
    [3, () => foldRoti(114, 152, 1.3, 10, 3) + foldRoti(138, 140, 1.32, -12, 8)],
    [11, () => jalebi(39, 120, 17)],
    [2, () => dal(50, 66, 31)],
    [4, () => palak(109, 43, 32, 'steel')],
    [6, () => bowl(159, 80, 29, 'steel', O, swirl(159, 80, 22, 4, Y, 1.6, 4) + ovals(spread(159, 80, 18, 9, 11.5, 9), ([x, y]) => chana(x, y, 6)) + bits(159, 80, 20, 5, 5, D, 2.6))],
    [5, () => p(blob(63, 151, 26, 7, .1, 9), I) + p(blob(62, 150, 25.5, 7, .1, 9), O) + potato(48, 146, .9, 10, 3) + potato(74, 162, .9, -30, 5) + ovals([[60, 138, .85, 0], [66, 154, .8, 30]], q => floret(...q)) + peas([[50, 158], [76, 144], [60, 166]])],
    [8, () => coconut(128, 98, 20)],
    [9, () => cucumber(92, 166, 13) + cucumber(109, 172, 13) + tomato(106, 156, 12)],
    [10, () => cube(28, 96, .8, 24, O, I) + cube(38, 103, .62, -14, O, I) + s('M24 94l5-2M35 102l4 1', Y, 2) + flecks([[31, 103, .3], [22, 102, .8], [38, 94, .1], [44, 97, .6]], I, 2, 1.6)],
    [12, () => onion(127, 168, 10, 1) + onion(140, 166, 10, 1)],
    [13, () => lemon(166, 122, 1.1, -30)],
    [14, () => chilli(148, 150, 1.05, -38)],
    [15, () => cori(80, 100, 1.7, -14) + cori(94, 113, 1.4, 36)]
  ];
  const parts = {};
  /* Vegan: the spinach bowl comes without paneer, all else is the same */
  const plainPalak = () => parts.vegan || (parts.vegan = palak(109, 43, 32, 'steel', []));
  const thali = (n, live, o) => svg(plate() + THALI.map(([i, fn]) => live || i <= n ? `<g class="th-item${live ? ' off' : ''}" data-i="${i}">${o && o.vegan && i === 4 ? plainPalak() : parts[i] || (parts[i] = fn())}</g>` : '').join(''), 'Your thali');
  const cover = () => plate('white') + c(104, 104, 74, E) + ball(100, 100, 74, S, L, .1) + s(arc(97, 97, 56, 186, 252), W, 7) + s(arc(97, 97, 46, 20, 74), L, 4) + c(102.4, 102.4, 15, I) + ball(100, 100, 15, G, D, .16) + s(arc(98.5, 98.5, 7.5, 190, 260), M, 2.6);

  /* ---------- Snacks, West and East India ---------- */
  const bhaji = (x, y, r, q) => p(blob(x + 3, y + 3, r, q, .2, 11), I) + p(blob(x, y, r, q, .2, 11), O) + p(blob(x - 1, y - 2, r * .84, q + 3, .22, 10), Y) + s(arc(x, y, r * .5, 190, 330) + arc(x + r * .1, y + r * .1, r * .72, 20, 130) + arc(x - r * .1, y, r * .3, 60, 200), O, 3) + bits(x, y, r * .7, q, 5, D, 3.2) + s(arc(x, y - 1, r * .74, 200, 250), B, 2.6);
  const pav = (x, y, k, rot) => solid('M-24-15Q-24-24-15-24H15Q24-24 24-15V15Q24 24 15 24H-15Q-24 24-24 15Z', x, y, rot, k, O, I, 3, p('M-20-14Q-20-21-13-21H11Q18-21 18-14V10Q18 17 11 17H-13Q-20 17-20 10Z', Y) + s('M-14-12C-6-16 4-16 11-13', B, 4));
  const patty = (x, y, r, q) => p(blob(x + 3, y + 3, r, q, .04, 12), I) + p(blob(x, y, r, q, .04, 12), O) + p(blob(x - .5, y - 1, r * .86, q, .05, 12), Y) + spread(x, y, r * .66, 7, r * .4, q).map(([a, b, u], i) => p(blob(a, b, 3 + 4 * u, i + q, .3, 6), O)).join('') + bits(x, y, r * .7, q + 2, 5, D, 3) + s(arc(x, y, r * .7, 195, 245), B, 3);
  Object.assign(DISH, {
    kanda_bhaji: ['Kanda bhaji', () => plate('green') + bhaji(72, 70, 29, 3) + bhaji(126, 62, 26, 7) + bhaji(64, 122, 27, 11) + bhaji(112, 108, 31, 15) + mint(144, 146, 28) + chilli(84, 160, 1.1, 8)],
    masala_corn: ['Masala corn', () => bowl(100, 100, 96, 'deep', O) + lentil(spread(102, 102, 76, 150, 11, 3), Y, O, 12.5) + ovals(spread(102, 102, 62, 12, 26, 9), ([x, y, u]) => cube(x, y, .42, u * 90, P, O)) + bits(102, 102, 64, 6, 12, I, 2.6) + cori(84, 82, 1.7, -20) + cori(122, 116, 1.6, 30) + lemon(136, 70, 1.3, 30)],
    jhal_muri: ['Jhal muri', () => bowl(100, 100, 96, 'yellow', B) + s(strokes(spread(103, 103, 74, 150, 10, 5), 4.5, 1.4, 1.4), Y, 8) + s(strokes(spread(103, 103, 74, 150, 10, 5), 4.5), W, 8) + ovals(spread(102, 102, 60, 14, 23, 7), ([x, y, u]) => nut(x, y, 1.2, u * 180)) + ovals(spread(102, 102, 62, 11, 26, 19), ([x, y, u]) => cube(x, y, .5, u * 90, O, I)) + chilli(86, 126, 1, -20) + cori(114, 84, 1.7, 10) + cori(78, 86, 1.3, -40) + onion(132, 126, 11, 1)],
    sundal: ['Coconut sundal', () => plate('leaf') + ovals(spread(100, 102, 58, 46, 14.5, 9), ([x, y]) => chana(x, y, 7.6)) + s(strokes(spread(100, 102, 56, 40, 10, 14), 7), L, 3.6) + s(strokes(spread(99, 101, 56, 40, 10, 14), 7), W, 3) + curryLeaves([84, 80, 1.5, -20], [118, 104, 1.4, 40], [88, 128, 1.3, 10]) + dryChilli(120, 76, 1.4, 24) + lemon(148, 148, 1.2, -40)],
    aloo_tikki: ['Aloo tikki', () => plate('slate') + patty(68, 74, 31, 3) + patty(124, 64, 30, 6) + patty(94, 124, 33, 9) + mint(150, 122, 25) + onion(56, 126, 11, 1) + onion(48, 114, 10, 1) + cori(98, 118, 1.6, 10)],
    ghugni: ['Ghugni', () => bowl(100, 100, 96, 'white', O) + swirl(103, 103, 74, 4, Y, 3, 6) + ovals(spread(102, 102, 68, 52, 14, 5), ([x, y]) => ball(x, y, 6.6, Y, I, .18)) + ovals([[76, 82, 1, 10, 2], [126, 92, 1, 40, 5], [96, 132, 1, -20, 7]], q => potato(...q)) + onion(118, 128, 12, 1.1) + onion(82, 112, 11, 1) + cori(104, 94, 1.8, 10) + lemon(138, 128, 1.1, -30)],
    pav_bhaji: ['Pav bhaji', () => plate('steel') + pav(132, 66, 1.15, 14) + pav(146, 118, 1.15, -8) + bowl(76, 104, 56, 'deep', O, swirl(76, 104, 44, 4, Y, 3, 6) + peas(spread(76, 104, 36, 8, 20, 6)) + cube(74, 98, 1.5, 14, B, Y) + cori(94, 118, 1.3, 20) + cori(56, 116, 1.1, -30)) + onion(124, 156, 12, 1.1) + onion(110, 164, 11, 1) + lemon(98, 42, 1.1, 160)],
    varan_bhaat: ['Varan bhaat', () => plate('leaf') + mound(80, 84, 54, { seed: 61 }) + dal(130, 122, 48, 'steel', 21) + lemon(72, 146, 1.2, 10) + curryLeaves([76, 76, 1.4, -20])],
    methi_thepla: ['Methi thepla and curd', () => plate('white') + roti(80, 80, 50, 51) + bits(80, 80, 44, 3, 22, D, 4) + roti(98, 116, 48, 57) + bits(98, 116, 42, 8, 24, D, 4) + coconut(148, 70, 29, 'deep') + chilli(150, 134, 1.1, 60)],
    dal_dhokli: ['Dal dhokli', () => bowl(100, 100, 96, 'steel', Y) + swirl(103, 103, 74, 6, O, 2.6, 7) + ovals([[70, 72, 1.5, 32], [116, 62, 1.5, 58], [142, 96, 1.5, 20], [94, 100, 1.6, 48], [64, 118, 1.5, 70], [124, 136, 1.5, 36], [90, 144, 1.4, 12]], ([x, y, k, r]) => solid('M0-15L20 0 0 15-20 0Z', x, y, r, k, B, O, 2.6, s('M-7-3L2-8', W, 2.4) + s('M2 6h.1M8-1h.1M-6 3h.1', O, 2.6))) + ovals(spread(102, 102, 62, 8, 30, 3), ([x, y, u]) => nut(x, y, 1.1, u * 180)) + cori(108, 82, 1.6, 20) + cori(80, 128, 1.4, -30) + s(dots(spread(102, 102, 64, 14, 18, 8)), I, 2.8)],
    chicken_kolhapuri: ['Chicken kolhapuri and rice', () => plate('yellow') + mound(74, 74, 56, { seed: 67 }) + gravy(114, 118, 60, { seed: 23 }) + leg(108, 94, 1.25, 8) + leg(102, 136, 1.25, -14) + dryChilli(150, 112, 1.3, 60) + cori(82, 112, 1.5, -20) + cori(138, 140, 1.4, 40) + s(dots(spread(114, 118, 52, 16, 14, 8)), I, 2.8)],
    khichuri: ['Bengali khichuri', () => plate('green') + mound(98, 100, 70, { seed: 71, main: Y, side: O, len: 3, w: 3.6, dense: .66, mix: [[B, 5, 2]] }) + ovals([[74, 78, 1.2, 10, 2], [126, 112, 1.2, 40, 5], [88, 132, 1.1, -20, 7]], q => potato(...q)) + floret(116, 74, 1.15, -10) + floret(70, 112, 1.05, 24) + peas(spread(98, 100, 52, 12, 24, 5)) + cori(100, 100, 1.7, 10) + chilli(116, 144, 1.1, -14)],
    alur_dom_roti: ['Alur dom and roti', () => plate('deep') + foldRoti(66, 62, 1.35, -20, 3) + foldRoti(50, 98, 1.25, -56, 8) + bowl(118, 116, 58, 'white', O, swirl(118, 116, 46, 4, Y, 3, 6) + ovals([[100, 98, 1.45, 10, 2], [136, 98, 1.4, 40, 5], [104, 134, 1.4, -20, 7], [138, 132, 1.45, 60, 9]], q => potato(...q)) + cori(120, 114, 1.5, 10)) + chilli(146, 48, 1, 30)],
    dalma_rice: ['Dalma and rice', () => plate('leaf') + mound(76, 80, 52, { seed: 73 }) + bowl(126, 118, 52, 'deep', Y, swirl(126, 118, 40, 4, O, 2.6, 5) + ovals([[108, 104, .9, 14], [140, 104, .9, 40], [124, 134, .9, -20]], q => cube(...q, O, I)) + ovals([[126, 112, 1, 10, 2], [146, 126, .9, 40, 5], [106, 126, .9, -20, 7]], q => potato(...q)) + s(strokes(spread(126, 118, 34, 14, 12, 4), 6), W, 2.8) + cori(126, 98, 1.2, 0)) + dryChilli(76, 150, 1.4, 10)],
    egg_jhol_rice: ['Egg jhol and rice', () => plate('steel') + mound(74, 76, 54, { seed: 79 }) + gravy(114, 116, 60, { seed: 29, main: Y, edge: O, oil: O }) + egg(96, 128, 1.36, -40) + egg(134, 98, 1.36, -30) + ovals([[128, 136, 1.2, 10, 2], [92, 96, 1.1, 40, 5]], q => potato(...q)) + cori(116, 114, 1.7, 20) + chilli(146, 142, 1, 50)],
    macher_jhol_rice: ['Macher jhol and rice', () => plate('slate') + mound(126, 70, 52, { seed: 83 }) + gravy(88, 116, 60, { seed: 31, main: O, edge: Y }) + fish(66, 104, 1.15, -20) + fish(112, 128, 1.2, 14) + potato(84, 146, 1.2, 10, 2) + potato(100, 92, 1.1, 40, 5) + chilli(128, 100, 1.1, -30) + cori(82, 118, 1.5, 0)]
  });
  Object.assign(ITEM, {
    snack: ['Snacks', () => plate('yellow') + bhaji(70, 78, 27, 3) + bhaji(118, 72, 24, 7) + bhaji(78, 128, 26, 11) + bhaji(116, 116, 22, 15) + chai(146, 134, 30)],
    west_indian: ['West Indian', () => DISH.pav_bhaji[1]()], east_indian: ['East Indian', () => DISH.macher_jhol_rice[1]()]
  });

  /* ---------- Plates without food ---------- */
  /* A steel katori with its lid on: green knob, marigold petals painted round it. n petals, k their size. */
  const petals = (x, y, k, n, col) => at(x, y, 0, k, Array.from({ length: n }, (_, i) => `<path transform="rotate(${f(i * 360 / n)})" d="M0-9C-5.500-12-4.500-16.500 0-19 4.500-16.500 5.500-12 0-9Z" fill="${col}"/>`).join(''));
  const lid = (x, y, r, inner = petals(x - r * .045, y - r * .045, r / 30, 8, G)) => c(x + r * .1, y + r * .11, r, D) + c(x, y, r, L) + c(x - r * .015, y - r * .015, r * .965, S) + s(arc(x, y, r * .91, 190, 250), W, r * .07) + c(x + r * .035, y + r * .035, r * .84, E) + ball(x, y, r * .82, W, L, .12)
    + inner + s(arc(x, y, r * .72, 198, 250), L, r * .05) + c(x + r * .05, y + r * .06, r * .25, E) + ball(x - r * .02, y - r * .02, r * .27, G, D, .16) + s(arc(x - r * .04, y - r * .04, r * .14, 190, 265), M, r * .055);
  const lidded = () => plate('leaf') + [[45, 91, 25], [76, 47, 26.5], [130, 48, 26.5], [161, 91, 25], [101, 129, 42]].map(q => lid(...q)).join('');
  const lidPlate = () => plate('leaf') + lid(100, 100, 63, petals(97.2, 97.2, 2.35, 12, B) + petals(97.2, 97.2, 1.95, 12, Y));
  /* Plaited floor of the basket, cut to a circle */
  const mat = (r, g, col, w) => { let d = ''; const n = Math.ceil(r / g); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const o of [-.22, .22]) { const h = (i + j) % 2, u = (i + (h ? 0 : o)) * g, v = (j + (h ? o : 0)) * g, l = Math.min(g * .3, Math.sqrt(Math.max(0, r * r - (h ? v : u) ** 2)) - Math.abs(h ? u : v)); if (l > 1) d += h ? `M${f(u - l)} ${f(v)}h${f(l * 2)}` : `M${f(u)} ${f(v - l)}v${f(l * 2)}`; } return s(d, col, w); };
  const emptyBasket = () => c(100, 100, 98, L) + c(100, 100, 95, O) + s([88, 80].map((r, j) => Array.from({ length: 30 }, (_, i) => { const a = (i * 12 + j * 6) * RAD; return `M${f(100 + r * Math.cos(a))} ${f(100 + r * Math.sin(a))}l${f(-7 * Math.sin(a))} ${f(7 * Math.cos(a))}`; }).join('')).join(''), Y, 5)
    + c(100, 100, 73, I) + s(Array.from({ length: 24 }, (_, i) => { const a = i * 15 * RAD; return `M${f(100 + 60 * Math.cos(a))} ${f(100 + 60 * Math.sin(a))}l${f(-7 * Math.sin(a))} ${f(7 * Math.cos(a))}`; }).join(''), O, 4) + c(104.500, 104.500, 50, Y) + at(104.500, 104.500, 20, 1, mat(46, 15, O, 3.6))
    + at(2.4, 2.8, 0, 1, curryLeaf(112, 96, 2.2, -34, I, I)) + curryLeaf(112, 96, 2.2, -34, D, G);
  const spoon = (x, y, k, rot) => { const d = 'M-34 0C-34-13-20-17-8-15 4-13 10-5 18-3.500L56-3.800C63-3.800 63 3.800 56 3.800L18 3.500C10 5 4 13-8 15-20 17-34 13-34 0Z'; return solid(d, x, y, rot, k, L, E, 3, p('M-29.500 0C-29.500-10-18-13-8-11 0-9 5-4 5 0 5 4 0 9-8 11-18 13-29.500 10-29.500 0Z', S) + p('M-27 3C-24 10-15 11-8 9-1 7 3 3 3 0-4 4-16 6-27 3Z', O) + s('M18-.8H54', W, 2.2) + s('M-25-2C-24-7-18-9-12-8.500', W, 2.6)); };
  const cleanPlate = () => { const g = [[112, 60, .75], [92, 76, .1], [76, 148, .95], [100, 152, .15], [136, 74, .5]], q = [[38, 128, 226, 6.5], [44.5, 122, 262, 10], [51.500, 130, 240, 10.500], [58, 138, 274, 8], [63.500, 156, 214, 5], [51.500, 246, 270, 4], [38, 234, 254, 3.500]], w = (k, col, o) => q.map(([r, a, b, h]) => curl(100 + o, 102 + o, r, a, b, h + k, col)).join('');
    return plate('white') + w(1.6, Y, 1.1) + w(0, O, 0) + s(arc(100, 102, 46, 146, 214) + arc(100, 102, 56.500, 172, 226), Y, 2) + s(dots([[58, 118], [48, 96], [66, 74], [86, 50]]), I, 3)
      + s(strokes(g, 9, 1.4, 1.6), L, 4.8) + s(strokes(g, 9), W, 4.4) + spoon(118, 115, 1.08, 40); };
  const cache = {};
  const draw = (id, set) => { const k = set[id]; return cache[id] || (cache[id] = svg(k ? k[1]() : cover(), k ? k[0] : 'Covered plate')); };
  const once = (key, fn, label) => cache[key] || (cache[key] = svg(fn(), label));
  return {
    thali: o => thali(0, true, o), full: (n = 15, o) => thali(n, false, o),
    lidded: () => once('+thali', lidded, 'A thali with every lid on'), lid: () => once('+lid', lidPlate, 'A dish with its lid on'),
    emptyBasket: () => once('+basket', emptyBasket, 'An empty basket'), cleanPlate: () => once('+clean', cleanPlate, 'A finished plate'),
    dish: id => draw(id, DISH), item: id => id === 'fridge' ? cache.fridge || (cache.fridge = TALL()) : draw(id, ITEM) };
})();
