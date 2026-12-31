/* A dish: the page with everything about it, and the sheets that change a meal: swap, move or skip, cooked, cook it again,
   skipped, and the person's own name for a dish (used while we can't suggest dishes for allergies). */
const DishUI = (() => {
  const { act, facts, band, mealWords, trio, mealActs, isMade } = WeekUI, { count, lowerFirst, dateText } = Loop;
  const MAIN = { bhaji: 'Vegetables', thepla: 'Atta', corn: 'Corn', puffed: 'Puffed rice', potato: 'Potato', peas: 'White peas', moong: 'Moong dal', poha: 'Poha', sambar: 'Toor dal', besan: 'Besan', rajma: 'Rajma', dal: 'Dal', chana: 'Chana', gobi: 'Cauliflower', pulao: 'Rice', rice: 'Rice', dosa: 'Dosa batter', rasam: 'Tomato', bhindi: 'Bhindi', rava: 'Rava', paneer: 'Paneer', egg: 'Eggs', chicken: 'Chicken', fish: 'Fish' };
  const DIET = { vegan: 'vegan', veg: 'veg', egg: 'eggetarian', non_veg: 'non&#8209;veg' };
  const about = d => [d.time + ' min', lowerFirst(MAIN[d.main] || d.main), DIET[d.diet]].join(', ');
  const nextMeal = slot => { const n = Loop.nextWeek(); return n && n.meals.find(x => x.slot === slot); };
  const dayWords = m => m.away === 0 ? 'Today' : m.away === 1 ? 'Tomorrow' : DAYNAME[m.day];

  /* ================================================================ THE PAGE
     { slot }: a meal of this week. { id, for }: looking at a dish that could take a meal's place (next: of next week). { id }: just the dish.
     { next }: a meal of next week. Mint while planned, green once cooked. */
  App.register('dish', {
    label: 'Dish', tab: 'week', phoneNav: false,
    render(el, p) {
      const w0 = Loop.load(), out = () => App.go('week', {}, { replace: true, how: 'none' });
      if (w0.none || w0.held || (p.id && !DISHES[p.id]) || (p.next && !p.id && !DISHES[(nextMeal(p.next) || {}).dish])) return out();
      if (!p.id && !p.next && !(p.slot && DISHES[(w0.meals.find(m => m.slot === p.slot) || {}).dish])) { if (!w0.next) return out(); p.slot = w0.next.slot; }
      el.classList.add('d-dish');
      WeekUI.paints(el, () => {
        const w = Loop.load(), soon = !p.id && p.next ? nextMeal(p.next) : null, m = p.id || p.next ? null : w.meals.find(x => x.slot === p.slot), id = p.id || (soon || m || {}).dish, d = DISHES[id]; if (!d) return; el.dataset.meal = (m || soon || (p.for && w.meals.find(x => x.slot === p.for)) || { meal: 'dinner' }).meal;
        const twice = m && w.meals.some(x => x.again === m.slot && !x.done), n = Loop.people(), made = m && isMade(m), done = m && m.done, prep = m && !done ? WeekUI.prepFor(w, m) : !m && d.prep ? Loop.prepText(d, { away: 9 }) : '';
        const use = p.id && p.for && (p.next ? nextMeal(p.for) : w.left.find(x => x.slot === p.for));
        const when = m ? (done ? (m.away === 0 ? 'Cooked today' : 'Cooked, ' + DAYNAME[m.day]) : Loop.when(m, w.many)) : soon || use && p.next ? `Next week, ${DAYNAME[(soon || use).day]} ${(soon || use).meal}` : use ? `For ${mealWords(use)}` : '';
        const acts = done ? `<div class="d-one"><button class="pill" data-uncook data-f="uncook">${icon('undo', 20)}Mark as not cooked</button></div>` : m ? mealActs(m) : soon ? trio([['swap', 'Swap', `data-swap="${soon.slot}" data-f="swap"`], ['move', 'Move', `data-move="${soon.slot}" data-f="move"`]]) : '';
        const foot = use ? slab('Use this dish', { small: null, ic: 'check', attrs: 'data-use data-f="main"' }) : m ? WeekUI.cookSlab(w, m, '') : '';
        const o = m && !done && !made ? Loop.swapsFor(m.slot) : [], some = o.slice(0, 3), ph = foods(some.map(x => x.id)), real = !done && !!PHOTOS[id];
        el.innerHTML = `<div class="keep"><button class="round" data-back aria-label="Back">${icon('back')}</button></div>
          <div class="d-page${foot ? '' : ' no-foot'}"><div class="d-left"><header class="d-field tone-${done ? 'green' : 'mint'}" data-stage><div class="d-art" data-land>${food(id, { size: 'L', drawn: done })}</div></header>
            <div class="d-txt">${when ? `<p class="d-when">${when}</p>` : ''}<h1 class="d-title" data-fit>${esc(d.name)}</h1>${made ? facts([['check', 'Already made'], ['group', 'For ' + n]]) : Loop.factsHtml(d)}${acts}</div>${prep ? band(esc(prep), '', { ic: made ? 'flame' : 'clock' }) : ''}
            ${foot ? `<div class="d-foot foot">${foot}</div>` : ''}</div>
          <section class="d-ing"><header><h2 class="t-head">Ingredients</h2><p>For ${count(n, 'person', 'people')}${twice ? ', made double' : ''}</p></header><ul>${d.ingredients.map(i => `<li><span>${esc(i.item)}</span><b>${esc(Plan.amount(i, n * (twice ? 2 : 1)))}</b></li>`).join('')}</ul></section>
          <section class="d-steps"><h2 class="t-head">${d.steps.length} steps</h2><ol>${d.steps.map(s => `<li><p>${esc(s.t)}</p>${s.min ? `<small>${icon('clock', 20)}${s.min} min</small>` : ''}</li>`).join('')}</ol>${real ? '<p class="d-say">Photo: serving idea. Yours may look different.</p>' : !done && !isHeld() && !PHOTOS[id] ? '<p class="d-say">Drawing. We don\'t have a photo of this dish yet.</p>' : ''}</section>
          ${some.length ? `<section class="d-swap"><h2 class="t-head">Something else instead?</h2><div class="d-alts">${some.map((x, i) => `<button class="row food" data-look="${x.id}" data-f="alt:${i}"><span><b>${esc(DISHES[x.id].name)}</b><small>${about(DISHES[x.id])}</small></span>${food(x.id, ph)}</button>`).join('')}</div>${o.length > 3 ? `<button class="row d-all" data-swap="${m.slot}" data-f="all"><span><b>See all ${o.length}</b></span>${icon('next', 24)}</button>` : ''}</section>` : ''}</div>`;
        WeekUI.fitTitles(el);
      });
      el.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset, big = $('[data-land] .plate', el);
        if ('back' in d) App.back('week');
        else if (d.cook) App.go('cook', { slot: d.cook }, { plate: big });
        else if ('again' in d) againSheet(p.slot);
        else if (d.cooked) WeekUI.finish(d.cooked, big);
        else if ('uncook' in d) Loop.uncook(p.slot);
        else if (d.move) moveSheet(d.move, !!p.next);
        else if (d.swap) swapSheet(d.swap, !!p.next);
        else if (d.look) App.go('dish', { id: d.look, for: p.slot }, { plate: $('.plate', b) });
        else if ('use' in d) { App.back('week'); swapTo(p.for, p.id, p.next); const l = App.live(); if (l && l.dataset.name === 'dish') l.scrollTop = 0; }
      });
    }
  });
  const nextDish = (slot, plate) => App.go('dish', { next: slot }, { plate });

  /* ================================================================ SHEETS
     The screen under a sheet keeps its own keyboard place, so a change made here comes back to the button that opened it. */
  const swapTo = (slot, id, next) => next ? swapPlate(slot, () => Loop.nextSwap(slot, id)) : swapPlate(slot, () => Loop.swap(slot, id));

  function swapSheet(slot, next) {
    const w = Loop.load(), m = next ? nextMeal(slot) : w.meals.find(x => x.slot === slot); if (!m || !DISHES[m.dish]) return;
    const now = DISHES[m.dish], all = Loop.swapsFor(slot, next ? 'next' : ''), ph = foods(all.map(o => o.id)), home = ['rice', 'atta', 'dal'].filter(x => (Store.answer(13) || []).includes(x));
    const TEST = { quick: ['Quick', o => DISHES[o.id].time <= 30], veg: ['Veg', o => ['vegan', 'veg'].includes(DISHES[o.id].diet)], home: ['Uses what I have', o => DISHES[o.id].ingredients.some(i => home.includes(i.pantry))] };
    /* A filter is offered only when it would really shorten the list */
    const useful = Object.keys(TEST).filter(k => { const n = all.filter(TEST[k][1]).length; return all.length > 4 && n > 0 && n < all.length; }), on = new Set(), FIRST = 8; let open = false;
    const row = o => { const d = DISHES[o.id], why = Loop.reasonFor(o, now); return `<li class="d-pick"><div><h3>${esc(d.name)}</h3><p>${about(d)}</p>${why ? `<p class="why">${esc(why)}</p>` : ''}</div>${food(o.id, ph)}<div class="d-pacts"><button class="pill solid go" data-pick="${o.id}" aria-label="Use this: ${esc(d.name)}">Use this</button><button class="pill" data-look="${o.id}" aria-label="Look first: ${esc(d.name)}">Look first</button></div></li>`; };
    openSheet({
      title: all.length ? `Swap ${esc(lowerFirst(now.name))}` : 'Nothing else fits yet',
      html: `<p class="d-sub">${all.length ? `For ${next ? `next ${DAYNAME[m.day]}'s ${m.meal}` : m.late ? 'any day' : mealWords(m)}. All of these fit your answers.` : 'This is the only dish that fits what you told us. Changing one answer gives you more.'}</p>
        ${useful.length ? `<div class="d-filters" role="group" aria-label="Show only">${useful.map(k => `<button class="pill" data-on="${k}" aria-pressed="false">${TEST[k][0]}</button>`).join('')}</div>` : ''}
        <ul class="d-picks edge"></ul><p class="d-none" role="status" hidden>Nothing fits both. Turn one off.</p><button class="row edge d-more" data-more hidden></button>
        <div class="d-links"><button class="act" data-edit="9">${icon('edit', 24)}Edit dislikes</button><button class="act" data-edit="12">${icon('edit', 24)}Edit your kitchen</button></div>`,
      wire(sh) {
        sh.classList.add('d-swapping');
        const list = () => {
          const l = all.filter(o => [...on].every(k => TEST[k][1](o))), few = !open && l.length > FIRST + 1, more = $('[data-more]', sh), ul = $('.d-picks', sh);
          ul.innerHTML = l.slice(0, few ? FIRST : 99).map(row).join(''); ul.hidden = !l.length;
          $('.d-none', sh).hidden = !all.length || !!l.length; more.hidden = !few; more.innerHTML = few ? `<span><b>Show all ${l.length}</b></span>${icon('moredown', 24)}` : ''; return l.length;
        }; list();
        sh.addEventListener('click', e => {
          const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
          if (d.pick) return swapTo(slot, d.pick, next);
          if (d.look) return App.go('dish', { id: d.look, for: slot, ...(next ? { next: slot } : {}) }, { plate: $('.plate', b.closest('li')) });
          if (d.edit) return App.go('q' + d.edit, { edit: true });
          if ('more' in d) { open = true; list(); const t = $$('.d-picks [data-pick]', sh)[FIRST]; return t && t.focus({ preventScroll: true }); }
          if (d.on) { on.has(d.on) ? on.delete(d.on) : on.add(d.on); b.setAttribute('aria-pressed', String(on.has(d.on))); say(count(list(), 'dish', 'dishes')); }
        });
      }
    });
  }

  /* One line of a sheet: when, what, and what a tap does */
  const line = (attrs, when, small, what, end = icon('next', 24), cls = '') => `<li><button class="row d-to ${cls}" ${attrs}><span class="d-date"><b>${when}</b><small>${small}</small></span><span class="d-there">${what}</span>${end}</button></li>`;

  /* A cooked dish can come back in the place of a meal that is still open. A cooked meal itself stays as it was. */
  const againFor = (w, id) => w.left.filter(m => !isMade(m) && Loop.swapsFor(m.slot).some(o => o.id === id));
  function againSheet(slot) {
    const w = Loop.load(), id = (w.meals.find(x => x.slot === slot) || {}).dish, l = againFor(w, id); if (!l.length) return;
    openSheet({
      title: 'Cook it again', html: `<p class="d-sub">Which meal should ${esc(lowerFirst(DISHES[id].name))} replace?</p><ul class="d-moves edge">${l.map(m => line(`data-into="${m.slot}"`, m.late ? 'Any day' : dayWords(m), cap(m.meal), soft(Loop.nameOf(m)))).join('')}</ul>`,
      wire(sh) { sh.addEventListener('click', e => { const b = e.target.closest('[data-into]'); if (!b) return; const to = b.dataset.into; App.go('dish', { slot: to }, { replace: true, how: 'none' }); swapTo(to, id); }); }
    });
  }

  function moveSheet(slot, next) {
    const w = Loop.load(), m = next ? nextMeal(slot) : w.meals.find(x => x.slot === slot); if (!m) return;
    const to = Loop.movesFor(slot, next ? 'next' : ''), d = DISHES[m.dish], has = d && { egg: 'egg', non_veg: (MAIN[d.main] || d.main).toLowerCase() }[d.diet], name = w.held ? m.own || m.meal : d ? lowerFirst(d.name) : m.meal;
    const names = x => x.meals.map(k => w.held ? k.own || cap(k.meal) : DISHES[k.dish] ? DISHES[k.dish].name : cap(k.meal));
    openSheet({
      title: `Move ${soft(name)}`,
      html: `<ul class="d-moves edge">${to.map(x => {
        const no = x.here || x.blocked || x.late, l = names(x), text = x.here ? "It's here now" : x.late ? 'Too late for leftovers' : x.blocked ? `Veg-only day. This dish has ${has}.` : x.swapWith ? `Swaps with ${soft(lowerFirst(x.swapWith))}` : l.length ? `With ${soft(l.map(lowerFirst).join(', '))}` : 'Free';
        return line(`data-day="${x.day}" ${no ? 'aria-disabled="true"' : ''}`, next ? DAYNAME[x.day] : dayWords(x), dateText(x.date).slice(4), text, no ? (x.blocked && !x.here ? icon('leaf', 24) : x.here ? tick(true) : '') : icon(x.swapWith ? 'swap' : 'next', 24), x.here ? 'here' : '');
      }).join('')}</ul>${next ? '' : '<button class="row edge d-skip" data-skip><span><b>Skip this meal</b><small>You can put it back later.</small></span></button>'}`,
      wire(sh) {
        sh.addEventListener('click', e => {
          const b = e.target.closest('button'); if (!b || b.getAttribute('aria-disabled')) return;
          if (b.dataset.day) next ? Loop.nextMove(slot, b.dataset.day) : Loop.move(slot, b.dataset.day);
          else if ('skip' in b.dataset) { if (App.current === 'dish') App.back('week'); Loop.skip(slot); }
        });
      }
    });
  }

  /* What was cooked on a day. One dish goes straight to its page. */
  function cookedSheet(day) {
    const w = Loop.load(), l = w.meals.filter(m => m.day === day && m.done); if (!l.length) return;
    if (l.length === 1 && !w.held) return App.go('dish', { slot: l[0].slot });
    openSheet({
      title: `Cooked ${l[0].away === 0 ? 'today' : 'on ' + DAYNAME[day]}`,
      html: `<ul class="d-picks edge">${l.map(m => `<li class="d-pick"><div><p>${cap(m.meal)}</p><h3>${soft(Loop.nameOf(m))}</h3></div>${WeekUI.pic(m, '', { drawn: true })}<div class="d-pacts">${w.held ? '' : `<button class="pill" data-see="${m.slot}" aria-label="See ${esc(Loop.nameOf(m))}">See the dish</button>`}<button class="act" data-un="${m.slot}" aria-label="Mark ${esc(Loop.nameOf(m))} as not cooked">${icon('undo', 24)}Not cooked</button></div></li>`).join('')}</ul>`,
      wire(sh) { sh.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.see) App.go('dish', { slot: b.dataset.see }, { plate: $('.plate', b.closest('li')) }); else if (b.dataset.un) Loop.uncook(b.dataset.un); }); }
    });
  }

  function skippedSheet() {
    const w = Loop.load(), l = w.skipped; if (!l.length) return;
    openSheet({
      title: 'Skipped meals', html: `<ul class="d-moves edge">${l.map(m => line(`data-back-on="${m.slot}"`, DAYNAME[m.day], cap(m.meal), soft(w.held ? m.own || '' : Loop.nameOf(m)), '<u>Put back</u>')).join('')}</ul>`,
      wire(sh) { sh.addEventListener('click', e => { const b = e.target.closest('[data-back-on]'); b && Loop.unskip(b.dataset.backOn); }); }
    });
  }

  /* The person's own dish, with everything that can be done to that meal */
  function nameSheet(slot) {
    const w = Loop.load(), m = w.meals.find(x => x.slot === slot); if (!m) return;
    openSheet({
      title: cap(m.late ? DAYNAME[m.day] + "'s " + m.meal : mealWords(m)),
      html: `<form class="d-own"><label class="lbl" for="d-own">What are you making?</label><input class="field" id="d-own" maxlength="60" autocomplete="off" enterkeyhint="done" value="${esc(m.own)}"><p class="err" role="alert" hidden>${icon('warning', 24)}<span>Type a dish first.</span></p>
        ${trio([...(m.done ? [] : [['move', 'Move or skip', 'type="button" data-move']]), [m.done ? 'undo' : 'check', m.done ? 'Mark not cooked' : 'Mark cooked', 'type="button" data-mark']])}</form><button class="slab edge" data-ok><span><b>Save</b></span>${icon('check', 32)}</button>`,
      wire(sh) {
        const i = $('input', sh), err = $('.err', sh), save = () => { const t = i.value.trim(); if (!t && !m.own) { err.hidden = false; i.setAttribute('aria-invalid', 'true'); return i.focus(); } Loop.change(t ? 'Saved.' : 'Name removed.', () => Loop.nameDish(slot, t)); };
        i.oninput = () => { err.hidden = true; i.removeAttribute('aria-invalid'); };
        $('form', sh).onsubmit = e => { e.preventDefault(); save(); };
        sh.addEventListener('click', e => {
          const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
          if ('ok' in d) save(); else if ('move' in d) { if (i.value.trim()) Loop.nameDish(slot, i.value); moveSheet(slot); }
          else if ('mark' in d) { if (m.done) return Loop.uncook(slot); if (i.value.trim()) Loop.nameDish(slot, i.value); closeSheet(true); WeekUI.finish(slot); }
        });
        setTimeout(() => i.isConnected && matchMedia('(hover:hover)').matches && i.focus(), 0);
      }
    });
  }
  return { againFor, swapSheet, moveSheet, cookedSheet, skippedSheet, nameSheet, nextDish };
})();
