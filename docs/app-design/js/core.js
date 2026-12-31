/* Core: saved answers, screen router, and the shared pieces every screen uses. */

/* ---------- Saved answers. Key and shapes are the approved ones and must not change. ---------- */
const Store = (() => {
  const A = 'miy_onboarding_15_v1', B = 'miy_app_v2';
  const mem = {}, unsaved = {};
  const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v), map = v => isMap(v) ? v : {}, arr = v => Array.isArray(v) ? v : [];
  /* When the phone's storage is blocked or full, the newest copy lives in memory and is the one to read. */
  const read = k => { if (unsaved[k]) return mem[k]; try { return map(JSON.parse(localStorage.getItem(k)) ?? mem[k]); } catch { return map(mem[k]); } };
  const write = (k, v) => { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); unsaved[k] = false; } catch { unsaved[k] = true; } };

  /* An answer counts only when it has the approved shape, so old or damaged data asks the question again instead of breaking a screen. */
  const DAYIDS = 'Mon Tue Wed Thu Fri Sat Sun'.split(' '), one = ids => v => ids.includes(String(v)) ? String(v) : undefined;
  const some = ids => v => { const l = [...new Set(arr(v))].filter(x => ids.includes(x)); return l.length || (Array.isArray(v) && !v.length) ? l : undefined; };
  /* A list of known choices that can also hold words the person typed, such as a shop that is not listed */
  const typed = ids => v => { const l = [...new Set(arr(v).filter(x => typeof x === 'string').map(x => x.trim().slice(0, 40)).filter(Boolean))]; return l.length || (Array.isArray(v) && !v.length) ? [...l.filter(x => ids.includes(x)), ...l.filter(x => !ids.includes(x))] : undefined; };
  const FOODS = ['karnataka', 'tamil', 'andhra', 'kerala', 'north', 'punjabi', 'maharashtra', 'gujarati', 'bengali', 'mix', 'indo_chinese', 'tibetan', 'italian', 'american', 'mexican', 'japanese', 'thai', 'middle_eastern', 'continental'];
  /* Q10 used to hold one region. An older answer becomes the kitchens of that region. */
  const OLD10 = { south_indian: ['karnataka', 'tamil', 'andhra', 'kerala'], north_indian: ['north', 'punjabi'], west_indian: ['maharashtra', 'gujarati'], east_indian: ['bengali'], mix: ['mix'] };
  const SHAPE = {
    q1: some(['save_money', 'order_out_less', 'eat_healthier', 'save_time', 'learn_to_cook', 'waste_less_food']), q2: typed(['instamart', 'zepto', 'blinkit', 'bigbasket', 'local_market']),
    q3: v => { const n = parseInt(v, 10); return n >= 1 && n <= 12 ? String(n) : undefined; }, q4: some(['breakfast', 'lunch', 'snack', 'dinner']), q5: some(DAYIDS), q6: one(['vegan', 'veg', 'egg', 'non_veg']),
    q7: v => isMap(v) ? { days: some(DAYIDS)(v.days) || [], none: !!v.none } : Array.isArray(v) ? [] : undefined,
    q8: v => isMap(v) && Array.isArray(v.items) ? { items: v.items.filter(x => typeof x === 'string'), otherText: typeof v.otherText === 'string' ? v.otherText : '' } : undefined,
    q9: v => Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()) : undefined,
    q10: v => typeof v === 'string' ? OLD10[v] : typed(FOODS)(v), q11: some(['quick', 'one_pot', 'cook_once_eat_twice', 'ghar_jaisa', 'light', 'restaurant_style']),
    q12: some(['gas', 'induction', 'cooker', 'mixer', 'wet_grinder', 'microwave', 'oven', 'air_fryer', 'rice_cooker', 'idli_steamer']), q13: typed(['rice', 'atta', 'dal', 'oil', 'masalas']),
    /* A target can hold a macro split in percent, and can go without a daily number (free: true) */
    q14: v => { if (!isMap(v) || !['simple', 'custom'].includes(v.mode)) return undefined; const cal = v.mode === 'custom' && v.calories >= 1200 && v.calories <= 4000 ? Number(v.calories) : null, m = map(v.split), ok = ['protein', 'carbs', 'fat'].every(k => m[k] >= 0 && m[k] <= 100);
      return v.mode === 'simple' || !ok ? { mode: v.mode, calories: cal } : { mode: 'custom', calories: v.free ? null : cal, free: !!v.free, style: ['balanced', 'high_protein', 'low_carb'].includes(v.style) ? v.style : 'custom', split: { protein: +m.protein, carbs: +m.carbs, fat: +m.fat } }; },
    q15: v => typeof v === 'number' && v >= 1500 && v <= 24000 ? v : undefined
  };
  const answers = () => { const d = { ...read(A) }; Object.keys(SHAPE).forEach(k => { if (!(k in d)) return; const v = SHAPE[k](d[k]); if (v === undefined) delete d[k]; else d[k] = v; }); return d; };
  const state = () => {
    const s = { ...read(B) };
    ['cooked', 'cookedAs', 'cookedOn', 'prepDone', 'undoSession', 'swaps', 'mine', 'moved', 'skipped', 'auto', 'ticks', 'got', 'gone', 'ownDish', 'reminders', 'lastWeek', 'weekOnly', 'cooking', 'sessions', 'upcoming'].forEach(k => { if (s[k] && !isMap(s[k])) delete s[k]; });
    ['kept', 'dropped'].forEach(k => { if (s[k] && !Array.isArray(s[k])) delete s[k]; });
    ['mealsEver', 'weeksEver', 'weekVisits'].forEach(k => { if (k in s && !(s[k] >= 0)) delete s[k]; });
    if (s.weekFrom && !(/^\d{4}-\d\d-\d\d$/.test(s.weekFrom) && Date.parse(s.weekFrom))) delete s.weekFrom;
    if (s.own) s.own = arr(s.own).filter(x => isMap(x) && typeof x.text === 'string' && x.id);
    if (s.sessions) s.sessions = Object.fromEntries(Object.entries(s.sessions).filter(([, x]) => isMap(x) && typeof x.dish === 'string').map(([k, x]) => [k, { ...x, step: Math.max(0, parseInt(x.step, 10) || 0),
      timers: Object.fromEntries(Object.entries(map(x.timers)).filter(([, t]) => isMap(t) && (t.over || (t.total > 0 && (t.end > 0 || t.left >= 0))))) }]));
    if (s.cooking) s.cooking = { ...s.cooking, step: Math.max(0, parseInt(s.cooking.step, 10) || 0),
      timers: Object.fromEntries(Object.entries(map(s.cooking.timers)).filter(([, t]) => isMap(t) && (t.over || (t.total > 0 && (t.end > 0 || t.left >= 0))))) };
    if ('name' in s && typeof s.name !== 'string') delete s.name;
    return s;
  };
  const BY_SLOT = ['cooked', 'cookedAs', 'cookedOn', 'prepDone', 'swaps', 'mine', 'moved', 'skipped', 'auto', 'ticks', 'got', 'gone', 'ownDish', 'sessions'];   /* one entry for each meal or item */
  const answer = n => answers()['q' + n];
  const setAnswer = (n, v) => { const d = answers(); if (v === undefined) delete d['q' + n]; else d['q' + n] = v; write(A, d); };
  const needsQ7 = () => ['egg', 'non_veg'].includes(answer(6));
  /* A saved empty list on Q9 or Q13 means the person tapped Skip: that is an answer. */
  const answered = n => {
    const v = answer(n);
    if (n === 7 && !needsQ7()) return true;
    if (v === undefined || v === null || v === '') return false;
    if (n === 9 || n === 13) return Array.isArray(v);
    if (n === 7) return !!v.none || (v.days || []).length > 0;
    if (n === 8) return v.items.length > 0 && !(v.items.length === 1 && v.items[0] === 'others' && !v.otherText.trim());   /* the same rule as its Continue button */
    if (n === 14) return v.mode === 'simple' || ((!!v.calories || !!v.free) && (!v.split || v.split.protein + v.split.carbs + v.split.fat === 100));
    return Array.isArray(v) ? v.length > 0 : true;
  };
  const list = () => Array.from({ length: 15 }, (_, i) => i + 1);
  return {
    answers, answer, setAnswer, answered, needsQ7,
    count: () => list().filter(n => answered(n) && !(n === 7 && !needsQ7() && !answered(6))).length,
    any: () => Object.keys(answers()).length > 0,
    complete: () => list().every(answered),
    firstOpen: () => list().find(n => !answered(n)) || 0,
    state,
    get blocked() { return !!(unsaved[A] || unsaved[B]); },                /* true when this browser will not keep anything */
    patch: o => write(B, { ...state(), ...o }),
    clear: () => { write(A, {}); write(B, {}); },
    all: () => [read(A), read(B)], putAll: ([a, b]) => { write(A, a); write(B, b); },   /* for Undo after a clear */
    /* Undo one change. was and after are all() from just before and just after it. Only what that change touched goes back,
       so a grocery ticked or a timer started since then stays. */
    takeBack(was, after) {
      const same = (x, y) => JSON.stringify(x) === JSON.stringify(y), keys = (x, y) => [...new Set([...Object.keys(x), ...Object.keys(y)])];
      const revert = (now, a, b, deep) => { const out = { ...now }; keys(a, b).filter(k => !same(a[k], b[k])).forEach(k => {
        if (deep && BY_SLOT.includes(k)) out[k] = revert(map(now[k]), map(a[k]), map(b[k])); else if (a[k] === undefined) delete out[k]; else out[k] = a[k]; }); return out; };
      write(A, revert(read(A), was[0], after[0])); write(B, revert(read(B), was[1], after[1], true));
    }
  };
})();

