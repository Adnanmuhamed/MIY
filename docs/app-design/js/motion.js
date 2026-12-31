/* Motion: "served from above". Things slide and turn on the table; words and buttons are ready at once.
   Everything goes through move(), which does nothing for people who asked for less motion. Rules: docs/DESIGN.md 9, docs/v3/7-motion.md. */
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const EASE = { land: 'cubic-bezier(.16,1,.3,1)', slide: 'cubic-bezier(.2,.8,.2,1)', leave: 'cubic-bezier(.4,0,1,1)' };
const move = (el, frames, ms, ease = 'land', delay = 0) => !el || calm() ? null : el.animate(frames, { duration: ms, easing: EASE[ease], delay, fill: 'backwards' });
const after = (a, f) => a ? a.finished.then(f, f) : f();

/* A. One plate, two screens. The screen that receives it marks the picture's box data-land and the field it lies in data-stage.
   App.go('dish', { slot }, { plate: tappedPlate }) does the rest. */
const boxOf = p => { const r = p && p.getBoundingClientRect(); return r && r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2, w: p.offsetWidth } : null; };
function landPlate(from, el) {
  const p = $('[data-land] .plate', el) || $('.plate[data-land]', el), to = boxOf(p); if (!from || !to || calm()) return false;
  const stage = p.closest('[data-stage]') || p.parentNode, was = [stage.style.overflow, stage.style.zIndex];
  stage.style.overflow = 'visible'; stage.style.zIndex = 1;
  after(move(p, [{ translate: `${from.x - to.x}px ${from.y - to.y}px`, scale: from.w / to.w, transform: 'rotate(-40deg)' }, { translate: '0 0', scale: 1, transform: 'none' }], 400), () => { [stage.style.overflow, stage.style.zIndex] = was; });
  return true;
}
/* B. Rows settle */
function settleRows(root, paint) {
  const all = () => new Map($$('section,[data-row]', root).map(x => [x.dataset.row || $('h2', x).textContent.replace(/\d/g, ''), x])), top = x => x.getBoundingClientRect().top, H = root.closest('.screen').getBoundingClientRect();
  const was = new Map([...all()].map(([k, x]) => [k, top(x)]));
  paint(); if (calm()) return;
  const now = all(), d = new Map([...now].map(([k, x]) => [k, was.has(k) ? was.get(k) - top(x) : 0])), key = new Map([...now].map(([k, x]) => [x, k])), jobs = [];
  now.forEach((x, k) => {
    const up = x.dataset.row && key.get(x.closest('section')), y = d.get(k) - (up ? d.get(up) : 0), t = top(x); if (Math.abs(y) < 1 || t > H.bottom || t + y < H.top - 400) return;
    jobs.push([x, y]);
  });
  const shrink = Math.max(0, ...jobs.map(j => j[1]));
  if (shrink) $$('section', root).forEach(s => { s.style.boxShadow = `0 ${shrink}px 0 ${getComputedStyle(s).backgroundColor}`; setTimeout(() => s.style.boxShadow = '', 260); });
  jobs.forEach(([x, y]) => move(x, [{ transform: `translateY(${y}px)` }, { transform: 'none' }], 240, 'slide'));
}
/* C. food lands, always from the options' side, however far the plate has turned */
function landFood(g, spin, turn) {
  const a = (turn - (parseFloat(getComputedStyle(spin).getPropertyValue('--at')) || 135)) * Math.PI / 180, x = 32 * (-Math.cos(a) - Math.sin(a)), y = 32 * (Math.cos(a) - Math.sin(a));
  move(g, [{ transform: `translate(${x}px,${y}px) rotate(-24deg) scale(1.12)`, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'none', opacity: 1 }], 360);
}
/* D. swap */
function swapPlate(slot, change) {
  const find = () => $('[data-land] .plate', App.live()) || $(`[data-f="row:${slot}"] .plate`, App.live());
  const ghost = find()?.cloneNode(true); change(); const p = find(); if (!ghost || !p || calm()) return;
  const w = p.offsetWidth; p.before(ghost);
  after(move(ghost, [{ transform: 'none' }, { transform: `translateX(${-w}px) rotate(-60deg)` }], 200, 'leave'), () => ghost.remove());
  move(p, [{ transform: `translateX(${w}px) rotate(60deg)` }, { transform: 'none' }], 400, 'land', 80);
}
/* E. sheet */
const off = () => 'translateY(100%)';
const sheetIn = s => move($('.sheet', s), [{ transform: off() }, { transform: 'none' }], 280, 'slide');
function sheetOut(s) {
  const p = $('.sheet', s); s.inert = true; s.style.pointerEvents = 'none'; s.classList.add('out');
  const a = move(p, [{ transform: p.style.transform || 'none' }, { transform: off() }], 200, 'leave');
  after(a, () => s.remove());
}
function dragClose(p) {
  const g = $('.sheet-top', p); let y0 = null, t0 = 0, dy = 0;
  g.onpointerdown = e => { if (e.target.closest('button')) return; y0 = e.clientY; t0 = e.timeStamp; dy = 0; g.setPointerCapture(e.pointerId); };
  g.onpointermove = e => { if (y0 !== null) p.style.transform = `translateY(${dy = Math.max(0, e.clientY - y0)}px)`; };
  g.onpointerup = g.onpointercancel = e => {
    if (y0 === null) return; y0 = null;
    if (e.type === 'pointerup' && (dy > 96 || dy > 24 && dy / (e.timeStamp - t0) > .5)) return closeSheet();
    p.style.transform = ''; move(p, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], 200, 'slide');
  };
}
/* F. Tray slide between two questions. In show(), after def.render(); old is the screen that leaves. */
function slideTray(old, el, back) {
  if (calm()) return;
  el.style.background = 'none'; $$('.stage>*', old).forEach(x => x.style.visibility = 'hidden');
  after(move($('.tray', el), [{ transform: `translateX(${back ? -100 : 100}%)` }, { transform: 'none' }], 280, 'slide'), () => el.style.background = '');
}
/* G. Small ones. countTo: a number changes and slides 30% into place; pop: a tick lands */
const countTo = (el, n) => { if (!el || el.textContent === String(n)) return; const up = +el.textContent < n; el.textContent = n; move(el, [{ transform: `translateY(${up ? -30 : 30}%)` }, { transform: 'none' }], 160, 'slide'); };
const popTick = el => move(el && ($('.tick', el) || el), [{ transform: 'scale(.4)' }, { transform: 'none' }], 140, 'slide');
