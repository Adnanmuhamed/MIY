/* This week. The dish page and its sheets are in dish.js; Dinner's done, Your week and Next week in after.js.
   Everything shown comes from Loop.load(); every change goes through Loop. Below 1024px: the poster, then what comes after it.
   From 1024px: tonight laid sideways, the groceries beside it, seven equal days below. The markup is redrawn when the width crosses. */
const WeekUI = (() => {
  const desk = () => false;
  const { count, dateText } = Loop;
  const dishOf = m => DISHES[m.dish];
  const act = (ic, label, attrs) => `<button class="act" ${attrs}>${icon(ic, 24)}${label}</button>`;
  const leaf = d => d.veg ? `<span class="w-leaf" role="img" aria-label="Veg-only day" title="Veg-only day">${icon('leaf', 20)}</span>` : '';
  /* 'tonight', "today's lunch", "Friday's dinner" */
  const mealWords = m => m.away === 0 ? (m.meal === 'dinner' ? 'tonight' : "today's " + m.meal) : `${m.away === 1 ? "tomorrow's" : DAYNAME[m.day] + "'s"} ${m.meal}`;
  /* A second serving whose first is cooked and still good */
  const isMade = m => Loop.made(m);
  /* A meal's picture. While dishes are held back for allergies it is always a covered plate. */
  const pic = (m, cls = '', o = {}) => m.dish ? food(m.dish, { cls, ...o }) : plate(isHeld() ? Art.lid() : Art.thali(), cls);

  /* Draw into el now and whenever the week changes, keeping the place on the page and the keyboard's place.
     Anything that can be focused and may be redrawn has data-f, a name that stays the same between two drawings. */
  function paints(el, draw) {
    let last = '';
    el.addEventListener('focusin', e => { const k = e.target.closest('[data-f]'); last = k ? k.dataset.f : ''; });
    el.repaint = () => {
      const a = document.activeElement, ours = !a || a === document.body || el.contains(a), y = el.scrollTop, key = last;
      draw(); el.scrollTop = y;
      if (!ours) return;
      const t = key && $(`[data-f="${CSS.escape(key)}"]`, el); if (t) t.focus({ preventScroll: true });
      if (!t || document.activeElement !== t) focusTop(el);
    };
    el.mode = desk(); draw();
  }
  addEventListener('resize', () => { const el = App.live(); if (el && el.repaint && 'mode' in el && el.mode !== desk()) { el.mode = desk(); el.repaint(); } });

  /* Dish names are the biggest words in the app: as large as they can be on two lines (three for very long ones), never cut.
     Sizes are steps in css (.t-poster, .s2, .s3, .s4). */
  function fitTitles(el) {
    $$('h1[data-fit]', el).forEach(h => {
      const steps = ['', 's2', 's3', 's4'], fits = lines => h.scrollWidth <= h.clientWidth + 1 && h.offsetHeight <= parseFloat(getComputedStyle(h).lineHeight) * (lines + .4);
      for (const [i, s] of steps.entries()) { h.classList.remove(...steps.slice(1)); if (s) h.classList.add(s); if (fits(i > 1 ? 3 : 2)) break; }
    });
  }
  const refit = () => { const el = App.live(); if (el) { fitTitles(el); fitList(el); } };
  addEventListener('resize', refit); document.fonts && document.fonts.ready.then(refit);

  /* ---------- The seven day pills (.week7 in base.css). Green: cooked. Deep: today. Mint: to cook. No fill: free, or gone by uncooked.
     jump: each day with meals is a button that brings you to it. fill: the day whose tick lands now (Dinner's done). ---------- */
  const SAY = { done: 'cooked', part: 'partly cooked', plan: 'to cook', free: 'free' };
  const pillSay = d => `${DAYNAME[d.day]}${d.away === 0 ? ', today' : ''}: ${SAY[d.state]}`;
  function weekbar(w, { jump, fill } = {}) {
    return `<div class="week7" ${jump ? 'role="group" aria-label="Jump to a day"' : `role="img" aria-label="${w.done.length} of ${w.total} cooked. ${w.days.filter(d => d.state !== 'free').map(pillSay).join('. ')}."`}>${w.days.map(d => {
      const plan = d.state === 'plan', now = d.away === 0, look = now && d.state !== 'free' ? (d.state === 'part' ? 'is part' : 'is') : plan ? (d.away < 0 ? '' : 'todo') : d.state === 'free' ? '' : d.state;
      const mark = d.state === 'done' || (d.state === 'part' && !now) ? icon('check', 20) : d.state === 'part' || (plan && d.away >= 0) ? '<i class="dot"></i>' : '';
      const css = `class="${[look, now ? 'now' : '', fill === d.day ? 'fill' : ''].filter(Boolean).join(' ')}"`, inside = `${mark}<span>${d.day[0]}</span>`;
      return jump && d.meals.length ? `<button ${css} data-jump="${d.day}" data-f="jump:${d.day}" aria-label="${pillSay(d)}">${inside}</button>` : `<span ${css}${jump ? ` role="img" aria-label="${pillSay(d)}"` : ''}>${inside}</span>`;
    }).join('')}</div>`;
  }

  /* ---------- One meal, wherever it is listed: the meal, the dish, its plate ----------
     o: { label: words before the name, drawn: from foods(), next: a meal of next week } */
  function mealRow(w, m, { label = cap(m.meal), drawn, next } = {}) {
    const d = dishOf(m), made = !next && isMade(m);
    const name = !d && m.own ? soft(m.own) : w.held ?  m.done ? 'Cooked' : '<u>Add your dish</u>' : d ? esc(d.name) : m.done ? 'Cooked' : 'Nothing fits yet';
    const more = made ? 'Already made' : m.moved && !m.done ? 'Moved here' : !d && !w.held && !m.done ? '<u>Edit dislikes</u>' : '';
    const go = next ? w.held ? '' : `data-next="${m.slot}"` : w.held ? `data-name="${m.slot}"` : d ? `data-dish="${m.slot}"` : m.done ? '' : 'data-edit="9"', tag = go ? 'button' : 'div';
    return `<${tag} class="row food w-meal${m.done ? ' done' : ''}" ${go} data-f="${next ? 'next' : 'row'}:${m.slot}"><span><small>${label}${m.done ? '<span class="sr">, cooked</span>' : m.late && !w.over ? '<span class="sr">, not cooked yet</span>' : ''}</small><b>${name}</b>${more ? `<small>${more}</small>` : ''}</span>${m.done ? tick(true) : ''}${pic(m, '', { drawn: drawn || m.done })}</${tag}>`;
  }
  /* A day and its meals: the day at the left, its meals beside it */
  const dayGroup = (w, d, l, o = {}) => `<section class="w-day" data-day="${d.day}"><h2><span class="sr">${d.away === 1 && !o.next ? 'Tomorrow, ' : ''}${DAYNAME[d.day]}</span><b aria-hidden="true">${d.away === 0 && !o.next ? 'Today' : d.day}</b><small>${dateText(d.date).slice(4)}</small>${leaf(d)}</h2><div class="w-meals">${l.map(m => mealRow(w, m, { ...o, label: d.away === 1 && !o.next ? 'Tomorrow, ' + m.meal : cap(m.meal) })).join('')}</div></section>`;

  /* ---------- The poster: the one thing to do now ---------- */
  const facts = l => `<ul class="facts">${l.map(([i, t]) => `<li>${icon(i, 20)}${t}</li>`).join('')}</ul>`;
  /* A band about heat or time: soak, thaw, make double, leftovers */
  const band = (text, end = '', { ic = 'clock', cls = '', key = '' } = {}) => `<div class="w-band ${cls}" ${key ? `data-band="${key}"` : ''}><i>${icon(ic, 24)}</i><p>${text}</p>${end}</div>`;
  /* What to know before cooking this one */
  function prepFor(w, m) {
    if (isMade(m)) return "It's a second serving. Warm it until it steams all the way through.";
    const next = Loop.doubleFor(m);
    return [Loop.prepText(dishOf(m), m), next ? `Make double. Tomorrow's ${next.meal} is the same dish.` : ''].filter(Boolean).join(' ');
  }
  /* The slab for a meal: start, carry on, already made, or cook it again. cls: 'sun' on deep, '' on light */
  function cookSlab(w, m, cls = 'sun') {
    const s = Loop.session(m.slot);
    if (m.done) return DishUI.againFor(w, m.dish).length ? slab('Cook it again', { cls, small: null, attrs: 'data-again data-f="main"' }) : '';
    if (isMade(m)) return slab(`${cap(m.meal)} is ready`, { cls, small: null, attrs: `data-cooked="${m.slot}" data-f="main"`, ic: 'check' });
    return slab(s ? `Carry on, step ${s.step + 1}` : 'Start cooking', { cls, small: null, attrs: `data-cook="${m.slot}" data-f="main"` });
  }
  /* The same up to three actions for a meal, here and on the dish page */
  const trio = l => `<div class="trio">${l.map(([ic, t, a]) => `<button ${a}>${icon(ic, 24)}<span>${t}</span></button>`).join('')}</div>`;
  const mealActs = (m, last) => trio([['swap', 'Swap', `data-swap="${m.slot}" data-f="swap"`], ['move', 'Move or skip', `data-move="${m.slot}" data-f="move"`], ...(last ? [last] : isMade(m) ? [] : [['check', 'Mark cooked', `data-cooked="${m.slot}" data-f="mark"`]])]);
  const poster = ({ tone = 'deep', art, eyebrow = '', title, body = '', foot = '', cls = '', artGo = '', over = '' }) => `<section class="w-now tone-${tone} ${tone === 'deep' ? 'on-deep' : ''} ${cls}" data-stage>${over}
      <div class="w-art" data-land ${artGo}>${art}</div><div class="w-txt">${eyebrow ? `<p class="w-when">${eyebrow}</p>` : ''}<h1 class="t-poster" data-fit>${title}</h1>${body}</div>${foot ? `<div class="w-go" data-dock>${foot}</div>` : ''}</section>`;
  const line = t => `<p class="w-say">${t}</p>`;
  const goSlab = (label, go, cls = 'sun') => slab(label, { cls, small: null, attrs: `data-go="${go}" data-f="main"` });

  function mealPoster(w, m) {
    const d = dishOf(m), rest = w.cookedToday && m.away > 0, made = isMade(m);
    return poster({ art: pic(m, '', { size: 'L' }), artGo: `data-dish="${m.slot}"`, cls: 'w-dish', eyebrow: Loop.when(m, w.many),
      over: rest ? `<p class="w-rest">${tick(true)}<b>Today's cooked</b></p>` : '',
      title: `<button data-dish="${m.slot}" data-f="title">${esc(d.name)}</button>`,
      body: (made ? facts([['check', 'Already made'], ['group', 'For ' + Loop.people()]]) : Loop.factsHtml(d)) + mealActs(m, rest ? ['flame', 'Cook it now', `data-cook="${m.slot}" data-f="cooknow"`] : null),
      foot: rest ? slab(`See ${m.away === 1 ? "tomorrow's" : DAYNAME[m.day] + "'s"} dish`, { cls: 'sun', small: null, attrs: `data-dish="${m.slot}" data-f="main"` }) : cookSlab(w, m) });
  }
  function donePoster(w) {
    return poster({ tone: 'green', art: plate(isHeld() ? Art.lid() : Art.cleanPlate()), title: w.total === 1 ? "That's your meal cooked" : `That's all ${w.total}`, cls: 'w-party',
      body: line(w.total === 1 ? 'It was the one you planned for this week.' : 'Every meal you planned is cooked.'), foot: goSlab('See what you cooked', 'recap', '') });
  }
  const overPoster = w => poster({ art: fullPlate(), title: 'Ready for a new week?', cls: 'w-over', body: line(w.done.length ? `You cooked ${count(w.done.length, 'meal')} in your last plan.` : 'Your answers are saved, so it takes a few seconds.')
      + (w.done.length ? `<div class="w-acts">${act('calendar', 'See last week', 'data-go="recap" data-f="recap"')}</div>` : ''), foot: goSlab('Plan my week', 'next') });
  const clearPoster = w => poster({ tone: 'mint', art: emptyPlate(), title: 'Nothing left to cook', cls: 'w-clear', body: line(w.s.upcoming ? 'This week is clear.' : 'This week is clear. Start a new one when you like.'), foot: goSlab(w.s.upcoming ? 'Change next week' : 'Plan next week', 'next', '') });
  const stuckPoster = () => poster({ tone: 'mint', art: emptyPlate(), title: 'We need a little more room', cls: 'w-stuck', body: line('No dish fits everything you told us. Changing one answer usually helps.')
      + `<div class="w-acts">${act('edit', 'Edit your kitchen', 'data-edit="12" data-f="kitchen"')}</div>`, foot: slab('Edit dislikes', { small: null, attrs: 'data-edit="9" data-f="main"' }) });
  function startPoster() {
    const n = Store.count(), any = Store.any();
    return poster({ art: any ? fullPlate(n) : emptyPlate(), title: any ? 'Your plate is not full yet' : 'Your week starts here', cls: 'w-whole',
      body: line(any ? `${n} of 15 answers saved. Finish the rest and we'll plan your week.` : 'Answer 15 short questions and we plan the meals.'), foot: slab(any ? 'Carry on' : 'Get started', { cls: 'sun', small: null, attrs: 'data-resume data-f="main"' }) });
  }
  /* Allergies: we suggest nothing. The person names the dish, marks it cooked, and it counts. */
  const HELD = "We can't suggest dishes for allergies yet.";
  function heldPoster(w, m) {
    const at = Loop.when(m, w.many), move = ['move', 'Move or skip', `data-move="${m.slot}" data-f="move"`];
    if (m.own) return poster({ art: pic(m), eyebrow: at, title: soft(m.own), cls: 'w-held', body: line(HELD) + trio([['edit', 'Change name', `data-name="${m.slot}" data-f="name"`], move]), foot: slab('Mark cooked', { cls: 'sun', small: null, attrs: `data-cooked="${m.slot}" data-f="main"`, ic: 'check' }) });
    return poster({ art: pic(m), eyebrow: at, title: 'What are you making?', cls: 'w-held w-ask',
      body: line(`${HELD} Type your own and it counts.`) + `<form class="w-form" data-form="${m.slot}"><label class="sr" for="w-own">Your dish for ${mealWords(m)}</label><input class="field" id="w-own" data-f="own" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Your dish"></form>`
        + trio([move, ['check', 'Mark cooked', `data-cooked="${m.slot}" data-f="mark"`]]),
      foot: `<button type="button" class="slab sun" data-save data-f="main"><span><small class="w-hint" role="status" hidden></small><b>Save this dish</b></span>${icon('next', 32)}</button>` });
  }

  /* ---------- What needs a look, right under the poster ---------- */
  function bands(w, m) {
    const out = [], soak = Loop.prep(), p = m && !w.held && !(w.cookedToday && m.away > 0) ? prepFor(w, m).replace(/If the [\w ]+ is frozen, thaw it first\. ?/, '') : '';      /* thawing is said on the dish page and before cooking */
    if (soak) {
      const verb = /^Soak/.test(soak.text) ? 'Soaked' : /batter/.test(soak.text) ? 'Got it' : 'Done';
      out.push(band(soak.done ? 'Ready for tomorrow.' : esc(soak.text), `<button class="pill" data-soak="${esc(soak.key)}" aria-pressed="${!!soak.done}" data-f="soak">${soak.done ? icon('check', 20) : ''}${verb}</button>`, { ic: soak.done ? 'check' : 'clock', cls: soak.done ? 'ok' : 'hot', key: 'soak' }));
    }
    if (p && !(soak && soak.slot === m.slot)) out.push(band(esc(p), '', { ic: isMade(m) ? 'flame' : 'clock', key: 'know' }));
    if (w.expired.length) out.push(band(w.expired.map(x => esc(x.text)).join(' '), `<button class="pill" data-seen data-f="seen">Got it</button>`, { ic: 'info', key: 'gone' }));
    if (Store.blocked) out.push(band("This browser won't keep your plan after you close it.", '', { ic: 'warning', key: 'blocked' }));
    return out;
  }
  /* Small things that can be put right: few dishes fit, skipped meals */
  function asides(w, m) {
    const out = [], add = (ic, text, l) => out.push(`<div class="w-aside">${icon(ic, 24)}<p>${text}</p><div>${l.map(([t, a]) => `<button class="act" ${a} data-f="a:${t}">${t}</button>`).join('')}</div></div>`);
    if (w.short && m) add('info', 'Few dishes fit, so some repeat.', [['Edit dislikes', 'data-edit="9"'], ['Edit your kitchen', 'data-edit="12"']]);
    const skipped = w.over ? [] : w.skipped, late = w.late.length;
    if (skipped.length === 1) add('repeat', `${cap(mealWords(skipped[0]))} is skipped.`, [['Put back', `data-unskip="${skipped[0].slot}"`]]);
    else if (skipped.length) add('repeat', `${skipped.length} meals are skipped.`, [['Put back', 'data-skipped']]);
    if (desk() && late && !w.over) add('calendar', `${count(late, 'meal')} not cooked yet. Cook them any day.`, [['Clear all', 'data-clear']]);
    return out;
  }

  /* ---------- Phone and tablet: one column, what's next first ---------- */
  let openCooked = false;
  const countHtml = w => {
    const n = w.done.length, left = w.total - n, t = n ? `${n} of ${w.total} cooked` : `${count(w.total, 'meal')} planned`;
    return n ? `<button class="w-count" data-go="recap" data-f="count"><b>${t}</b>${left && left < 4 ? `<span>${left} to go</span>` : ''}<span class="sr">See your week</span>${icon('chevron', 24)}</button>` : `<p class="w-count"><b>${t}</b></p>`;
  };
  function groceryRow(w) {
    const l = Loop.list(), own = w.held && !l.own.length, t = own ? 'Start your own list' : l.left ? `${l.left} to get` : l.total + l.home.length ? 'You have everything' : 'Nothing on your list';
    return `<button class="row food w-shop" data-go="groceries" data-f="all"><span><b>Groceries</b><small>${t}</small></span><i>${icon('basket', 32)}</i></button>`;
  }
  /* Next week: a quiet row until two meals are left; once saved, its dishes */
  function nextBand(w) {
    const up = w.s.upcoming, nw = Loop.nextWeek();
    if (!up) return w.over || !w.total ? '' : `<button class="row w-plan${w.left.length < 3 ? ' soon' : ''}" data-go="next" data-f="next"><span><b>Plan next week</b></span>${icon('next', 24)}</button>`;
    const days = nw ? nw.days.filter(d => d.meals.length) : [], o = { ...foods(nw ? nw.meals.map(m => m.dish) : []), next: true };
    return `<section class="w-nextweek" aria-labelledby="w-nw" style="--n:${most(days)}"><header><div><h2 class="t-head" id="w-nw">Next week</h2><p>From ${dateText(up.from)}${nw ? `, ${count(nw.meals.length, 'meal')}` : ''}</p></div><div class="w-pills"><button class="pill" data-go="next" data-f="n:change">Change</button><button class="pill" data-unplan data-f="n:cancel">Cancel</button></div></header>
      ${days.length ? `<div class="${desk() ? 'w-seven' : 'w-days'}">${desk() ? nw.days.map(d => column(nw, d, o)).join('') : days.map(d => dayGroup(nw, d, d.meals, o)).join('')}</div>` : ''}</section>`;
  }
  function stack(w, m, top) {
    const rest = w.left.filter(x => x !== m && !x.late), late = w.late.filter(x => x !== m), o = foods([...rest, ...late].map(x => x.dish));
    const coming = w.days.map(d => ({ d, l: rest.filter(x => x.day === d.day) })).filter(x => x.l.length).map(({ d, l }) => dayGroup(w, d, l, o)).join('');
    const status = w.total && !w.over ? `<section class="w-status">${countHtml(w)}${weekbar(w, { jump: true })}</section>` : '';
    const missed = late.length && !w.over ? `<section class="w-late" data-day="late"><header><h2 class="t-slab">Not cooked yet</h2><button class="act" data-clear data-f="clear">Clear all</button></header><p>Cook them any day.</p>${late.map(x => mealRow(w, x, { ...o, label: `${DAYNAME[x.day]}, ${x.meal}` })).join('')}</section>` : '';
    const by = w.days.map(d => ({ d, l: d.meals.filter(x => x.done) })).filter(x => x.l.length), n = w.done.length;
    const cooked = n && w.left.length && !w.over ? `<details class="w-cooked" ${openCooked ? 'open' : ''}><summary class="row" data-f="cooked">${tick(true)}<span><b>${n} cooked</b></span>${icon('moredown', 24)}</summary>${by.map(({ d, l }) => `<button class="row" data-did="${d.day}" data-f="did:${d.day}"><span><small>${d.away === 0 ? 'Today' : DAYNAME[d.day]}</small><b>${l.map(x => soft(Loop.nameOf(x))).join(', ')}</b></span>${icon('chevron', 24)}</button>`).join('')}</details>` : '';
    const last = w.over && w.left.length ? `<details class="w-cooked w-last"><summary class="row" data-f="last"><span><b>Last week, ${w.left.length} not cooked</b></span>${icon('moredown', 24)}</summary>${(q => w.left.map(x => mealRow(w, x, { ...q, label: `${DAYNAME[x.day]}, ${x.meal}` })).join(''))(foods(w.left.map(x => x.dish)))}</details>` : '';
    return top + bands(w, m).join('') + status + (w.over ? '' : `<div class="w-days">${coming}</div>` + missed + asides(w, m).join('')) + cooked + last + (w.over || !w.left.length ? '' : groceryRow(w)) + nextBand(w);
  }

  /* ---------- Desktop: tonight sideways, the groceries, seven equal days ---------- */
  function column(w, d, o = {}) {
    const n = d.meals.length, now = !o.next && d.away === 0, all = d.state === 'done', gone = !o.next && d.away < 0 && !all, tone = !n ? 'mist' : all ? 'green' : now ? 'deep' : gone ? 'mist' : 'mint';
    return `<section class="w-col tone-${tone}${now && !all ? ' on-deep' : ''}${n ? '' : ' free'} n${Math.min(n, 4)}" data-day="${d.day}"><h2><span class="sr">${DAYNAME[d.day]}</span><b aria-hidden="true">${now ? 'Today' : d.day}</b><small>${dateText(d.date).slice(4)}</small>${all ? tick(true) : leaf(d)}</h2>
      ${n ? `<div class="w-cells">${d.meals.map(m => mealRow(w, m, { ...o, label: cap(m.meal) })).join('')}</div>` : '<p>Free</p>'}</section>`;
  }
  const most = days => Math.max(1, ...days.map(d => d.meals.length));
  function board(w, m, top) {
    const o = foods(w.left.map(x => x.dish)), told = [...bands(w, m), ...asides(w, m)];
    return `<div class="w-board${most(w.days) > 2 || w.held ? ' tight' : ''}" style="--n:${most(w.days)};--told:${told.length ? 66 : 0}px"><div class="w-main">${top}${told.length ? `<div class="w-told">${told.join('')}</div>` : ''}<div class="w-seven">${w.days.map(d => column(w, d, o)).join('')}</div></div>${paper(w)}</div>${w.s.upcoming ? nextBand(w) : ''}`;
  }

  /* ---------- Still to get, beside the board ---------- */
  let buying = [];
  function paper(w) {
    const l = Loop.list(), own = w.held && !l.own.length; buying = l.buy.slice(0, 16);
    const word = !w.left.length ? 'Nothing more to cook, so nothing more to get.' : own ? 'Your own dishes, so your own list. Add what you need and tick it off.' : l.left ? '' : l.total + l.home.length ? 'You have everything for this week.' : 'Nothing on your list.';
    return `<aside class="w-paper" aria-labelledby="w-gr"><header class="tone-yellow"><h2 class="t-head" id="w-gr">${word ? 'Groceries' : 'To get'}</h2>${word ? '' : `<p class="w-n">${l.left}</p>`}${plate(l.held || (!l.left && !l.total) ? Art.emptyBasket() : basketArt(l.total ? 1 - l.left / l.total : 1))}</header>${word ? line(word) : `<ul>${buying.map((i, n) => `<li><button class="w-item" role="checkbox" aria-checked="false" data-item="${n}" data-f="item:${esc(i.key)}">${tick(false)}<b>${soft(i.item)}</b>${i.qty ? `<span>${esc(i.qty)}</span>` : ''}</button></li>`).join('')}</ul>`}<button class="w-all" data-go="groceries" data-f="all"><b>${own ? 'Start your list' : 'See all groceries'}</b>${icon('next', 24)}</button></aside>`;
  }
  /* Show only the rows that fit whole */
  function fitList(el) {
    const ul = desk() && $('.w-paper ul', el); if (!ul) return;
    const li = $$('li', ul); li.forEach(x => x.hidden = false); const end = ul.getBoundingClientRect().bottom + 1;
    if (ul.clientHeight) li.forEach(x => x.hidden = x.getBoundingClientRect().bottom > end);
  }

  /* ---------- The board's count sits in the top bar ---------- */
  function topStatus(w) {
    $$('.w-top').forEach(x => x.remove()); const r = $('#nav .nav-r');
    if (!r || !desk() || !w || w.none || w.over || !w.total) return;
    const s = document.createElement('div'); s.className = 'w-top'; s.innerHTML = countHtml(w).replace(/data-f="\w+"/, '') + (w.s.upcoming ? '<button class="pill" data-see>See next week</button>' : '<button class="pill" data-go="next">Plan next week</button>');
    s.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) App.go(b.dataset.go); else { const n = $('.w-nextweek', App.live()); if (n) { n.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); $('button', n).focus({ preventScroll: true }); } } }; r.prepend(s);
  }
  App.onShow(n => n === 'week' || topStatus(null));

  App.register('week', {
    label: 'This week', tab: 'week',
    render(el) {
      el.classList.add('w-week'); if (Store.complete()) Store.patch({ weekVisits: (Store.state().weekVisits || 0) + 1 });
      paints(el, () => {
        const w = Loop.load(), m = w.over || w.none ? null : w.next || (w.held ? w.left[0] : null);
        const top = w.none ? startPoster() : w.over ? overPoster(w) : m ? w.held ? heldPoster(w, m) : mealPoster(w, m) : !w.total ? clearPoster(w) : w.left.length ? stuckPoster() : donePoster(w), wide = !w.none && desk() && !w.over;
        el.innerHTML = w.none ? top : wide ? board(w, m, top) : stack(w, m, top);
        el.dataset.meal = m ? m.meal : ''; el.classList.toggle('w-has-board', wide); el.classList.toggle('w-alone', !!w.none || (desk() && !!w.over)); topStatus(w); fitTitles(el); fitList(el);
        const c = $('.w-cooked:not(.w-last)', el); if (c) c.ontoggle = () => { openCooked = c.open; };
      });
      requestAnimationFrame(() => fitList(el));
      el.addEventListener('submit', e => { e.preventDefault(); saveOwn(el, e.target); });
      el.addEventListener('click', e => { const b = e.target.closest('button,[data-dish]'); if (b) press(el, b, b.dataset); });
    }
  });
  function saveOwn(el, form) {
    const i = $('input', form), t = i.value.trim(), h = $('.w-hint', el);
    if (!t) { h.hidden = false; h.textContent = 'Type a dish first'; i.focus(); return; }
    Loop.change('Saved.', () => Loop.nameDish(form.dataset.form, t));
  }
  /* The plate that belongs to what was tapped: the row's own, else the poster's. It travels to the next screen. */
  const plateOf = (el, b) => $('.plate', b) || (b.closest('.w-now') && $('[data-land] .plate', el)) || null;
  function press(el, b, d) {
    const p = plateOf(el, b);
    if (d.dish) App.go('dish', { slot: d.dish }, { plate: p });
    else if (d.next) DishUI.nextDish(d.next, p);
    else if ('resume' in d) App.resume();
    else if (d.go) App.go(d.go);
    else if (d.edit) App.go('q' + d.edit, { edit: true });
    else if (d.cook) App.go('cook', { slot: d.cook }, { plate: p });
    else if (d.cooked) finish(d.cooked, p);
    else if (d.swap) DishUI.swapSheet(d.swap);
    else if (d.move) DishUI.moveSheet(d.move);
    else if (d.did) DishUI.cookedSheet(d.did);
    else if (d.name) DishUI.nameSheet(d.name);
    else if (d.soak) { const on = b.getAttribute('aria-pressed') !== 'true'; settle(700); Loop.setPrep(d.soak, on); buzz(8); el.repaint(); popTick($('.w-band[data-band=soak] i', el)); say(on ? 'Done. Ready for tomorrow.' : 'Taken back.'); }
    else if ('seen' in d) { Loop.seenExpired(); el.repaint(); }
    else if ('save' in d) saveOwn(el, $('.w-form', el));
    else if ('clear' in d) Loop.clearLate();
    else if (d.unskip) Loop.unskip(d.unskip);
    else if ('skipped' in d) DishUI.skippedSheet();
    else if ('unplan' in d) Loop.cancelNext();
    else if (d.item) { const i = buying[+d.item], on = b.getAttribute('aria-checked') !== 'true'; if (!i) return; Loop.tickItem(i, on); b.setAttribute('aria-checked', String(on)); popTick(b); buzz(6); countTo($('.w-n', el), Loop.list().left); }
    else if (d.jump) jump(el, d.jump);
  }
  /* A day pill: today is the poster, a cooked day opens what was cooked, any other day scrolls to its meals */
  function jump(el, day) {
    const w = Loop.load(), d = w.days.find(x => x.day === day); if (!d) return;
    if (d.state === 'done') return DishUI.cookedSheet(day);
    const t = $(`.w-day[data-day="${day}"]`, el) || (d.away < 0 && $('.w-late', el)) || $('.w-now', el);
    t.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
    const f = $('.w-meal', t) || $('[data-f=title]', t); f && f.focus({ preventScroll: true });
    $$('.w-meal .plate', t).forEach(x => move(x, [{ transform: 'rotate(-14deg)' }, { transform: 'none' }], 280));
  }
  /* Mark a meal as cooked and show the plate */
  function finish(slot, p) { Loop.markCooked(slot); App.go('done', { slot, fresh: true }, { plate: p }); }

  return { count, dateText, dishOf, weekbar, goSlab, HELD, mealWords, line, desk, paints, act, pic, facts, band, prepFor, cookSlab, mealActs, trio, isMade, mealRow, finish, fitTitles, press };
})();