/* ---------- Small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* For words a person typed: like esc(), and a run of 16 letters or more may break, so it never pushes a screen sideways. Not for attributes. */
const soft = s => String(s).split(/(\S{16,})/).map((x, i) => i % 2 ? [...x].map((c, j) => (j && j % 8 === 0 ? '<wbr>' : '') + esc(c)).join('') : esc(x)).join('');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAYNAME = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const sortDays = d => DAYS.filter(x => (d || []).includes(x));
const todayId = () => DAYS[(new Date().getDay() + 6) % 7];
/* "Mon to Fri" for a run of three or more, otherwise "Mon, Wed and Sat" */
const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const dayText = (d, full) => {
  const s = sortDays(d), i = s.map(x => DAYS.indexOf(x)), nm = x => full ? DAYNAME[x] : x;
  if (s.length === 7) return 'every day';
  return s.length > 2 && i[i.length - 1] - i[0] === i.length - 1 ? nm(s[0]) + ' to ' + nm(s[s.length - 1]) : andList(s.map(nm));
};
/* The heading font has no rupee sign, so it is drawn. Screen readers hear the whole amount. */
const RUPEE = '<svg class="rs" viewBox="3.5 1.5 17 21" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3c6.7 0 6.7-10 0-10"/></svg>';
const money = n => `<span role="text" aria-label="${n} rupees"><span aria-hidden="true" style="white-space:nowrap">${RUPEE}${Number(n).toLocaleString('en-IN')}</span></span>`;
/* Read a message aloud once. The line itself is always on the page, so screen readers never miss it. */
const say = t => { const r = $('#say'); if (!r) return; r.textContent = ''; setTimeout(() => { r.textContent = t; }, 60); };
/* Put focus on the heading of a screen without scrolling or drawing a ring */
const focusTop = el => { const h = el && $('h1', el); if (h) { h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); } };
/* The second half of a double tap must not land on whatever has just appeared under the finger: only a second tap on the same
   spot right after something changed is dropped. Keys are not affected. settle(700) holds that spot for longer. */
