/* After cooking: Dinner's done, Your week (recap) and Next week. Class prefix r-.
   Drawn plates celebrate what was cooked; photos show what is planned. Only counts what the person marked, never what they didn't. */
(() => {
  const { weekbar, desk, paints } = WeekUI, { count, dateText } = Loop;
  const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
  const pictured = (m, cls = '') => m.dish ? food(m.dish, { cls }) : plate(isHeld() ? Art.lid() : Art.cleanPlate(), cls);
  const keep = `<div class="keep"><button type="button" class="round" data-back aria-label="Back">${icon('back')}</button></div>`;
  const home = how => { App.reset(); App.go('week', {}, { replace: true, how: how || 'back' }); };
  const goSlab = (label, attrs, o = {}) => slab(label, { small: null, attrs: attrs + ' data-f="main"', ...o });
  /* A plate comes down onto the table: a little larger and turned, then still */
  const land = (p, delay = 0, ms = 400) => move(p, [{ transform: 'translateY(-36px) rotate(-40deg) scale(1.14)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }], ms, 'land', delay);

  /* ================================================================ DINNER'S DONE */
  App.register('done', {
    label: "Dinner's done",
    render(el, p) {
      const slot = p.slot || Store.state().lastDone, find = () => { const w = Loop.load(); return { w, m: w.meals.find(x => x.slot === slot && x.done) }; };
      if (!find().m) return App.go('week', {}, { replace: true, how: 'none' });
      const fresh = !!p.fresh; p.fresh = false; el.classList.add('r-done'); el.setAttribute('aria-label', cap(find().m.meal) + "'s done");
      const verdictOf = id => { const s = Store.state(); return (s.kept || []).includes(id) ? 'yes' : (s.dropped || []).includes(id) ? 'no' : ''; };
      const ASK = { '': 'Would you make it again?', yes: "Noted. We'll plan it again.", no: "Noted. We won't plan it again." };
      paints(el, () => {
        const { w, m } = find(); if (!m) return; el.dataset.meal = m.meal;
        const s = Store.state(), n = w.done.length, all = n === w.total, v = verdictOf(m.dish), next = all || w.over ? null : w.next && !w.next.done ? w.next : w.left[0];
        const told = (s.mealsEver || 0) <= 1 ? 'Your first one. Nicely done.' : all && n > 1 ? `That's all ${n}. Sit down and enjoy it.` : n * 2 === w.total ? "That's half your week. Enjoy it." : 'Sit down and enjoy it.';
        const opt = (k, ic, l) => `<button data-v="${k}" data-f="v:${k}" aria-pressed="${v === k}">${icon(v === k ? 'check' : ic, 24)}<span>${l}</span></button>`;
        const prep = !w.held && !(next && next.away === 0) && Loop.prep();          /* once tonight's dish is behind them */
        el.innerHTML = `<div class="r-half"><section class="r-stage tone-green" data-stage><div class="r-art" data-land>${m.dish ? food(m.dish, { size: 'L' }) : pictured(m)}</div>
            <div class="r-words"><h1 class="t-poster">${cap(m.meal)}'s done</h1>${m.dish || m.own ? `<p class="r-dish">${soft(Loop.nameOf(m))}</p>` : ''}<p class="t-text">${told}</p></div>
            <button class="pill r-undo" data-un data-f="un">${icon('undo', 20)}Undo<span class="sr">, it isn't cooked yet</span></button></section>
          <section class="r-side"><div class="r-tally"><p class="r-count"><span class="sr">${n} of ${w.total} cooked this week</span><b aria-hidden="true">${n}</b><span aria-hidden="true">of ${w.total} cooked<br>this week</span></p>${weekbar(w, { fill: m.day })}</div>
            ${w.held || !DISHES[m.dish] ? '' : `<div class="r-ask"><h2 class="t-slab" id="r-ask">${ASK[v]}</h2><div class="trio" role="group" aria-label="Would you make it again?">${opt('yes', 'heart', 'Make it again')}${opt('no', 'close', "Don't plan it again")}</div></div>`}
            ${next ? nextRow(w, next) : ''}${prep ? prepRow(prep) : ''}
            <div class="foot">${all ? goSlab('See your week', 'data-recap') : goSlab('Back to my week', 'data-home')}</div></section></div>`;
      });
      /* The plate lands (or has travelled here from the last screen), then the number goes up and today's pill gets its tick */
      if (fresh) {
        buzz(20); const b = $('.r-count b', el), n = +b.textContent;
        requestAnimationFrame(() => { const pl = $('.r-art .plate', el); if (pl && !pl.getAnimations().length) land(pl, 0, 640); });
        if (!calm() && n) { b.textContent = n - 1; setTimeout(() => { const x = $('.r-count b', el); if (x && +x.textContent === n - 1) countTo(x, n); }, 420); }
      }
      el.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset, { w, m } = find();
        if ('home' in d) return home();
        if ('recap' in d) { App.reset(); return App.go('recap', {}, { replace: true }); }
        if (d.dish) { App.reset(); App.go('week', {}, { replace: true, how: 'none' }); return App.go('dish', { slot: d.dish }, { plate: $('.plate', b) }); }
        if ('un' in d) { const back = Loop.uncook(slot), at = Loop.session(slot); if (back && 'step' in back && at) { App.reset(); return App.go('cook', { slot }, { replace: true, how: 'back' }); } return home(); }
        if (d.prep) { Loop.setPrep(d.prep, b.getAttribute('aria-pressed') !== 'true'); buzz(8); return el.repaint(); }
        if (d.v) { const was = verdictOf(m.dish) === d.v; Loop.verdict(m.dish, was ? undefined : d.v); buzz(8); el.repaint(); popTick(!was && $(`[data-v="${d.v}"] .ic`, el)); say(was ? 'Taken back.' : ASK[d.v]); }
      });
    }
  });
  /* The next thing: a planned dish, so it lies on mint, its plate cut by the wall */
  const nextRow = (w, m) => `<button class="r-up" ${w.held ? 'data-home' : `data-dish="${m.slot}"`} data-f="next"><span><small>${Loop.when(m, w.many)}</small><b>${soft(w.held && !m.own ? 'Your own dish' : Loop.nameOf(m))}</b></span>${pictured(m)}</button>`;
  const prepRow = x => `<div class="r-prep"><p class="t-text">${esc(x.done ? 'Ready for tomorrow.' : x.text)}</p><button class="pill" data-prep="${esc(x.key)}" data-f="prep" aria-pressed="${!!x.done}">${x.done ? icon('check', 20) : ''}${/^soak/i.test(x.text) ? 'Soaked' : 'Done'}</button></div>`;

  /* ================================================================ YOUR WEEK */
  App.register('recap', {
    label: 'Your week', tab: 'week', phoneNav: false,
    render(el) {
      if (Loop.load().none) return App.go('week', {}, { replace: true, how: 'none' });
      el.classList.add('r-recap');
      paints(el, () => {
        const w = Loop.load(), n = w.done.length, s = w.s;
        if (!n) return quiet(el, w);
        const weeks = (s.weeksEver || 0) + 1, all = n === w.total && n > 1, ids = [...new Set(w.done.map(m => m.dish))].filter(x => DISHES[x]), kept = s.kept || [];
        const line = [all ? "That's every meal you planned." : '', weeks > 1 ? `You've cooked in ${weeks} different weeks.` : ''].filter(Boolean).join(' ');
        const at = m => `${DAYNAME[m.day]} ${m.meal}`, days = x => andList([...new Set(w.done.filter(m => m.dish === x).map(m => DAYNAME[m.day]))]);
        const own = w.done.filter(m => m.own && (w.held || !DISHES[m.dish]));
        const list = ids.length && !w.held ? `<h2 class="t-head">Which ones should come back?</h2><p class="t-text">Tap a heart and we'll plan it again.</p><ul class="r-list">${ids.map(x => `<li><button class="r-name" data-id="${x}" data-f="id:${x}"><b>${esc(DISHES[x].name)}</b><small>${days(x)}</small></button><button class="r-heart" data-heart="${x}" data-f="heart:${x}" aria-pressed="${kept.includes(x)}" aria-label="Plan ${esc(lower(DISHES[x].name))} again">${icon('heart', 26, kept.includes(x))}</button></li>`).join('')}</ul>`
          : own.length ? `<h2 class="t-head">What you made</h2><ul class="r-list">${own.map(m => `<li><p class="r-name"><b>${soft(m.own)}</b><small>${at(m)}</small></p></li>`).join('')}</ul>` : '';
        el.innerHTML = `${keep}<div class="r-half"><section class="r-stage tone-green"><div class="r-words"><h1><span class="r-num t-number">${n}</span> <span class="t-head">${n === 1 ? 'meal' : 'meals'} you made yourself</span></h1>${line ? `<p class="t-text">${line}</p>` : ''}</div>
            <ul class="r-plates k${n < 4 ? n : n === 5 || n === 6 ? 3 : 4}${n > 12 ? ' many' : ''}">${w.done.map(m => `<li>${m.dish && !w.held ? `<button data-id="${m.dish}" data-plate aria-label="${at(m)}, ${esc(DISHES[m.dish].name)}" title="${esc(DISHES[m.dish].name)}">${pictured(m)}</button>` : pictured(m)}</li>`).join('')}</ul></section>
          <section class="r-side"><div class="r-tally">${weekbar(w)}</div>${list ? `<div class="r-come">${list}</div>` : ''}
          <div class="foot">${goSlab(s.upcoming ? 'See next week' : 'Plan next week', 'data-n="next"', s.upcoming ? { small: `It starts ${dateText(s.upcoming.from)}` } : {})}</div></section></div>`;
      });
      $$('.r-plates .plate', el).forEach((p, i) => land(p, 60 * Math.min(i, 11)));                     /* one after another, once */
      el.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
        if ('back' in d || 'home' in d) return App.back('week');
        if (d.heart) { const on = b.getAttribute('aria-pressed') !== 'true'; Loop.verdict(d.heart, on ? 'yes' : undefined); b.setAttribute('aria-pressed', String(on)); b.innerHTML = icon('heart', 26, on); buzz(8); move($('.ic', b), [{ transform: 'scale(.4)' }, { transform: 'none' }], 140, 'slide'); return say(on ? "Noted. We'll plan it again." : 'Taken back.'); }
        if (d.id) return App.go('dish', { id: d.id }, { plate: $('.plate', b) });
        if (d.n === 'next' || d.n === 'usual') App.go('next', d.n === 'usual' ? { edit: true } : {}); else if (d.n === '2') App.go('next', { edit: true, days: lightDays() });
        else if (d.n === 'skip') { const from = Loop.addDays(Loop.today(), 7); leaveWith(`That's fine. Your next week starts ${dateText(from)}.`, () => Loop.newWeek({ from })); }
      });
    }
  });
  /* Nothing cooked: no count, no "missed". Either it is early, or it was a busy week and a lighter one is one tap away. */
  function quiet(el, w) {
    const early = !w.over && w.left.some(m => !m.late), days = lightDays(), lighter = days.length < sortDays(Store.answer(5)).length;
    const row = (k, ic, l) => `<button class="row r-pick" data-n="${k}" data-f="n:${k}"><span><b>${l}</b></span>${icon(ic, 24)}</button>`;
    el.innerHTML = `${keep}<div class="r-half r-kind"><section class="r-stage tone-yellow"><div class="r-art">${isHeld() ? plate(Art.lidded()) : emptyPlate()}</div><div class="r-words"><h1 class="t-poster">${early ? 'Your plates go here' : 'A busy week?'}</h1><p class="t-text">${early ? 'Cook your first meal and it lands on this page.' : 'It happens. Want a lighter one next?'}</p></div></section>
      <section class="r-side">${early ? '' : `<div class="rows">${lighter ? row('usual', 'calendar', 'Plan my usual days') : ''}${row('skip', 'sofa', 'Take a week off')}</div>`}
      <div class="foot">${early ? goSlab('Back to my week', 'data-home') : lighter ? goSlab('Plan a lighter week', 'data-n="2"', { small: `Just ${dayText(days, true)}` }) : goSlab('Plan my week', 'data-n="usual"')}</div></section></div>`;
  }
  const lightDays = () => { const d = sortDays(Store.answer(5)); return d.length <= 2 ? d : [d[0], d[Math.ceil(d.length / 2)]]; };
  /* Change the plan, go back to the week, and leave the way back up for ten seconds */
  function leaveWith(said, act) {
    const was = Store.all(); act(); home('f');
    Loop.offerUndo(said, was, { ms: 10000, then() { App.reset(); App.go('week', {}, { replace: true, how: 'none' }); } });
  }

  /* ================================================================ NEXT WEEK: choose, then see the dishes */
  const EXTRA = [['guests', 'group', 'Guests'], ['away', 'plane', 'Travelling'], ['quick', 'bolt', 'Less time'], ['tight', 'money', 'Tighter budget']];
  const MINUS = '<svg class="ic" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg>';
  App.register('next', {
    label: 'Next week', tab: 'next',
    render(el, p) {
      const w = Loop.load(); if (w.none) return App.go('week', {}, { replace: true, how: 'none' });
      const nw = !p.edit && Loop.nextWeek ? Loop.nextWeek() : null; el.classList.add('r-next');
      nw ? saved(el, p, nw) : form(el, p, w);
    }
  });
  function form(el, p, w) {
    const usual = sortDays(Store.answer(5)), up = w.s.upcoming || {}, base = parseInt(Store.answer(3), 10) || 1, meals = (Store.answer(4) || []).length;
    const v = p.v || (p.v = { days: p.days || (up.days && up.days.length ? sortDays(up.days) : usual), guests: up.guests || 0, away: false, quick: !!up.quick, tight: !!up.tight, now: false });
    const open = w.left.length, later = !w.over, from = Loop.nextStart(), nowFrom = w.s.lastCooked === Loop.today() ? 'tomorrow' : 'today';
    const extra = EXTRA.filter(([k]) => !w.held || k === 'away');                          /* with allergies we plan no dishes, so only the days matter */
    const diet = Store.answer(6), TIGHT = { non_veg: 'Fewer chicken, fish and paneer dishes, more dal, beans and vegetables.', egg: 'Less paneer, more dal, beans, eggs and vegetables.', veg: 'Less paneer, more dal, beans and vegetables.', vegan: 'Your dishes are already dal, beans, grains and vegetables.' };
    const REPLY = { guests: () => `Amounts go up from ${base} to ${count(base + v.guests, 'person', 'people')}.`, away: () => "Tap off the days you're away.", quick: () => 'We pick the quicker dishes that fit.', tight: () => TIGHT[diet] };
    const when = (k, l, t) => `<label class="r-when"><input type="radio" name="when" value="${k}" ${(k === 'now') === v.now ? 'checked' : ''}><span><b>${l}</b><small>${t}</small></span>${tick(false)}</label>`;
    el.innerHTML = `${keep}<form class="r-half" novalidate><section class="r-stage tone-mint"><div class="r-words"><h1 class="t-poster">Next week</h1><p class="t-text r-sum" aria-live="polite"></p></div>
        <div class="r-days" role="group" aria-label="Days to cook">${DAYS.map(d => `<button type="button" data-day="${d}" data-f="day:${d}"><span class="r-pl">${emptyPlate()}<i></i></span><span class="r-dn" aria-hidden="true">${icon('check', 24)}${d}</span><span class="sr">${DAYNAME[d]}</span></button>`).join('')}</div></section>
      <section class="r-side"><div class="r-diff"><h2 class="t-head">Anything different?</h2><div class="r-chips">${extra.map(([k, , t]) => `<button type="button" class="chip" data-chip="${k}" aria-pressed="false">${tick(false)}${t}</button>`).join('')}</div>
        <ul class="r-said" aria-live="polite">${extra.map(([k, i]) => `<li data-said="${k}" hidden>${icon(i, 24)}<span></span>${k === 'guests' ? `<span class="r-step"><button type="button" class="round" data-g="-1" aria-label="One guest fewer">${MINUS}</button><b aria-hidden="true"></b><button type="button" class="round" data-g="1" aria-label="One guest more">${icon('plus')}</button></span>` : ''}</li>`).join('')}</ul></div>
        ${later ? `<fieldset class="r-start"><legend class="t-head">When?</legend><div>${when('later', 'After this week', `From ${dateText(from)}`)}${when('now', 'Replace this week', `From ${nowFrom}`)}</div></fieldset>` : ''}
        <div class="foot"><button type="submit" class="slab" data-f="main"><span><small aria-live="polite"></small><b></b></span>${icon('next', 32)}</button></div></section></form>`;
    const btn = $('.slab', el);
    const paint = () => {
      const n = v.days.length * meals, same = v.days.join() === usual.join() && !v.guests && !v.quick && !v.tight, now = !later || v.now;
      $('.r-sum', el).textContent = v.days.length ? `${count(n, 'meal')}, ${dayText(v.days, true)}` : 'Pick at least one day';
      $$('[data-day]', el).forEach(b => b.setAttribute('aria-pressed', String(v.days.includes(b.dataset.day))));
      $$('[data-chip]', el).forEach(b => b.setAttribute('aria-pressed', String(!!v[b.dataset.chip])));
      $$('[data-said]', el).forEach(li => { const k = li.dataset.said; li.hidden = !v[k]; if (v[k]) $('span', li).textContent = REPLY[k](); });
      const g = $('.r-step', el); if (g) { $('b', g).textContent = v.guests; $('[data-g="-1"]', g).setAttribute('aria-disabled', String(v.guests < 2)); $('[data-g="1"]', g).setAttribute('aria-disabled', String(v.guests > 7)); }
      const sm = $('small', btn), t = !v.days.length ? 'Pick a day first' : later && now && open ? `${count(open, 'open meal')} ${open === 1 ? 'goes' : 'go'} away` : same ? 'Same as usual' : ''; if (sm.textContent !== t) sm.textContent = t; sm.hidden = !t;
      $('b', btn).textContent = now ? 'Plan my week' : 'Save next week'; btn.setAttribute('aria-disabled', String(!v.days.length));
    };
    paint();
    el.addEventListener('change', e => { if (e.target.name === 'when') { v.now = e.target.value === 'now'; paint(); popTick(e.target.parentNode); } });
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if ('back' in d) { if (p.edit && up.from && Loop.nextWeek && p.seen) { p.edit = false; p.v = null; return App.redraw(); } return App.back('week'); }
      if (d.day) { const on = v.days.includes(d.day); v.days = on ? v.days.filter(x => x !== d.day) : sortDays([...v.days, d.day]); buzz(6); paint(); if (!on) move($('i', b), [{ transform: 'scale(.4)' }, { transform: 'none' }], 200); return; }
      if (d.chip) { v[d.chip] = d.chip === 'guests' ? (v.guests ? 0 : 2) : !v[d.chip]; paint(); return popTick(v[d.chip] && b); }
      if (d.g && b.getAttribute('aria-disabled') !== 'true') { v.guests += +d.g; paint(); say(count(v.guests, 'guest')); }
    });
    $('form', el).onsubmit = e => {
      e.preventDefault(); if (!v.days.length || el.inert) return;
      const o = { days: v.days, guests: v.guests, quick: v.quick, tight: v.tight };
      if (!later || v.now) return leaveWith('Your new week is ready.', () => Loop.newWeek(o));
      const said = `Next week is saved. It starts ${dateText(from)}.`;
      if (!Loop.nextWeek) return leaveWith(said, () => Loop.planNext(o));
      /* The dishes show at once, on this same screen. Undo brings the choices back as they were. */
      const was = Store.all(); Loop.planNext(o); p.edit = false; p.fresh = true; App.redraw(); live().scrollTop = 0;
      Loop.offerUndo(said, was, { ms: 10000, then() { if (App.current !== 'next') return Loop.repaint(); App.params.edit = true; App.redraw(); } });
    };
  }
  const live = () => App.live();
  /* What next week holds: one row for each meal, by day, each with its own Swap */
  function saved(el, p, nw) {
    const fresh = p.fresh; p.fresh = false; p.seen = true; p.v = null; el.classList.add('r-set');
    const meals = nw.meals, ids = meals.map(m => m.dish).filter(x => DISHES[x]), pics = foods(ids), first = meals.find(m => DISHES[m.dish]) || meals[0], hero = meals.find(m => DISHES[m.dish] && m.dish !== 'lemon_rice') || first, many = new Set(meals.map(m => m.meal)).size > 1;
    const at = m => `${DAYNAME[m.day]}${many ? ' ' + m.meal : ''}`;
    const row = m => { const d = !nw.held && DISHES[m.dish], name = d ? d.name : m.own || (nw.held ? 'Your own dish' : 'Nothing fits yet');
      return `<li class="r-meal" data-row="${m.slot}"><button class="r-name" ${d ? `data-id="${m.dish}"` : 'disabled'} data-f="id:${m.slot}">${many ? `<small>${cap(m.meal)}${m.again ? ', second serving' : ''}</small>` : m.again ? '<small>Second serving</small>' : ''}<b>${soft(name)}</b></button>${d && !m.again ? `<button class="round r-swap" data-swap="${m.slot}" data-f="swap:${m.slot}" aria-label="Swap ${esc(lower(d.name))}">${icon('swap')}</button>` : ''}${d ? food(m.dish, pics) : plate(nw.held ? Art.lid() : Art.thali())}</li>`; };
    el.innerHTML = `${keep}<div class="r-half"><section class="r-stage tone-mint"><div class="r-art">${hero && DISHES[hero.dish] ? food(hero.dish, { size: 'L', ...pics }) : plate(nw.held ? Art.lidded() : Art.thali())}</div>
        <div class="r-words"><h1 class="t-poster">Next week is set</h1><p class="t-text">${first && DISHES[first.dish] ? `First up: ${esc(lower(DISHES[first.dish].name))}, ${at(first)}.` : `${count(meals.length, 'meal')} from ${dateText(nw.from)}.`}</p><button class="pill" data-edit data-f="edit">${icon('edit', 20)}Change the days</button></div></section>
      <section class="r-side"><div class="r-menu">${nw.days.filter(d => d.meals.length).map(d => `<section><h2 class="t-row">${DAYNAME[d.day]}<small>${dateText(d.date).slice(4)}</small></h2><ul>${d.meals.map(row).join('')}</ul></section>`).join('')}</div>
        ${nw.held ? '' : `<button class="row r-shop" data-shop data-f="shop"><span><b>Groceries for next week</b></span>${icon('basket')}</button>`}
        <p class="r-off">${ids.length && !pics.drawn ? '<span class="t-small">Photos are serving ideas.</span>' : ''}<button class="act" data-cancel data-f="cancel">Remove next week</button></p>
        <div class="foot">${goSlab('Back to my week', 'data-home')}</div></section></div>`;
    if (fresh) { land($('.r-art .plate', el), 0, 640); $$('.r-meal .plate', el).slice(0, 8).forEach((x, i) => land(x, 120 + 60 * i)); }
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if ('back' in d) App.back('week'); else if ('home' in d) home();
      else if ('edit' in d) { p.edit = true; p.days = null; App.redraw(); live().scrollTop = 0; }
      else if (d.id) App.go('dish', { id: d.id }, { plate: $('.plate', b.parentNode) });
      else if (d.swap) nextSwap(nw, d.swap);
      else if ('shop' in d) App.go('groceries', { week: 'next' });
      else if ('cancel' in d) { p.edit = false; Loop.cancelNext(); live().scrollTop = 0; }
    });
  }
  function nextSwap(nw, slot) {
    const m = nw.meals.find(x => x.slot === slot), now = DISHES[m.dish];
    const all = Loop.swapsFor(slot, 'next').slice(0, 12), pics = foods(all.map(o => o.id));
    openSheet({
      title: all.length ? `Swap ${esc(lower(DISHES[m.dish].name))}` : 'Nothing else fits yet', html: `<p class="t-text">${all.length ? `For ${DAYNAME[m.day]} ${m.meal}. Tap the one you'd like.` : 'This is the only dish that fits what you told us.'}</p><div class="rows edge r-picks">${all.map(o => `<button class="row food" data-pick="${o.id}"><span><b>${esc(DISHES[o.id].name)}</b><small>${[DISHES[o.id].time + ' min', Loop.reasonFor(o, now)].filter(Boolean).map(esc).join('. ')}</small></span>${food(o.id, pics)}</button>`).join('')}</div>`,
      wire(sh) {
        sh.addEventListener('click', e => {
          const b = e.target.closest('[data-pick]'); if (!b) return; Loop.nextSwap(slot, b.dataset.pick); buzz(8);
          const x = $(`[data-row="${slot}"]`, live()); if (x) { move($('.plate', x), [{ transform: 'translateX(100%) rotate(60deg)' }, { transform: 'none' }], 400); $('.r-swap', x)?.focus({ preventScroll: true }); }
        });
      }
    });
  }
})();
