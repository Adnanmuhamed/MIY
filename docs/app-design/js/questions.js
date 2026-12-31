/* The 15 questions. Options, order, ids and saved values are the approved ones.
   Each fills the tray beside or under its title; the matching styles are in css/questions.css.
   Every compartment is made alike: words top left, tick top right, food bottom right, pushed past the edge. */
{
  const ANY = 'Choose at least one to continue.', ONE = 'Pick one to continue.';
  const some = v => (v || []).length > 0;
  const things = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  /* The end of a reply that only shows where there is room, so the button never changes height on a tap */
  const wide = t => `<span class="q-wide">${t}</span>`;
  /* The food has its own box, so it can never lie under the words */
  const dish = (inside, cls = '') => `<span class="q-art ${cls}">${inside}</span>`;
  const art = (id, cls) => dish(plate(Art.item(id)), cls);
  /* With an allergy saved, no dish is shown: a covered one */
  const signed = (id, ic, cls) => isHeld() ? dish(plate(Art.full(0) + `<i class="q-sign">${icon(ic, 24)}</i>`), cls) : art(id, cls);
  const covered = (id, cls) => isHeld() ? dish(plate(Art.lid()), cls) : art(id, cls);
  /* A real photo, cropped inside its plate so it fills the tile edge to edge. Never with an allergy saved. */
  const shot = (id, cls = '') => isHeld() ? dish(plate(Art.lid()), cls) : `<span class="q-art shot ${cls}"><img src="img/food/${id}.webp" width="720" height="720" alt="" decoding="async"></span>`;
  const noted = f => v => isHeld() ? 'Noted' : f(v);
  const words = o => `<span class="q-w"><b>${o.label}</b>${o.sub ? `<small>${o.sub}</small>` : ''}</span>`;
  const box = () => tick(false, 20);
  /* choices() draws into a whole tray; this points it at one part of it, with its own value */
  const part = (root, get, set) => ({ root, get value() { return get(); }, set });
  /* Scroll something into view just above the button, without moving focus */
  const reveal = el => {
    const foot = $('.foot', el.closest('.q')), side = getComputedStyle(foot).position !== 'sticky', s = side && el.closest('.tray').scrollHeight > el.closest('.tray').clientHeight ? el.closest('.tray') : el.closest('.screen');
    const end = side ? s.getBoundingClientRect().bottom : foot.getBoundingClientRect().top, gap = el.getBoundingClientRect().bottom + 16 - end;
    if (gap > 0) s.scrollBy({ top: gap, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  };
  const peopleText = p => (p || '2') + (p === '1' ? ' person' : ' people');
  /* Q9 and Q13 can be skipped. When editing there is no Skip, so an empty list is an answer too. */
  const orNone = v => some(v) || (editing && Array.isArray(v));
  const startEmpty = api => { if (api.edit && !Array.isArray(api.value)) api.value = []; };
  const keepEmpty = api => { if (api.edit && !some(api.value)) api.set([]); };
  /* Enter goes on from the title, from a single choice and from the slider. On a many-choice button Enter picks it,
     unless it was picked with a finger or a mouse: then the hand moves to the keyboard to go on. */
  let editing = false;
  const ask = def => question({ ...def, options: (body, api) => {
    editing = api.edit;
    const form = body.closest('form'); let hand = false;
    body.addEventListener('pointerdown', () => { hand = true; });
    form.addEventListener('keydown', e => {
      if (e.key !== 'Enter') { if (e.key !== ' ') hand = false; return; }
      if (e.defaultPrevented || e.isComposing) return;
      if (e.repeat) return e.preventDefault();
      const on = e.target;
      if (on.matches('h1,input') || (hand && on.matches('.tray [aria-pressed]'))) { e.preventDefault(); form.requestSubmit(); }
    });
    def.options(body, api);
    const q = body.closest('.q'), p = $('.help', q), skip = $('[data-skip]', q), said = $('.reply', q), set = $('[role=radiogroup]', body);
    /* The last two words of the line under the title stay together */
    if (p) p.innerHTML = p.innerHTML.replace(/ ([^\s<>]+ [^\s<>]+)$/, ' <span class="q-nb">$1</span>');
    /* Skip stands beside Continue, under the thumb, while nothing is picked */
    if (skip) { skip.className = 'q-skip'; $('.foot', q).append(skip); }
    if (set) { said.id = 'q-said-' + def.n; set.setAttribute('aria-describedby', said.id); }
  } });

  const MINUS = '<svg class="ic" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 11h14v2H5z"/></svg>';

  /* ---------- "Something else": one more choice that opens a field ----------
     What is typed is saved in the same list as the choices beside it, and shows as a row that a tap takes away again.
     o: { list: the choices, alias: { word: id }, label, sub, field, eg, paint(): redraw the choices, refuse(id): why a choice can't be picked }
     Returns { pending }: call it after any other change, so typed words are never lost. api.flush() adds what is still in the field. */
  const plain = t => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
  const ADDS = 'Adds what you typed';
  function writeIn(api, host, o) {
    const n = api.root.closest('.q').dataset.q, ids = o.list.map(x => x.id), mine = () => (api.value || []).filter(x => !ids.includes(x));
    host.className = 'q-else';
    host.innerHTML = `<button type="button" class="cell q-open" aria-expanded="false" aria-controls="else-${n}"><span class="q-pen" aria-hidden="true">${icon('edit', 24)}</span>${words({ label: o.label, sub: o.sub })}<span class="q-more" aria-hidden="true">${icon('moredown', 24)}</span></button>
      <div class="q-mine"></div>
      <div class="q-write" id="else-${n}" hidden><label class="lbl" for="else-in-${n}">${o.field}</label>
      <div class="q-join"><input id="else-in-${n}" class="field" type="text" maxlength="40" autocomplete="off" enterkeyhint="done" placeholder="${o.eg}"><button type="button" class="q-addb">Add</button></div></div>
      <p class="q-said" aria-live="polite"></p>`;
    const open = $('.q-open', host), box = $('.q-write', host), rows = $('.q-mine', host), input = $('input', host), said = $('.q-said', host), form = host.closest('form'), next = $('[data-next]', form), skip = $('[data-skip]', form);
    const paint = () => {
      rows.innerHTML = mine().map(x => `<button type="button" class="cell on" data-x="${esc(x)}"><span class="q-w"><b>${soft(x)}</b></span><span class="sr">Remove</span>${icon('close', 24)}</button>`).join('');
      open.setAttribute('aria-expanded', String(!box.hidden));
    };
    const pending = () => { const t = !!input.value.trim(); $('.q-addb', host).classList.toggle('ready', t); if (!t) return api.refresh(); if (skip) skip.hidden = true; next.setAttribute('aria-disabled', 'false'); api.hint(ADDS); };
    const find = t => { const k = plain(t); const hit = o.list.find(x => plain(x.label) === k || plain(x.id) === k); return hit ? hit.id : (o.alias || {})[k] || mine().find(x => plain(x) === k); };
    const add = () => {
      const typed = input.value.split(',').map(x => x.trim().replace(/\s+/g, ' ')).filter(x => plain(x)); if (!typed.length) { if (input.value) { input.value = ''; pending(); } return; }
      const v = [...(api.value || [])]; let note = '', added = 0;
      typed.forEach(t => {
        const x = find(t), no = x && o.refuse && o.refuse(x); if (no) { note = no; return; }
        if (x) { const l = o.list.find(y => y.id === x); note = `${l ? l.label : x} is already here, so it is selected.`; if (!v.includes(x)) v.push(x); } else { v.push(cap(t)); added++; }
      });
      input.value = ''; api.set([...new Set(v)]); paint(); o.paint && o.paint(); pending(); said.textContent = note || (added > 1 ? added + ' added.' : v[v.length - 1] + ' added.');
    };
    open.onclick = () => { box.hidden = !box.hidden; paint(); if (!box.hidden) { input.focus({ preventScroll: true }); reveal(box); } };
    rows.onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x; api.set((api.value || []).filter(y => y !== x)); paint(); pending(); said.textContent = x + ' removed.'; open.focus({ preventScroll: true }); };
    input.oninput = () => { said.textContent = ''; pending(); }; input.onfocus = () => setTimeout(() => input.isConnected && reveal(box), 300);
    const more = () => { add(); input.focus({ preventScroll: true }); reveal(host); };
    $('.q-addb', host).onclick = more;
    /* Enter adds what is typed. With an empty field it goes on, like everywhere else. */
    input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && input.value.trim()) { e.preventDefault(); if (!e.repeat) more(); } };
    api.flush = add; paint();
    return { pending };
  }
  const flush = api => api.flush && api.flush();
  /* A place for choices and a place for the row that opens the field, one under the other */
  const slots = (body, ...cls) => { body.innerHTML = `<div class="q-stack">${cls.map(c => `<div class="${c}"></div>`).join('')}</div>`; return [...body.firstElementChild.children]; };

  /* ---------- About you ---------- */
  const GOALS = [
    { id: 'save_money', label: 'Save money', icon: 'money' }, { id: 'order_out_less', label: 'Order out less', icon: 'takeout' },
    { id: 'eat_healthier', label: 'Eat healthier', icon: 'heart' }, { id: 'save_time', label: 'Save time', icon: 'clock' },
    { id: 'learn_to_cook', label: 'Learn to cook', icon: 'book' }, { id: 'waste_less_food', label: 'Waste less food', icon: 'leaf' }];
  ask({
    n: 1, title: 'What are you trying to achieve?', html: 'What are <span class="ph">you trying</span> <span class="ph">to achieve?</span>', help: 'Choose any that apply.', hint: ANY, valid: some,
    reply: v => GOALS.find(g => g.id === v[0]).label + (v.length > 1 ? ` + ${v.length - 1} more` : '') + wide('. Got it.'),
    options: (body, api) => choices(api, GOALS, { many: true, cls: 'q-six', listLabel: 'What are you trying to achieve?',
      tile: o => words(o) + box() + art(o.id) })
  });

  const SHOPS = [
    { id: 'instamart', label: 'Instamart' }, { id: 'zepto', label: 'Zepto' }, { id: 'blinkit', label: 'Blinkit' }, { id: 'bigbasket', label: 'BigBasket' },
    { id: 'local_market', label: 'Local shop, market or supermarket' }];
  ask({
    n: 2, title: 'Where do you shop for groceries?', html: 'Where do <span class="ph">you shop</span> <span class="ph">for groceries?</span>', help: 'Choose any that you use.', hint: ANY, valid: some, before: flush,
    reply: v => { const s = SHOPS.find(x => x.id === v[0]); return v.length > 1 ? things(v.length, 'place') + ' to shop, noted' : v[0] === 'local_market' ? 'Shopping close to home' : (s ? s.label : soft(v[0])) + ' it is'; },
    options: (body, api) => {
      const [list, more] = slots(body, 'q-list', 'q-else'); let typed = null;
      const paint = choices(part(list, () => api.value, v => { api.set(v); typed.pending(); }), SHOPS, { many: true, cls: 'q-shops', listLabel: 'Where do you shop for groceries?', itemCls: o => o.id === 'local_market' ? 'band' : '',
        tile: o => words(o) + box() + (o.id === 'local_market' ? '<span class="q-art shot side bag"><img src="img/groceries-bag.webp" width="1200" height="896" alt=""></span>' : `<span class="q-logo"><img src="img/${o.id}.png" width="72" height="72" alt=""></span>`) });
      typed = writeIn(api, more, { list: SHOPS, paint, label: 'Store not listed?', sub: 'Type its name', field: 'Which store?', eg: 'Type a store name',
        alias: { swiggy: 'instamart', swiggyinstamart: 'instamart', grofers: 'blinkit', bbnow: 'bigbasket', bb: 'bigbasket', supermarket: 'local_market', market: 'local_market', localmarket: 'local_market', localshop: 'local_market', kirana: 'local_market' } });
    }
  });

  /* A round table: one plate is laid for everybody. The number is exact, because every amount in the recipes and the list uses it. */
  const MOST = 12, SAID = ['', 'Just me', 'Two of us', 'Three of us', 'Four of us', 'Five of us'];
  const table = n => `<svg viewBox="0 0 320 320" aria-hidden="true"><circle class="t-top" cx="160" cy="160" r="156"/>${Array.from({ length: n }, (_, i) => { const a = (i / n * 360 - 90) * Math.PI / 180, r = n > 8 ? 27 : 32, k = 156 - r - 8;
    return `<g class="t-plate" style="--i:${i}" transform="translate(${(160 + k * Math.cos(a)).toFixed(1)} ${(160 + k * Math.sin(a)).toFixed(1)})"><g><circle class="p1" r="${r}"/><circle class="p2" r="${r * .74}"/><circle class="p3" cx="${-r * .24}" cy="${-r * .16}" r="${r * .3}"/><circle class="p4" cx="${r * .28}" cy="${-r * .06}" r="${r * .22}"/><circle class="p5" cx="${-r * .02}" cy="${r * .34}" r="${r * .24}"/></g></g>`; }).join('')}</svg>`;
  let eaters = 2;
  ask({
    n: 3, title: 'How many people are you cooking for?', html: 'How many <span class="ph">people are you</span> <span class="ph">cooking for?</span>', help: 'Count yourself and everyone who eats what you cook.', hint: 'Keep this, or change the number', valid: v => !!v,
    reply: v => 'Portions set for ' + v, before: api => api.set(String(eaters)),
    options: (body, api) => {
      const saved = api.value; eaters = saved ? +saved : 2;
      body.innerHTML = `<div class="q-seats"><div class="q-tablewrap"><div class="q-tb"></div><p class="q-eat" aria-live="polite"><b></b><span></span></p></div>
        <div class="q-step"><button type="button" class="round" data-by="-1" aria-label="One person fewer">${MINUS}</button><button type="button" class="round" data-by="1" aria-label="One person more">${icon('plus', 28)}</button></div></div>`;
      const paint = grew => { $('.q-tb', body).innerHTML = table(eaters); $('.q-eat b', body).textContent = eaters; $('.q-eat span', body).textContent = SAID[eaters] || eaters + ' of us';
        if (grew) { const l = $$('.t-plate>g', body); move(l[l.length - 1], [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320); }
        $$('[data-by]', body).forEach(b => b.setAttribute('aria-disabled', String(eaters === (b.dataset.by < 0 ? 1 : MOST)))); };
      $$('[data-by]', body).forEach(b => { b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') return; eaters += +b.dataset.by; api.set(String(eaters)); paint(b.dataset.by > 0); buzz(8); }; });
      paint(); if (!saved) queueMicrotask(() => { const b = $('[data-next]', body.closest('form')); if (b) b.setAttribute('aria-disabled', 'false'); });
    }
  });

  ask({
    n: 4, title: 'Which meals should we plan?', html: 'Which meals <span class="ph">should we plan?</span>', help: 'Choose any that you want covered.', hint: ANY, valid: some,
    reply: v => v.length === 4 ? 'All four, coming up' : cap(andList(['breakfast', 'lunch', 'snack', 'dinner'].filter(m => v.includes(m)).map(m => m === 'snack' ? 'snacks' : m))),
    options: (body, api) => choices(api, [{ id: 'breakfast', label: 'Breakfast', sub: 'Morning meals' }, { id: 'lunch', label: 'Lunch', sub: 'Midday meals' }, { id: 'snack', label: 'Snacks', sub: 'Something with evening chai' }, { id: 'dinner', label: 'Dinner', sub: 'Evening meals' }],
      { many: true, cls: 'q-bands', listLabel: 'Which meals should we plan?', itemCls: () => 'band', tile: o => words(o) + box() + shot({ breakfast: 'idli_sambar', lunch: 'rajma_chawal', snack: 'poha', dinner: 'palak_paneer_roti' }[o.id], 'side') })
  });

  /* Seven plates, set out as on a table: 2, 3, 2. A picked day is a full plate. */
  const dayPlates = (api, label) => choices(api, DAYS.map(d => ({ id: d })), { many: true, cls: 'q-days', listLabel: label,
    tile: o => `<span class="q-dish">${plate(Art.full(0))}<i></i></span><span class="sr">${DAYNAME[o.id]}</span><span class="q-day" aria-hidden="true">${icon('check', 24)}${o.id}</span>` });
  const QUICK = [['Mon to Fri', DAYS.slice(0, 5)], ['Every day', DAYS]];
  ask({
    n: 5, title: 'Which days will you cook?', html: 'Which days <span class="ph">will you cook?</span>', help: 'Pick the days you plan to cook at home.', hint: 'Choose at least one day.', valid: some,
    reply: v => {
      const meals = ['breakfast', 'lunch', 'snack', 'dinner'].filter(m => (Store.answer(4) || []).includes(m)), d = things(v.length, 'day');
      return meals.length ? things(v.length * meals.length, 'meal') + ' to plan' + wide(`: ${d}, ${andList(meals)}`) : d + ' a week';
    },
    options: (body, api) => {
      body.innerHTML = `<div class="q-quick" role="group" aria-label="Quick choices">${QUICK.map(([l], i) => `<button type="button" class="cell" aria-pressed="false">${words({ label: l })}${box()}</button>`).join('')}</div><div class="q-table"></div>`;
      const quick = $$('.q-quick .cell', body), is = days => (api.value || []).length === days.length && days.every(d => api.value.includes(d));
      const mark = () => quick.forEach((b, i) => { const on = is(QUICK[i][1]); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      const paint = dayPlates(part($('.q-table', body), () => api.value, v => { api.set(v); mark(); }), 'Which days will you cook?');
      /* A quick choice keeps the days already picked, in their order, and adds the rest. A second tap clears them. */
      quick.forEach((b, i) => { b.onclick = () => {
        const days = QUICK[i][1], kept = (api.value || []).filter(d => days.includes(d));
        api.set(is(days) ? [] : [...kept, ...days.filter(d => !kept.includes(d))]); paint(); mark();
      }; });
      mark();
    }
  });

  /* ---------- Your food ---------- */
  ask({
    n: 6, title: 'What do you eat?', html: 'What do <span class="ph">you eat?</span>', help: 'Pick one so every dish fits.', hint: ONE, valid: v => !!v,
    reply: v => ({ vegan: 'Only vegan dishes for you', veg: 'Only veg dishes for you', egg: 'Veg dishes, plus eggs', non_veg: 'Meat, fish and eggs are in' })[v],
    options: (body, api) => choices(api, [
      { id: 'vegan', label: 'Vegan', sub: 'No dairy, eggs or honey' }, { id: 'veg', label: 'Veg', sub: 'No meat, fish or eggs' },
      { id: 'egg', label: 'Eggetarian', sub: 'Veg + eggs' }, { id: 'non_veg', label: 'Non-veg', sub: 'Includes meat, fish &amp; eggs' }],
      { auto: true, cls: 'q-four', listLabel: 'What do you eat?', tile: o => words(o) + box() + shot({ vegan: 'chana_masala_roti', veg: 'paneer_butter_masala', egg: 'egg_curry_rice', non_veg: 'chicken_curry_rice' }[o.id]) }),
    /* Veg-only days are cleared here, on the way out, so trying another diet never loses them */
    next: v => { if (v === 'egg' || v === 'non_veg') return 7; Store.setAnswer(7, []); return 8; }
  });

  const veg = v => ({ days: (v && v.days) || [], none: !!(v && v.none) });
  ask({
    n: 7, title: 'Any veg-only days?', html: 'Any <span class="ph">veg-only days?</span>', help: 'No meat, fish or eggs on the days you pick.', hint: 'Pick a day, or No veg-only days.',
    valid: v => veg(v).none || veg(v).days.length > 0,
    reply: v => { const d = veg(v).days; return veg(v).none ? 'The same all week' : d.length === 7 ? 'Veg-only every day' : 'Veg-only on ' + (d.length > 3 && !/ to /.test(dayText(d)) ? d.length + ' days' : dayText(d)); },
    options: (body, api) => {
      body.innerHTML = `<div class="q-table"></div><button type="button" class="cell q-none" aria-pressed="false">${words({ label: 'No veg-only days' })}${box()}</button>`;
      const none = $('.q-none', body);
      const mark = () => { const on = veg(api.value).none; none.classList.toggle('on', on); none.setAttribute('aria-pressed', String(on)); };
      const paint = dayPlates(part($('.q-table', body), () => veg(api.value).days, d => { api.set({ days: d, none: false }); mark(); }), 'Veg-only days');
      none.onclick = () => { const v = veg(api.value); api.set({ days: v.none ? v.days : [], none: !v.none }); paint(); mark(); };
      mark();
    }
  });

  /* The main food allergens, with one row to say none and one to type another. The saved shape is the original's. */
  const others = v => v.items.length === 1 && v.items[0] === 'others';
  ask({
    n: 8, title: 'Any allergies?', help: 'Pick everything that applies. We never suggest food that contains it.',
    valid: v => !!v && v.items.length > 0 && !(others(v) && !(v.otherText || '').trim()),
    /* Going on with Others off: what was typed there no longer counts */
    before: api => { const v = api.value; if (v && v.otherText && !v.items.includes('others')) { Loop.tidyAllergies?.(); api.set({ items: v.items, otherText: '' }); } },
    options: (body, api) => {
      const s = api.value && Array.isArray(api.value.items) ? api.value : { items: [], otherText: '' };
      /* Older answers can hold typed words with Others off. They count as an allergy, so Others opens ticked. */
      if ((s.otherText || '').trim() && !s.items.includes('others')) { s.items = [...s.items.filter(x => x !== 'none'), 'others']; api.value = { items: s.items, otherText: s.otherText }; Store.setAnswer(8, api.value); }
      const glyph = { ...ALLERGEN_ICONS, others: icon('edit', 24), none: icon('check', 24) };
      const field = '<div class="q-inside" hidden><label class="sr" for="others-input">Other allergies</label><input id="others-input" class="field" type="text" autocomplete="off" placeholder="e.g. mustard, kiwi"></div>';
      body.innerHTML = `<div class="q-rows" role="group" aria-label="Any allergies?">${[['none', 'No allergies'], ['dairy', 'Dairy'], ['gluten', 'Gluten'], ['peanuts', 'Peanuts'], ['tree_nuts', 'Tree nuts'], ['eggs', 'Eggs'], ['fish', 'Fish'], ['shellfish', 'Shellfish'], ['soy', 'Soy'], ['sesame', 'Sesame (til)'], ['others', 'Something else']].map(([id, label]) =>
        `<div class="q-fold is-${id}"><button type="button" class="cell" data-id="${id}" aria-pressed="false"><span class="q-glyph" aria-hidden="true">${glyph[id]}</span>${words({ label })}${box()}</button>${id === 'others' ? field : ''}</div>`).join('')}</div>`;
      const wrap = $('.q-inside', body), input = $('input', body);
      input.value = s.otherText || '';
      const save = () => api.set({ items: s.items, otherText: s.otherText });
      const paint = () => {
        $$('.cell', body).forEach(b => { const on = s.items.includes(b.dataset.id); b.classList.toggle('on', on); b.parentNode.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
        const show = s.items.includes('others'), opened = show && wrap.hidden; wrap.hidden = !show; return opened;
      };
      $('.q-rows', body).onclick = e => {
        const b = e.target.closest('.cell'); if (!b) return; const id = b.dataset.id;
        if (id === 'none') { s.items = s.items.includes('none') ? [] : ['none']; s.otherText = ''; input.value = ''; }
        else { s.items = s.items.filter(x => x !== 'none'); s.items = s.items.includes(id) ? s.items.filter(x => x !== id) : [...s.items, id]; }
        save(); if (paint()) reveal(wrap);
      };
      input.oninput = () => { s.otherText = input.value; save(); };
      paint();
    }
  });

  const DISLIKES = ['Brinjal', 'Karela (bitter gourd)', 'Lauki (bottle gourd)', 'Mushroom', 'Paneer', 'Coriander leaves'];
  const FOOD = ['brinjal', 'karela', 'lauki', 'mushroom', 'paneer', 'coriander'];
  const ALSO = { baingan: 0, eggplant: 0, aubergine: 0, mushrooms: 3, coriander: 5, dhania: 5 };
  const odd = x => DISLIKES.includes(x) ? false : !!Plan.unknown && Plan.unknown([x]).length > 0;
  let addLeft = () => {};
  const TYPED = 'Adds what you typed';
  ask({
    n: 9, title: "Anything you don't like?", html: 'Anything you <span class="ph">don\'t like?</span>', help: 'Choose any, add your own, or Skip.', hint: 'Pick at least one, or tap Skip.', skip: true, valid: orNone,
    /* Counts only foods we know, so the app never nods at a word it can't use */
    reply: v => { const v2 = v.filter(x => !odd(x)); return !v.length ? 'Nothing to leave out' : isHeld() || !v2.length ? 'Noted' : 'Leaving out ' + (v2.length > 1 ? v2.length + ' things' : esc(v2[0].replace(/ \(.*/, '').toLowerCase())); },
    before: api => { addLeft(); keepEmpty(api); },
    options: (body, api) => {
      startEmpty(api);
      const held = isHeld(), items = [...DISLIKES]; (api.value || []).forEach(x => { if (!items.includes(x)) items.push(x); });
      body.innerHTML = `${held ? `<p class="q-band" id="q-held">${plate(Art.lid())}<span>We can't suggest dishes for allergies yet. You'll add your own, and we'll keep your week and grocery list.</span></p>` : ''}
        <div class="choices q-six q-chips" role="group" aria-label="Disliked foods"></div>
        <div class="q-add"><label class="lbl" for="custom-input">Add your own</label>
        <div class="q-join"><input id="custom-input" class="field" type="text" maxlength="60" autocomplete="off" autocapitalize="off" enterkeyhint="done" placeholder="e.g. onion, garlic"><button type="button" class="q-addb">Add</button></div>
        <p class="q-said" aria-live="polite"></p></div>`;
      if (held) $('h1', body.closest('.q')).setAttribute('aria-describedby', 'q-held');       /* read out with the title */
      const list = $('.q-chips', body), input = $('input', body), said = $('.q-said', body), next = $('[data-next]', body.closest('form')), skip = $('[data-skip]', body.closest('form'));
      /* The six foods we know have a picture. A food the person types is a low band of its own. */
      const chip = x => {
        const b = document.createElement('button'), i = DISLIKES.indexOf(x), [, name, more] = x.match(/^(.*?)( \(.*\))?$/); b.type = 'button'; b.dataset.item = x;
        b.className = 'cell chip' + (i < 0 ? ' q-own' : '');
        b.innerHTML = i < 0 ? `<span class="q-w"><b>${soft(x)}</b></span>${box()}` : words({ label: name, sub: more }) + box() + art(FOOD[i]); list.append(b);
      };
      const paint = () => $$('.chip', list).forEach(b => { const on = (api.value || []).includes(b.dataset.item); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      const typing = () => { const t = !!input.value.trim(); $('.q-addb', body).classList.toggle('ready', t); if (t) { skip.hidden = true; next.setAttribute('aria-disabled', 'false'); if ($('.reply', next).dataset.t !== TYPED) api.hint(TYPED); } else api.refresh(); };
      const find = t => { t = t.toLowerCase(); return items.find(x => { const l = x.toLowerCase(), m = l.match(/^(.*?) \((.*)\)$/); return l === t || (m && (m[1] === t || m[2] === t)); }) || items[ALSO[t]]; };
      /* "onion, garlic" adds two chips; anything already in the list is selected instead of repeated */
      const add = () => {
        const typed = input.value.split(',').map(x => x.trim().replace(/\s+/g, ' ').slice(0, 30).trim()).filter(Boolean); if (!typed.length) return false;
        const v = [...(api.value || [])], fresh = []; let old = '';
        typed.forEach(t => { let x = find(t); if (x) old = x; else { x = cap(t); items.push(x); chip(x); fresh.push(x); } if (!v.includes(x)) v.push(x); });
        input.value = ''; api.set(v); paint(); typing();
        said.textContent = typed.length > 1 ? typed.length + ' added.' : old ? old + ' is already in the list, so it is selected.' : cap(typed[0]) + ' added.';
        const strange = held ? [] : fresh.filter(odd), slip = held ? '' : fresh.find(x => Plan.closest?.(x));
        if (slip) meantIt(slip, Plan.closest(slip));
        else if (strange.length) said.innerHTML = `Added. None of our dishes use ${andList(strange.map(x => soft(x.toLowerCase())))}.`;
        return true;
      };
      /* "We don't know garlc. Did you mean garlic?" One tap puts it right. */
      const meantIt = (x, meant) => {
        said.innerHTML = `<span>We don't know “${soft(x.toLowerCase())}”. Did you mean ${esc(meant.toLowerCase())}?</span><button type="button" class="pill">Use ${esc(meant.toLowerCase())}</button>`;
        $('button', said).onclick = () => {
          const i = items.indexOf(x), y = find(meant) || meant, b = $$('.chip', list).find(c => c.dataset.item === x); items.splice(i, 1); b && b.remove();
          if (!items.includes(y)) { items.push(y); chip(y); }
          api.set([...new Set((api.value || []).map(z => z === x ? y : z))]); paint(); said.textContent = y.replace(/ \(.*/, '') + ' added.'; next.focus({ preventScroll: true });
        };
      };
      addLeft = add;
      items.forEach(chip); paint(); typing();
      list.onclick = e => { const b = e.target.closest('.chip'); if (!b) return; const x = b.dataset.item, v = api.value || []; api.set(v.includes(x) ? v.filter(y => y !== x) : [...v, x]); paint(); said.textContent = ''; if (input.value.trim()) typing(); };
      input.oninput = typing; input.onfocus = () => setTimeout(() => input.isConnected && reveal(input), 300);
      const more = () => { add(); input.focus(); reveal(said); };
      $('.q-addb', body).onclick = more;
      /* Enter adds what is typed. With an empty field it goes on, like everywhere else. */
      input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && input.value.trim()) { e.preventDefault(); if (!e.repeat) more(); } };
    }
  });

  /* Kitchens from India have a photo; for homes without meat or fish, the words and the photo change with them */
  const meat = () => Store.answer(6) === 'non_veg';
  const INDIAN = () => [
    { id: 'karnataka', label: 'Karnataka', sub: 'Bisi bele bath, akki roti, benne dosa', pic: 'masala_dosa' }, { id: 'tamil', label: 'Tamil', sub: 'Idli, sambar, rasam, curd rice', pic: 'idli_sambar' },
    { id: 'andhra', label: 'Andhra &amp; Telangana', sub: 'Biryani, pappu, fiery pickles', pic: meat() ? 'chicken_pulao' : 'lemon_rice' }, { id: 'kerala', label: 'Kerala &amp; coastal', sub: meat() ? 'Appam, stew, fish curry, neer dosa' : 'Appam, stew, puttu, neer dosa', pic: meat() ? 'fish_curry_rice' : 'tomato_rasam_rice' },
    { id: 'north', label: 'North Indian', sub: 'Dal, roti, sabzi, jeera rice', pic: 'dal_tadka_rice' }, { id: 'punjabi', label: 'Punjabi', sub: Store.answer(6) === 'vegan' ? 'Rajma, chole, kulcha' : 'Rajma, chole, butter paneer', pic: 'rajma_chawal' },
    { id: 'maharashtra', label: 'Maharashtra', sub: 'Poha, pav bhaji, varan bhaat', pic: 'poha' }, { id: 'gujarati', label: 'Gujarati &amp; Rajasthani', sub: 'Thepla, dal dhokli, chilla', pic: 'besan_chilla' },
    { id: 'bengali', label: 'Bengali &amp; eastern', sub: meat() ? 'Macher jhol, khichuri, dalma' : 'Khichuri, alur dom, dalma', pic: 'moong_khichdi' }, { id: 'mix', label: 'A bit of everything', sub: 'A new state every other day', pic: 'veg_pulao' }];
  const WORLD = ['indo_chinese', 'tibetan', 'italian', 'american', 'mexican', 'japanese', 'thai', 'middle_eastern', 'continental'].map(id => ({ id, label: Loop.CUISINE[id] }));
  ask({
    n: 10, title: 'Which food could you eat every single week?', html: 'Which food could <span class="ph">you eat every</span> <span class="ph">single week?</span>', help: 'Mix states and countries. Your favourites set the menu.', hint: ANY, valid: some, before: flush,
    reply: noted(v => {
      const names = v.map(x => Loop.CUISINE[x] || x).join(', ');
      return Loop.notIndian(v) ? 'Noted. Our recipes are Indian for now.' : v.length > 3 ? v.length + ' cuisines. Your week will not get boring.' : names.length < 38 ? soft(names) : v.length + ' cuisines picked';
    }),
    options: (body, api) => {
      body.innerHTML = `<div class="q-stack"><h2 class="q-h">From Indian kitchens</h2><div class="q-list"></div><h2 class="q-h">From everywhere else</h2><p class="q-sub">We'll remember these. Our recipes are Indian for now.</p><div class="q-list"></div><div></div></div>`;
      const [a, b] = $$('.q-list', body), here = INDIAN(); let typed = null;
      const set = v => { api.set(v); typed.pending(); }, get = () => api.value;
      const one = choices(part(a, get, set), here, { many: true, cls: 'q-lands', listLabel: 'From Indian kitchens', tile: o => shot(o.pic) + words(o) + box() });
      const two = choices(part(b, get, set), WORLD, { many: true, cls: 'q-world', listLabel: 'From everywhere else', tile: o => covered(o.id) + words({ label: esc(o.label) }) + box() });
      typed = writeIn(api, body.firstElementChild.lastElementChild, { list: [...here, ...WORLD].map(o => ({ id: o.id, label: Loop.CUISINE[o.id] })), paint: () => { one(); two(); }, label: 'Anything else?', sub: 'Type a food or a place', field: 'What do you love eating?', eg: 'e.g. Goan, Spanish',
        alias: { kannada: 'karnataka', tamilnadu: 'tamil', andhra: 'andhra', telangana: 'andhra', hyderabadi: 'andhra', kerala: 'kerala', malayali: 'kerala', northindian: 'north', punjab: 'punjabi', maharashtra: 'maharashtra', marathi: 'maharashtra', gujarati: 'gujarati', gujarat: 'gujarati', rajasthani: 'gujarati', bengal: 'bengali', chinese: 'indo_chinese', momos: 'tibetan', momo: 'tibetan', pizza: 'italian', pasta: 'italian', burger: 'american', burgers: 'american', korean: 'japanese', sushi: 'japanese', ramen: 'japanese', arabic: 'middle_eastern', lebanese: 'middle_eastern' } });
    }
  });

  ask({
    n: 11, title: "What's your food vibe?", html: 'What\'s your <span class="ph">food vibe?</span>', help: 'Pick up to 3 that suit how you cook.', hint: 'Pick at least one to continue.', valid: some,
    /* One pick gets its own line; two or three are all named */
    reply: noted(v => v.length > 1 ? cap(v.map(x => ({ quick: 'quick', one_pot: 'one pot', cook_once_eat_twice: 'cook once', ghar_jaisa: 'ghar jaisa', light: 'light', restaurant_style: 'restaurant style' })[x]).join(', '))
      : ({ quick: 'Quick meals, noted', one_pot: 'One pot, less washing up', cook_once_eat_twice: 'Cook once, eat twice' + wide('. Smart.'), ghar_jaisa: 'Ghar jaisa, always good', light: 'Light and fresh, noted', restaurant_style: 'Something special too' })[v[0]]),
    options: (body, api) => {
      if ((api.value || []).length > 3) api.value = api.value.slice(0, 3);
      /* The counter sits with the title, beside the rule it counts */
      const help = $('.help', body.closest('.q')), c = document.createElement('p');
      c.className = 'q-of3'; c.setAttribute('aria-live', 'polite'); help.after(c);
      const count = () => { const n = (api.value || []).length; c.innerHTML = [1, 2, 3].map(i => `<i class="${i <= n ? 'full' : ''}"></i>`).join('') + `<span>${n} of 3</span>`; };
      choices(part(body, () => api.value, v => { api.set(v); count(); }), [
        { id: 'quick', label: 'Quick', sub: 'Ready in <span class="q-nb">20–25</span> mins', icon: 'bolt' }, { id: 'one_pot', label: 'One pot', sub: 'Less washing up', icon: 'pot' },
        { id: 'cook_once_eat_twice', label: 'Cook once, eat twice', sub: 'Smart planned leftovers', icon: 'repeat' }, { id: 'ghar_jaisa', label: 'Ghar jaisa', sub: 'Simple, <span class="q-nb">home-style</span> everyday meals', icon: 'home' },
        { id: 'light', label: 'Light', sub: 'Less oil, fresh &amp; easy', icon: 'spa' }, { id: 'restaurant_style', label: 'Restaurant style', sub: 'Special weekend treats', icon: 'restaurant' }],
        { many: true, max: 3, cls: 'q-six', listLabel: "What's your food vibe?",
          onFull: () => { const full = "That's 3. Remove one to swap."; api.hint(full); say(full); }, tile: o => words(o) + box() + (isHeld() ? signed(o.id, o.icon) : shot({ quick: 'lemon_rice', one_pot: 'veg_pulao', cook_once_eat_twice: 'rajma_chawal', ghar_jaisa: 'moong_khichdi', light: 'idli_sambar', restaurant_style: Store.answer(6) === 'vegan' ? 'chana_masala_roti' : 'paneer_butter_masala' }[o.id])) });
      count();
    }
  });

  /* ---------- Your kitchen ---------- */
  ask({
    n: 12, title: 'Which of these do you have in your kitchen?', html: 'Which of these <span class="ph">do you have</span> <span class="ph">in your kitchen?</span>', help: 'Pick everything you can cook with.', hint: ANY, valid: some,
    reply: noted(v => v.length > 7 ? 'A fully set kitchen' : v.length > 1 ? things(v.length, 'thing') + ' to cook with' : Loop.KITCHEN[v[0]] + ', noted'),
    options: (body, api) => choices(api, Object.keys(Loop.KITCHEN).map(id => ({ id, label: Loop.KITCHEN[id] })),
      { many: true, cls: 'q-tools', listLabel: 'Which of these do you have in your kitchen?', tile: o => art(o.id) + words(o) + box() })
  });

  const PANTRY = [
    { id: 'rice', label: 'Rice', sub: 'Basmati or everyday rice' }, { id: 'atta', label: 'Atta', sub: 'Whole wheat flour for rotis' }, { id: 'dal', label: 'Dal', sub: 'Toor, moong or masoor dal' },
    { id: 'oil', label: 'Oil', sub: 'Everyday cooking oil' }, { id: 'masalas', label: 'Masalas', sub: 'Haldi, jeera &amp; everyday spices' }];
  /* The original rule: gluten picked, or gluten, wheat, atta or maida typed under Others */
  const noAtta = () => {
    const a = Store.answer(8) || {};
    return (Array.isArray(a.items) && a.items.some(x => String(x).toLowerCase() === 'gluten')) || String(a.otherText || '').split(',').some(e => /gluten|wheat|atta|maida/.test(e.toLowerCase()));
  };
  ask({
    n: 13, title: 'What do you already have at home?', html: 'What do you already have <span class="ph">at home?</span>', help: "We'll leave these off your grocery list.", hint: 'Pick at least one, or tap Skip.', skip: true, valid: orNone, before: api => { flush(api); keepEmpty(api); },
    reply: v => v.length ? things(v.length, 'thing') + ' already at home' : 'Everything goes on your list',
    options: (body, api) => {
      startEmpty(api);
      const hide = noAtta();
      if (hide && (api.value || []).includes('atta')) { api.value = api.value.filter(x => x !== 'atta'); Store.setAnswer(13, api.value); }
      const [wrap, more] = slots(body, 'q-list', 'q-else'); let typed = null;
      const paint = choices(part(wrap, () => api.value, v => { api.set(v); typed.pending(); }), PANTRY.filter(o => !hide || o.id !== 'atta'), { many: true, cls: hide ? 'q-four' : 'q-pantry', listLabel: 'What do you already have at home?',
        itemCls: o => o.id === 'masalas' && !hide ? 'band' : '', tile: o => words(o) + box() + art(o.id, o.id === 'masalas' && !hide ? 'side' : '') });
      typed = writeIn(api, more, { list: PANTRY, paint, label: 'Something else?', sub: 'Type what you have', field: 'What else is at home?', eg: 'e.g. onions, poha',
        refuse: id => hide && id === 'atta' ? 'Atta is hidden because of the allergy you listed.' : '',
        alias: { wheatflour: 'atta', cookingoil: 'oil', masala: 'masalas', spices: 'masalas', lentils: 'dal', daal: 'dal', chawal: 'rice' } });
      if (hide) body.insertAdjacentHTML('beforeend', `<p class="q-note">${icon('info', 24)}<span>Atta is hidden because of the allergy you listed.</span></p>`);
    }
  });

  /* ---------- Your target ---------- */
  const kcalOk = c => +c >= 1200 && +c <= 4000;
  const kcalWay = c => !c ? 'Enter your daily calories.' : +c < 1200 ? 'Too low. Enter 1,200 or more.' : 'Too high. Enter 4,000 or less.';
  /* Macros: calories in a gram, and the lowest and highest share the buttons go to */
  const MACROS = [{ id: 'protein', label: 'Protein', kcal: 4, min: 10, max: 50 }, { id: 'carbs', label: 'Carbs', kcal: 4, min: 10, max: 70 }, { id: 'fat', label: 'Fat', kcal: 9, min: 15, max: 60 }];
  const STYLES = [{ id: 'balanced', label: 'Balanced', split: { protein: 20, carbs: 50, fat: 30 } }, { id: 'high_protein', label: 'High protein', split: { protein: 30, carbs: 40, fat: 30 } }, { id: 'low_carb', label: 'Low carb', split: { protein: 30, carbs: 25, fat: 45 } }, { id: 'custom', label: 'Custom' }];
  const sum = m => m.protein + m.carbs + m.fat;
  const offBy = m => sum(m) > 100 ? `Take off ${sum(m) - 100}% to reach 100%.` : `Add ${100 - sum(m)}% to reach 100%.`;
  const kcal = { typed: '', check() {} };
  /* A tap does it once. Holding the button down keeps going. */
  const hold = (b, act) => {
    let wait = 0, run = 0, held = false; const stop = () => { clearTimeout(wait); clearInterval(run); };
    b.onpointerdown = e => { if (e.button) return; held = false; stop(); wait = setTimeout(() => { held = true; run = setInterval(() => b.isConnected && b.getAttribute('aria-disabled') !== 'true' ? act() : stop(), 110); }, 420); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.oncontextmenu = e => e.preventDefault();
    b.onclick = () => { stop(); if (held) { held = false; return; } if (b.getAttribute('aria-disabled') !== 'true') { act(); buzz(8); } };
  };
  ask({
    n: 14, title: 'Got a calorie target?', html: 'Got a <span class="ph">calorie target?</span>', help: 'We can keep things simple or plan around your daily goal.',
    hint: v => !v || !v.mode ? ONE : !v.free && !kcalOk(kcal.typed) ? kcalWay(kcal.typed) : offBy(v.split),
    valid: v => !!v && (v.mode === 'simple' || (v.mode === 'custom' && (v.free || kcalOk(v.calories)) && (!v.split || sum(v.split) === 100))),
    reply: noted(v => v.mode === 'simple' ? 'Balanced portions, no counting' : "Noted. Dishes don't show calories yet."),
    before: () => kcal.check(),
    options: (body, api) => {
      const was = api.value && api.value.mode === 'custom' ? api.value : {};
      let left = false, press = -1e4, free = !!was.free, style = was.style || 'balanced', split = { ...(was.split || STYLES[0].split) };
      kcal.typed = String(was.calories || 2000);
      const card = (id, pic, label, sub) => `<label class="cell band" data-id="${id}"><input type="radio" name="kcal_mode" value="${id}">${words({ label, sub })}${box()}${pic}</label>`;
      const by = (what, n, label) => `<button type="button" class="n-by${n > 0 ? ' more' : ''}" data-m="${what}" data-by="${n}" aria-label="${label}">${n > 0 ? icon('plus', 24) : MINUS}</button>`;
      const mini = m => `<span class="n-mini" aria-hidden="true">${MACROS.map(x => `<i class="is-${x.id}" style="flex-grow:${m[x.id]}"></i>`).join('')}</span>`;
      body.innerHTML = `<div class="q-goal" role="radiogroup" aria-label="Got a calorie target?">
        <div class="q-fold">${card('simple', covered('keep_simple', 'side'), 'No, keep it simple', 'Balanced <span class="q-nb">home-cooked</span> portions without counting')}</div>
        <div class="q-fold">${card('custom', signed('calorie_target', 'edit', 'side'), 'Yes, I have one', 'Set your calories and macros')}</div></div>
        <div class="n-goals" hidden>
          <h2 class="q-h">Daily calories per person</h2>
          <section class="n-card n-day">
            <div class="n-dial">${by('kcal', -50, '50 calories fewer')}
              <div class="n-ring"><svg viewBox="0 0 128 128" aria-hidden="true">${MACROS.map(x => `<circle class="is-${x.id}" cx="64" cy="64" r="56" pathLength="100"/>`).join('')}</svg>
                <label class="n-mid"><input id="kcal-input" type="text" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="Daily calories per person" aria-describedby="kcal-err"><span>kcal a day</span></label>
                <p class="n-none" hidden>No daily<br>number</p></div>
              ${by('kcal', 50, '50 calories more')}</div>
            <p class="err" id="kcal-err" role="alert" hidden></p>
            <button type="button" class="n-link"></button></section>
          <h2 class="q-h">Macro split</h2>
          <section class="n-card">
            <div class="n-styles" role="group" aria-label="Macro split">${STYLES.map(x => `<button type="button" data-style="${x.id}" aria-pressed="false">${x.split ? mini(x.split) : icon('edit', 20)}<span>${x.label}</span></button>`).join('')}</div>
            ${MACROS.map(x => `<div class="n-row" data-row="${x.id}"><i class="n-dot is-${x.id}" aria-hidden="true"></i><b>${x.label}</b><p><strong></strong><span></span></p>${by(x.id, -5, x.label + ', 5 percent less')}${by(x.id, 5, x.label + ', 5 percent more')}<span class="n-bar" aria-hidden="true"><i class="is-${x.id}"></i></span></div>`).join('')}
            <p class="n-total" aria-live="polite"></p></section></div>
        <p class="q-note">${icon('info', 24)}<span>Pregnant, under 18 or managing a health condition? Choose 'No, keep it simple' and ask your doctor.</span></p>`;
      const goals = $('.n-goals', body), input = $('#kcal-input', body), err = $('.err', body), mid = $('.n-mid', body), none = $('.n-none', body), link = $('.n-link', body), total = $('.n-total', body);
      const num = n => Number(n).toLocaleString('en-IN');
      const paint = () => {
        const mode = api.value && api.value.mode, t = kcal.typed, ok = kcalOk(t), bad = mode === 'custom' && !free && !ok && (left || t.length >= 4), all = sum(split);
        $$('.cell', body).forEach(c => { const on = c.dataset.id === mode; c.classList.toggle('on', on); c.parentNode.classList.toggle('on', on); $('input', c).checked = on; });
        goals.hidden = mode !== 'custom';
        if (document.activeElement !== input) input.value = t ? num(t) : '';
        bad ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid');
        const words = bad ? icon('warning', 24) + `<span>${kcalWay(t)}</span>` : ''; if (err.dataset.t !== words) { err.dataset.t = words; err.innerHTML = words; } err.hidden = !bad;
        mid.hidden = free; none.hidden = !free; link.textContent = free ? 'Set a daily number' : 'No daily number';
        $$('[data-m=kcal]', body).forEach(b => { b.style.visibility = free ? 'hidden' : ''; b.setAttribute('aria-disabled', String(b.dataset.by < 0 ? +t <= 1200 : +t >= 4000)); });
        let from = 0; $$('.n-ring circle', body).forEach((c, i) => { const w = split[MACROS[i].id] / all * 100; c.style.strokeDasharray = `${Math.max(0, w - 1.2)} 100`; c.style.strokeDashoffset = -(from + .6); from += w; });
        $$('[data-style]', body).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.style === style)));
        MACROS.forEach(x => { const r = $(`[data-row=${x.id}]`, body), v = split[x.id], g = !free && ok;
          $('strong', r).textContent = g ? Math.round(t * v / 100 / x.kcal) + ' g' : ''; $('p span', r).textContent = v + '%'; $('.n-bar i', r).style.width = v + '%';
          $$('[data-by]', r).forEach(b => b.setAttribute('aria-disabled', String(b.dataset.by < 0 ? v <= x.min : v >= x.max))); });
        const line = all === 100 ? 'Total 100%' : `Total ${all}%. ${offBy(split)}`; if (total.textContent !== line) total.textContent = line; total.classList.toggle('off', all !== 100);
      };
      const save = mode => { api.set(mode === 'simple' ? { mode, calories: null } : { mode, calories: !free && kcalOk(kcal.typed) ? +kcal.typed : null, free, style, split: { ...split } }); paint(); };
      kcal.check = () => { if (api.value && api.value.mode === 'custom' && !free && !kcalOk(kcal.typed)) { left = true; paint(); reveal(err); } };
      /* A finger or a mouse on "No, keep it simple" moves on by itself, as choices({ auto }) does. The other answer opens the targets. */
      $('.q-goal', body).onpointerdown = e => { if (e.pointerType === 'mouse' || e.pressure > 0) press = e.timeStamp; };
      $('.q-goal', body).onchange = e => {
        save(e.target.value);
        if (e.target.value === 'simple') return e.timeStamp - press < 1200 ? api.advance() : api.stay();
        api.stay(); const s = body.closest('.screen'); s.scrollBy({ top: goals.getBoundingClientRect().top - s.getBoundingClientRect().top - 110, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
      };
      $$('[data-m]', body).forEach(b => hold(b, () => {
        const m = b.dataset.m, d = +b.dataset.by;
        if (m === 'kcal') { const c = +kcal.typed || 2000; kcal.typed = String(Math.min(4000, Math.max(1200, d > 0 ? Math.floor(c / 50) * 50 + 50 : Math.ceil(c / 50) * 50 - 50))); left = false; }
        else { const x = MACROS.find(y => y.id === m); split[m] = Math.min(x.max, Math.max(x.min, split[m] + d)); style = 'custom'; }
        save('custom');
      }));
      $$('[data-style]', body).forEach(b => { b.onclick = () => { const x = STYLES.find(y => y.id === b.dataset.style); style = x.id; if (x.split) split = { ...x.split }; save('custom'); buzz(8); }; });
      link.onclick = () => { free = !free; left = false; if (!free && !kcalOk(kcal.typed)) kcal.typed = '2000'; save('custom'); };
      input.oninput = () => { const c = input.value.replace(/\..*$/, '').replace(/\D/g, '').slice(0, 5); if (c !== input.value) input.value = c; kcal.typed = c; if (kcalOk(c)) left = false; save('custom'); };
      input.onfocus = () => { input.value = kcal.typed; input.select(); };
      /* The message waits a moment, so the page never moves under a finger that is on its way to another button */
      input.onblur = () => setTimeout(() => { if (!input.isConnected || document.activeElement === input) return; if (!kcalOk(kcal.typed)) left = true; paint(); }, 220);
      paint();
    }
  });

  const STEP = 250, MIN = 1500, START = { 1: 1500, 2: 2500, 3: 4000 };
  const cooks = () => String(Store.answer(3) || '2'), suggested = () => START[cooks()] || +cooks() * 1250; let MAX = 8000; const reach = () => { MAX = +cooks() > 4 ? +cooks() * 2000 : 8000; };
  /* Which head count the saved amount was chosen for lives in the app state, not in the answers */
  const chosenFor = () => Store.patch({ budgetFor: cooks() });
  let budget = 0;
  ask({
    n: 15, title: "Here's your suggested weekly grocery budget", tight: true, html: 'Here\'s your <span class="ph">suggested weekly</span> <span class="ph">grocery budget</span>', help: () => `Starting at ${money(suggested())}/wk <span class="q-nb">for ${peopleText(cooks())}.</span> <span class="q-nb">Slide to adjust.</span>`,
    button: 'See my plan', next: () => 'plan', hint: 'Keep this, or slide to change it', valid: v => { reach(); return typeof v === 'number' && v >= MIN && v <= MAX; },
    reply: noted(() => 'Your plate is full'),
    before: api => { api.set(budget); chosenFor(); },
    options: (body, api) => {
      reach(); const saved = typeof api.value === 'number' && api.value >= MIN && api.value <= MAX, was = Store.state().budgetFor;
      if (!saved) api.value = undefined;
      budget = saved ? api.value : suggested();
      const differs = saved && was && was !== cooks() && budget !== suggested();
      body.innerHTML = `${differs ? `<div class="q-differs"><p>You now cook for ${esc(cooks())}. We suggest ${money(suggested())}.</p><div><button type="button" class="pill" data-use>Use ${money(suggested())}</button><button type="button" class="pill" data-keep>Keep ${money(budget)}</button></div></div>` : ''}
        <div class="q-purse"><p class="q-amt" aria-hidden="true"></p><p class="q-per">A guide. Shop prices vary.</p>
          <div class="q-slide"><button type="button" class="round" data-by="-1" aria-label="${STEP} rupees less">${MINUS}</button>
            <div class="q-range"><i aria-hidden="true"></i><input type="range" min="${MIN}" max="${MAX}" step="${STEP}" aria-label="Weekly grocery budget in rupees"></div>
            <button type="button" class="round" data-by="1" aria-label="${STEP} rupees more">${icon('plus', 24)}</button></div></div>
        <div class="q-sums"><p><b class="q-n"></b><span class="q-nl"></span></p><p><b class="q-m"></b><span>a meal${wide(' for ' + peopleText(cooks()))}</span></p></div>`;
      const r = $('.q-range input', body), sl = $('.q-range', body), by = $$('[data-by]', body);
      const paint = () => {
        const a = { ...Store.answers(), q15: budget }, n = Plan.mealCount(a), each = Plan.perMeal(a);
        r.value = budget; r.setAttribute('aria-valuetext', `${budget.toLocaleString('en-IN')} rupees per week${n ? `, about ${each} a meal` : ''}`);
        sl.style.setProperty('--p', (budget - MIN) / (MAX - MIN)); $('.q-amt', body).innerHTML = money(budget);
        by.forEach(b => b.setAttribute('aria-disabled', String(budget === (b.dataset.by < 0 ? MIN : MAX))));
        $('.q-sums', body).hidden = !n; $('.q-n', body).textContent = n; $('.q-nl', body).innerHTML = `${wide('home-cooked ')}meal${n === 1 ? '' : 's'} a week`; $('.q-m', body).innerHTML = money(each);
      };
      const move = v => { budget = Math.min(MAX, Math.max(MIN, v)); api.set(budget); done(); paint(); };
      const done = () => { const a = $('.q-differs', body); if (a) a.remove(); if (!api.edit) chosenFor(); };   /* when editing, only once it is saved */
      r.oninput = () => move(+r.value);
      by.forEach(b => { b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') return; move(budget + b.dataset.by * STEP); say(r.getAttribute('aria-valuetext')); }; });
      if (differs) {
        $('[data-use]', body).onclick = () => { move(suggested()); r.focus({ preventScroll: true }); };
        $('[data-keep]', body).onclick = () => { done(); r.focus({ preventScroll: true }); };
      } else if (saved && was !== cooks()) chosenFor();
      paint();
      /* The suggestion is not an answer yet, but the button is ready: pressing it accepts the amount shown */
      if (!saved) queueMicrotask(() => { const b = $('[data-next]', body.closest('form')); if (b) b.setAttribute('aria-disabled', 'false'); });
    }
  });
}