let settledAt = 0, tapped = { t: -1e4, x: 0, y: 0 };
const settle = (ms = 320) => { settledAt = Math.max(settledAt, performance.now() + ms); };
document.addEventListener('click', e => {
  if (!e.detail) return; const same = e.timeStamp - tapped.t < Math.max(320, settledAt - tapped.t) && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 24, early = same && e.timeStamp < settledAt;
  if (!early) tapped = { t: e.timeStamp, x: e.clientX, y: e.clientY };
  if (early) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener('touchstart', () => {}, { passive: true });          /* lets iPhones show the pressed look */
/* Whether the page around us allows something. Asking when it doesn't would log an error. */
const allowed = what => { try { return !document.featurePolicy || document.featurePolicy.allowsFeature(what); } catch { return true; } };
const buzz = ms => { try { navigator.userActivation?.hasBeenActive !== false && navigator.vibrate && navigator.vibrate(ms); } catch {} };

/* ---------- Router ----------
   App.register(name, { label, render(el, params), tab, phoneNav })
   tab: 'week' | 'groceries' | 'you' shows the navigation with that place marked. phoneNav:false hides it on phones only.
   Screens fill el themselves. el is the scroller; el.style and el.classList are theirs. */
/* The five places in the floating bar: This week, Next week, Cook, Groceries, You */
const NAV = [['week', 'home', 'This week'], ['next', 'calendar', 'Next week'], ['cook', 'pot', 'Cook'], ['groceries', 'basket', 'Groceries'], ['you', 'person', 'You']];
const App = (() => {
  const screens = {}, hooks = [];
  let current = null, trail = [], params = {};
  const view = () => $('#view'), live = () => $('.screen:not([inert])');
  const phone = () => true;                                /* a phone app on every screen */
  function chrome() {
    const d = screens[current] || {}, nav = $('#nav'), on = !!d.tab && !(d.phoneNav === false && phone());
    nav.hidden = !on; document.body.dataset.screen = current; document.body.classList.toggle('has-nav', on);
    if (!on) return;
    if (!nav.firstChild) nav.innerHTML = `<button class="mark" data-to="week" aria-label="Meal It Yourself, this week"><i></i><span>Meal It Yourself</span></button>
      <div class="nav-l">${NAV.map(([k, , l]) => `<button data-to="${k}" aria-label="${l}"><i></i></button>`).join('')}</div>
      <div class="nav-r"><button class="pill" data-demo>Demo</button></div>`;
    $$('.nav-l button', nav).forEach(b => { const on = b.dataset.to === d.tab; $('i', b).innerHTML = b.dataset.to === 'you' ? fullPlate(Store.count(), 'nav-me') : icon(NAV.find(x => x[0] === b.dataset.to)[1], 26, on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  }
  /* Addresses: #week, #q3, and with a meal or a dish #dish-Tue-dinner, #dish-lemon_rice, #cook-Tue-dinner, so a reload keeps the place */
  const address = (n, p = {}) => '#' + n + (p.slot ? '-' + p.slot : p.id ? '-' + p.id : p.edit ? '-edit' : p.mode === 'signin' ? '-in' : p.week === 'next' ? '-next' : '');
  const parse = h => { const [, n, x] = h.replace(/^#/, '').match(/^([a-z]+\d*)(?:-([\w-]+))?$/) || []; return !screens[n] ? null : [n, !x ? {} : x === 'edit' && /^q/.test(n) ? { edit: true } : x === 'in' && (n === 'signin' || n === 'email') ? { mode: 'signin' } : x === 'next' && n === 'groceries' ? { week: 'next' } : /^[A-Z][a-z]{2}-(breakfast|lunch|snack|dinner)$/.test(x) ? { slot: x } : typeof DISHES === 'object' && DISHES[x] ? { id: x } : {}]; };
  function show(name, p, how, y, from) {
    const def = screens[name]; if (!def) return;
    closeSheet(true, true); $$('.toast').forEach(t => { if (!$('button', t) || /^q\d/.test(name)) t.remove(); }); settle();         /* a message with Undo stays */
    const old = $$('.screen'), was = live();
    const el = document.createElement('section');
    el.className = 'screen'; el.dataset.name = name; el.setAttribute('aria-label', def.label || name);
    params = p || {}; current = name; chrome();
    view().append(el);
    def.render(el, params);
    if (current !== name || !el.isConnected) return;       /* render() redirected */
    const ask = /^q\d/, tray = how !== 'none' && was && ask.test(name) && ask.test(was.dataset.name);
    const landed = from && landPlate(from, el);                                                                  /* the plate that was tapped travels, so the screen itself doesn't slide */
    el.classList.add('enter-' + (how === 'none' || tray || landed ? 'n' : how === 'back' ? 'b' : 'f'));
    if (tray) slideTray(was, el, how === 'back');
    el.addEventListener('scroll', () => { const k = $('.keep', el), h = $('h1', el); if (!k || !h) return; const on = el.scrollTop > 8 && h.getBoundingClientRect().top - el.getBoundingClientRect().top < 84; if (on) k.dataset.title = h.textContent.replace(/\s+/g, ' ').trim(); k.classList.toggle('bar', on); }, { passive: true });
    old.forEach(o => { o.inert = true; o.setAttribute('aria-hidden', 'true'); o.style.zIndex = -1; setTimeout(() => o.remove(), 300); });
    if (old.length || window === window.top) focusTop(el); el.scrollTop = y || 0;      /* a page inside another one must not take the keyboard before it is used */
    const hash = address(name, params); if (location.hash !== hash) { try { history.replaceState(history.state, '', hash); } catch {} }
    document.title = (def.label ? def.label + ', ' : '') + 'Meal It Yourself';
    if (Store.state().editing && name !== 'q' + Store.state().editing.n) Store.patch({ editing: null });
    hooks.forEach(f => f(name)); settle(); dock(); const t = $('.toast'); t && t.hurry && t.hurry();
  }
  /* The phone's own back button: one spare history entry catches it, then it does what Back on the screen does. */
  let armed = false;
  function arm() { if (armed || !(trail.length || sheetState || (live() && $('[data-back],[data-close]', live())) || current === 'groceries' || current === 'you')) return; try { history.pushState({ spare: 1 }, '', address(current, params)); armed = true; } catch {} }
  function phoneBack(e) {
    if (e.state && e.state.spare) { armed = true; return; }
    if (!e.state || !e.state.base) return;                 /* a typed address: hashchange deals with it */
    armed = false;
    const b = live() && $('[data-back],[data-close]', live());
    if (sheetState) closeSheet(); else if (b) b.click(); else API.back(current === 'week' || current === 'welcome' ? undefined : 'week');
    try { history.replaceState(history.state, '', address(current, params)); } catch {}
    arm();
  }
  const API = {
    arm, phone, live,
    register(name, def) { screens[name] = def; },
    onShow(f) { hooks.push(f); },
    /* go(name, params, { replace:true, how:'back'|'none', plate: the tapped .plate }) */
    go(name, p, o = {}) { if (current && !o.replace) trail.push([current, params, live() ? live().scrollTop : 0]); show(name, p, o.how, 0, boxOf(o.plate)); arm(); },
    /* back(fallback): previous screen at the same place on the page, or the fallback when there is none */
    back(fallback) { const t = trail.pop(); t ? show(t[0], t[1], 'back', t[2]) : fallback && show(fallback, {}, 'back'); },
    reset() { trail = []; },
    mark() { try { history.replaceState(history.state, '', address(current, params)); } catch {} },          /* the address follows a choice inside a screen */
    /* Carry on where answers are missing. One missing in the middle is asked on its own, so nobody walks through the rest again. */
    resume() { const n = Store.firstOpen(); if (!n) return API.go('plan'); let gap = false; for (let i = n; i < 16; i++) if (Store.answered(i) && !(i === 7 && !Store.answered(6))) gap = true; API.go('q' + n, gap ? { edit: true } : {}); },
    /* Draw the same screen again, at the same place on the page */
    redraw() { const y = live() ? live().scrollTop : 0; show(current, params, 'none', y); },
    get current() { return current; }, get params() { return params; }, screens,
    start() {
      try { history.replaceState({ base: 1 }, ''); } catch {}
      const h = parse(location.hash), s = Store.state();
      h ? show(h[0], h[1], 'none') : show(Store.complete() && (s.seenPlan || s.signedIn) ? 'week' : 'welcome', {}, 'none');      /* a saved week opens on the week */
      addEventListener('popstate', phoneBack);
      addEventListener('hashchange', () => { const h = parse(location.hash); if (h && location.hash !== address(current, params)) API.go(h[0], h[1]); });
      let was = phone(); addEventListener('resize', () => { if (was !== phone()) { was = phone(); chrome(); } });
    }
  };
  document.addEventListener('click', e => { const b = e.target.closest('#nav [data-to]'); if (b && b.dataset.to !== current) {
    const k = b.dataset.to, w = k === 'cook' || k === 'next' ? Loop.load() : null;
    if (k === 'cook' && !w.none && !Loop.live().length && (w.held || !w.next)) return toast(w.held ? 'Name your dish first, then mark it cooked.' : 'Nothing left to cook this week.');
    trail = []; API.go(b.dataset.to, {}, { how: 'none' }); } });
  return API;
})();

/* ---------- Sheet (bottom on phones, right-hand panel from 600px) and toast ---------- */
let sheetState = null;
/* openSheet({ title, html, label, wire(sheet), onClose, closeButton }) */
function openSheet({ title, html, label, onClose, wire, closeButton = true }) {
  const from = sheetState ? sheetState.from : document.activeElement, s = document.createElement('div');
  closeSheet(true, true); $$('.toast').forEach(t => { if (!$('button', t)) t.remove(); }); settle();
  s.className = 'scrim';
  s.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label || title.replace(/<[^>]+>/g, ''))}" tabindex="-1" style="outline:none">
    <div class="sheet-top"><h2 tabindex="-1" style="outline:none">${title}</h2>${closeButton ? `<button class="round quiet" data-close aria-label="Close">${icon('close')}</button>` : ''}</div>${html}</div>`;
  $('#phone').append(s);
  const under = ['#nav', '#view', '#bar'].map(x => $(x)); under.forEach(x => x.inert = true);
  sheetState = { s, from, under, onClose }; App.arm();
  s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-close]')) closeSheet(); });
  s.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const f = $$('button,input,textarea,select,a[href],[tabindex="0"]', s).filter(x => !x.disabled && x.offsetParent);
    if (!f.length) return;
    if (e.shiftKey && (document.activeElement === f[0] || !f.includes(document.activeElement))) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });
  wire && wire($('.sheet', s)); sheetIn(s); if (closeButton) dragClose($('.sheet', s)); $('h2', s).focus({ preventScroll: true });
  return $('.sheet', s);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetState) { e.stopPropagation(); closeSheet(); } }, true);
/* closeSheet(silent, now): silent: no focus or onClose; now: gone at once, for a change of screen */
function closeSheet(silent, now) {
  if (!sheetState) return; const { s, from, under, onClose } = sheetState; sheetState = null; settle();
  if (silent && s.contains(document.activeElement)) document.activeElement.blur();              /* the redraw that follows puts the keyboard back where it was */
  now ? s.remove() : sheetOut(s); under.forEach(x => x.inert = false); if (!silent) { from && from.isConnected && from.focus(); onClose && onClose(); }
}
/* toast('Swapped. Your list is updated.', { label: 'Undo', run() {} }). It sits above whatever is docked at the bottom, and only its
   button or time takes it away, so a near miss never loses the Undo. */
function dock() {
  const t = $('.toast'), el = App.live(); if (!t || !el) return;
  const all = $('#phone').getBoundingClientRect(), box = el.getBoundingClientRect(); let top = box.bottom, low = box.bottom; const over = [$('#nav'), $('#bar')].map(x => x.getBoundingClientRect()).filter(r => r.height); over.forEach(r => { low = Math.min(low, r.top); }); top = low;
  $$('.foot,[data-dock]', el).forEach(f => { const r = f.getBoundingClientRect(); if (r.height && r.bottom >= low - 24 && r.top > box.top + box.height / 2) top = Math.min(top, r.top); });
  t.style.setProperty('--dock', all.bottom - top + 12 + 'px');
}
addEventListener('resize', dock);
function toast(text, action, ms = action ? 8000 : 4000) {
  $$('.toast').forEach(t => t.remove());
  const t = document.createElement('div'); t.className = 'toast'; say(text);
  t.innerHTML = `<span>${soft(text)}</span>` + (action ? `<button>${esc(action.label)}</button>` : '');
  if (action) $('button', t).onclick = () => { settle(); t.remove(); action.run(); if (document.activeElement === document.body) focusTop(App.live()); };
  const gone = () => after(move(t, [{ opacity: 1 }, { opacity: 0 }], 140, 'leave'), () => t.remove());
  /* It waits while someone is on it */
  const leave = () => t.contains(document.activeElement) || t.matches(':hover') ? setTimeout(leave, 1500) : gone();
  if (!action) t.style.pointerEvents = 'none';                                 /* nothing to press: never in the way */
  t.hurry = () => setTimeout(leave, 3500);                                     /* on a new screen it soon makes room */
  $('#phone').append(t); dock(); setTimeout(leave, ms);
}

/* ---------- Shared pieces of markup ---------- */
/* A round plate: plate(Art.dish(id)). Pictures beside a written name are hidden from screen readers. */
const plate = (svg, cls = '') => `<span class="plate ${cls}" aria-hidden="true">${svg}</span>`;
const tick = (on, size = 20) => `<span class="tick${on ? ' on' : ''}" aria-hidden="true">${icon('check', size)}</span>`;
/* The one main action. slab('Start cooking', { cls: 'sun', small: 'line above', attrs: 'data-cook="Mon-dinner"', ic: 'next' }) */
const slab = (label, { cls = '', small = '', attrs = '', ic = 'next' } = {}) => `<button type="button" class="slab ${cls}" ${attrs}><span><small${small === null ? ' hidden' : ''}>${small || ''}</small><b>${label}</b></span>${ic ? icon(ic, 32) : ''}</button>`;
/* An empty steel thali, for empty states and free days */
const emptyPlate = (cls = '') => plate(Art.thali(), cls);
/* This person's thali with food 1..n on it: covered bowls when an allergy is saved, no paneer for vegans */
const isHeld = () => typeof Plan === 'object' && !!Plan.held && Plan.held(Store.answers());
const fullPlate = (n = 15, cls = '') => plate(isHeld() ? Art.lidded() : Art.full(n, { vegan: Store.answer(6) === 'vegan' }), cls);
/* A real dish: the photo when we have one, else the drawing. food('poha', { size: 'L'|'S', cls, alt, drawn: true })
   size S is for rows. alt only where no name stands beside it. PHOTOS comes from js/photos.js. Never shown to people with an allergy. */
function food(id, { size = 'S', cls = '', alt = '', drawn = false } = {}) {
  if (!DISHES[id] || isHeld()) return plate(isHeld() || id === '' ? Art.lid() : Art.thali(), cls);
  if (drawn || !PHOTOS[id]) return plate(Art.dish(id), cls);
  const px = size === 'L' ? 720 : 320;
  return `<span class="plate photo ${size === 'L' ? 'hero ' : ''}${cls}"><img ${size === 'L' && id === 'chicken_pulao' ? 'class="turned" ' : ''}src="img/food/${size === 'L' ? '' : 's/'}${id}.webp" width="${px}" height="${px}" alt="${esc(alt)}" decoding="async" ${size === 'L' ? '' : 'loading="lazy"'} onerror="noPhoto(this,'${id}')"></span>`;
}
const noPhoto = (img, id) => { const p = img.parentNode; if (!p) return; p.classList.remove('photo', 'hero'); p.setAttribute('aria-hidden', 'true'); p.innerHTML = Art.dish(id); };
/* For lists: foods(ids) gives the option to pass on. With 20 or more of the 24 dishes photographed, lists show photos and the few
   without one keep their drawing, labelled on the dish page. With fewer, a list that lacks one stays drawn altogether. */
const foods = ids => ({ drawn: Object.keys(PHOTOS).length < 20 && !ids.filter(Boolean).every(id => PHOTOS[id]) });

/* ---------- Question frame ----------
   question({ n, title, help, hint, skip, button, options(body, api), valid(value), reply(value), next(value), before(api) })
   options() fills body, which is the .tray. api.value; api.set(v) saves and repaints; api.refresh() repaints; api.hint(text); api.root is body; api.edit.
   Titles up to 18 letters are set larger. */
const SECTIONS = [
  { name: 'About you', from: 1, to: 5, tone: 'mint' }, { name: 'Your food', from: 6, to: 11, tone: 'yellow' },
  { name: 'Your kitchen', from: 12, to: 13, tone: 'peach' }, { name: 'Your target', from: 14, to: 15, tone: 'deep' }];
/* Where each of the 15 foods sits on the thali, so the plate can turn the newest one into view */
const TURN = [0, 0, -146, 61, -80, 126, -18, 23, -3, 89, 179, 162, 63, 23, 48, 159];
let turned = null;                                         /* the angle shown last, so the plate turns on from there */
function question(def) {
  const n = def.n, sec = SECTIONS.find(s => n >= s.from && n <= s.to);
  App.register('q' + n, {
    label: def.title, group: sec.name,
    render(el, params) {
      const edit = !!params.edit, api = { value: Store.answer(n), root: null, edit }, open0 = edit && Store.state().editing, before = open0 && open0.n === n ? open0.before : JSON.stringify(api.value);
      if (edit && !(open0 && open0.n === n)) Store.patch({ editing: { n, before } });                /* so a reload in the middle still knows what was saved */
      const was = edit && (params.was || Loop.shot());       /* the week as it was, to say what an edit changed; two questions in a row share it */
      el.innerHTML = `<form class="q" data-q="${n}" novalidate>
        <header class="stage tone-${sec.tone}"><div class="qbar"><button type="button" class="round" data-back aria-label="${edit ? 'Back without changing anything' : 'Back'}">${icon('back')}</button>
          ${edit ? `<span class="count">${params.more ? 'One more check' : 'Edit answer'}</span>` : `<div class="prog"><span class="count" aria-hidden="true">${sec.name}, ${n} of 15</span><div class="dots" role="progressbar" aria-valuemin="0" aria-valuemax="15" aria-valuenow="${n}" aria-label="Question ${n} of 15, ${sec.name}">${SECTIONS.map(s =>
            `<span>${Array.from({ length: s.to - s.from + 1 }, (_, i) => `<i data-n="${s.from + i}"></i>`).join('')}</span>`).join('')}</div></div>`}
          ${def.skip ? `<button type="button" class="act" data-skip>Skip</button>` : ''}</div>
          <div class="ask"><span class="thali" aria-hidden="true"><span class="spin">${n > 8 && isHeld() ? Art.lidded() : Art.thali({ vegan: n > 6 && Store.answer(6) === 'vegan' })}</span></span>
          <h1 class="${def.title.length < 19 ? 'short' : ''} ${def.tight ? 'tight' : ''}">${def.html || def.title}</h1>${def.help ? `<p class="help">${typeof def.help === 'function' ? def.help() : def.help}</p>` : ''}</div></header>
        <div class="tray q${n}"></div>
        <footer class="foot"><button type="submit" class="slab" data-next><span><small class="reply" aria-live="polite"></small><b>${def.button || 'Continue'}</b></span>${icon('next', 32)}</button></footer></form>`;
      const body = api.root = $('.tray', el), reply = $('.reply', el), btn = $('[data-next]', el), word = $('b', btn), skip = $('[data-skip]', el), spin = $('.spin', el);
      /* Turn the plate the short way round from where the last question left it */
      const goal = turned === null ? TURN[n] : turned + ((TURN[n] - turned + 540) % 360 + 360) % 360 - 180;
      spin.style.setProperty('--turn', (turned === null ? goal : turned) + 'deg'); requestAnimationFrame(() => requestAnimationFrame(() => spin.style.setProperty('--turn', goal + 'deg'))); turned = goal;
      const wasOn = {}; let first = true, onward = 0;
      const paint = () => {
        const v = api.value, ok = !!def.valid(v), same = JSON.stringify(v) === before;
        btn.setAttribute('aria-disabled', String(!ok));
        const line = ok && def.reply ? def.reply(v) || '' : !ok && n !== 8 ? (typeof def.hint === 'function' ? def.hint(v) : def.hint) || '' : '';
        if (reply.dataset.t !== line) { reply.innerHTML = line; reply.dataset.t = line; }   /* only when it changes, so it is read out once */
        reply.hidden = !line;
        if (edit) word.textContent = n === 8 ? 'Continue' : params.more && same ? 'Leave as it is' : 'Save changes';
        if (skip) skip.hidden = ok || edit;
        $$('.th-item', spin).forEach(g => {
          const i = +g.dataset.i, on = i === n ? ok : i < n || (edit && Store.answered(i));
          g.classList.toggle('off', !on);
          if (i === n && on && !wasOn[i] && !first) { landFood(g, spin, goal); buzz(8); }
          wasOn[i] = on;
        }); first = false;
        $$('.dots i', el).forEach(d => { const i = +d.dataset.n; d.className = (i === n ? 'now ' : '') + (i === n ? ok ? 'f' : '' : Store.answered(i) && i < n ? 'f' : ''); });
      };
      api.refresh = paint;
      api.set = v => { api.value = v; Store.setAnswer(n, v); paint(); };
      api.hint = t => { reply.hidden = false; reply.textContent = t; reply.dataset.t = t; };
      /* A one-choice question moves on by itself after a tap, only the first time it is answered. Another tap starts the wait again. */
      const open = !edit && !Store.answered(n);
      api.advance = () => { clearTimeout(onward); if (open) onward = setTimeout(() => { if (el.isConnected && !el.inert && !sheetState && btn.getAttribute('aria-disabled') !== 'true') leave(); }, 650); };
      api.stay = () => clearTimeout(onward);
      const leave = () => {
        clearTimeout(onward); const to = def.next ? def.next(api.value) : n + 1;
        if (edit && n === 8) return App.go('q9', { edit: true, more: true, was }, { replace: true });          /* Q8's own Continue always leads to Q9 */
        if (edit && n === 6 && Store.needsQ7() && !Store.answered(7)) return App.go('q7', { ...params, was }, { replace: true });
        if (edit) { const said = Loop.changed(was); App.back('you'); return said && Loop.offerUndo(said, was.saved); }
        App.go(typeof to === 'number' ? 'q' + to : to);
      };
      def.options(body, api);
      /* The button says "Save changes", so Back leaves the answer as it was. Allergies are always kept as tapped, as in the original. */
      const putBack = () => { if (n === 8 || JSON.stringify(Store.answer(n)) === before) return false; Store.setAnswer(n, before && JSON.parse(before)); return true; };
      $('[data-back]', el).onclick = () => {
        if (edit) { const undone = putBack(), said = Loop.changed(was); App.back('you'); return said && !(open0 && undone) ? Loop.offerUndo(said, was.saved) : undone && toast('Nothing changed. Your answer is as it was.'); }
        App.back(n === 1 ? 'welcome' : 'q' + (n === 8 && Store.answer(6) && !Store.needsQ7() ? 6 : n - 1));
      };
      /* Enter on the keyboard sends the form, so it continues too */
      $('form', el).onsubmit = e => {
        e.preventDefault(); if (!el.isConnected || el.inert) return;
        if (def.before) def.before(api);
        if (btn.getAttribute('aria-disabled') === 'true') { if (n !== 8 && def.hint) api.hint(typeof def.hint === 'function' ? def.hint(api.value) : def.hint); return; }
        leave();
      };
      if (skip) skip.onclick = () => { api.set([]); leave(); };
      paint();
    }
  });
}
/* Option lists. items: [{ id, label, sub, ... }]; tile(item) returns the inside of one compartment, tick included.
   Each option is a .cell; .on when chosen, .locked when the limit is reached; the wrapper gets data-on="0" (index) for one-choice lists. */
function choices(api, items, { many, max, cls = '', tile, listLabel, onFull, itemCls, auto }) {
  const has = id => many ? (api.value || []).includes(id) : api.value === id;
  api.root.innerHTML = `<div class="choices ${cls}" role="${many ? 'group' : 'radiogroup'}" aria-label="${esc(listLabel)}">${items.map((o, i) => many
    ? `<button type="button" class="cell ${itemCls ? itemCls(o, i) : ''}" data-id="${o.id}" aria-pressed="false">${tile(o, i)}</button>`
    : `<label class="cell ${itemCls ? itemCls(o, i) : ''}" data-id="${o.id}"><input type="radio" name="c" value="${o.id}">${tile(o, i)}</label>`).join('')}</div>`;
  const wrap = $('.choices', api.root);
  const paint = () => $$('.cell', wrap).forEach((c, i) => {
    const on = has(c.dataset.id), full = many && max && (api.value || []).length >= max && !on;
    c.classList.toggle('on', on); c.classList.toggle('locked', !!full); if (on && !many) wrap.dataset.on = i;
    if (many) { c.setAttribute('aria-pressed', String(on)); full ? c.setAttribute('aria-disabled', 'true') : c.removeAttribute('aria-disabled'); } else $('input', c).checked = on;
  });
  wrap.onclick = e => { const b = e.target.closest('button.cell'); if (!b || !many) return;
    const id = b.dataset.id, cur = api.value || [];
    if (!cur.includes(id) && max && cur.length >= max) return onFull && onFull();
    api.set(cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]); paint(); };
  /* auto: a real finger or mouse on an option moves on by itself. Arrow keys and screen readers' taps never do. */
  let press = -1e4; wrap.onpointerdown = e => { if (e.pointerType === 'mouse' || e.pressure > 0) press = e.timeStamp; };
  wrap.onchange = e => { if (e.target.name === 'c') { api.set(e.target.value); paint(); if (auto && e.timeStamp - press < 1200 && (auto === true || auto === e.target.value)) api.advance(); else api.stay(); } };
  paint(); return paint;
}
