/* Groceries: one list, used with one thumb in a busy shop. A ticked row stays where it is for a moment with Undo in it; then
   the ticked rows leave together, and the basket in the header has a little more in it.
   Loop.list() and Loop.list('next') are the truth; this file only draws them. Own items work in every state that shows the list. */
(() => {
  const open = {}; let showOld = false, which = '';       /* which: '' this week, 'next', or null until the screen has chosen */
  /* With an empty list beside it, a wide window shows what is in the bag at once */
  const isOpen = (id, bare) => open[id] ?? false;
  const STAY = 2500, LAST = 900;
  const columns = () => 1;
  const things = n => n + (n === 1 ? ' thing' : ' things');
  const daysOf = i => i.home ? '' : i.days.length > 2 ? i.days.length + ' days' : i.days.join(', ');

  /* The basket fills up as things are ticked, like the thali in the questions. The full drawing's vegetables, taken apart in the
     order they lie on each other, on top of the empty basket. n: how many of the six are in. */
  const PARTS = [[5, 14, 1], [15, 17, 3], [18, 25, 6], [26, 30, 5], [31, 35, 2], [36, 41, 4]];     /* first and last shape, and which one it is to land */
  let filled = null;
  function basket() {
    if (filled === null) {
      const box = document.createElement('div'); box.innerHTML = Art.item('local_market'); const l = [...box.firstElementChild.children];
      filled = l.length !== 42 ? '' : PARTS.map(([a, b, n]) => `<g ${n === 1 ? '' : `class="g-food" `}data-n="${n}">${l.slice(a, b + 1).map(x => x.outerHTML).join('')}</g>`).join('');
    }
    return filled ? Art.emptyBasket().replace('</svg>', filled + '</svg>') : Art.item('local_market');
  }

  /* The same basket for This week: share 0 to 1 of the list that is in */
  window.basketArt = share => { const k = 1 + Math.round(share * 5); return basket().replace(/class="g-food" data-n="(\d)"/g, (x, n) => +n <= k ? x : `class="g-food off" data-n="${n}"`); };

  App.register('groceries', {
    label: 'Groceries', tab: 'groceries',
    render(el, p) {
      let leaving = new Set(), gone = [], wait = 0, layout = null, k0 = columns(), held = false, touching = false, moved = 0;
      el.classList.add('g-screen');
      const next = Loop.nextWeek(), first = Loop.list();
      if (p && p.week === 'next') which = 'next';                                   /* sent here from the saved next week, or a reload */
      if (!next) which = ''; else if (which === null) which = first.left ? '' : 'next';
      if (first.none) return empty(el);
      if (first.over && !showOld && !which) return plan(el);
      const get = () => Loop.list(which);

      el.innerHTML = `<div class="g-slim" inert><b></b><button class="pill" data-copy>${icon('copy', 20)}Copy list</button><i class="g-bar"><i></i></i></div>
        <div class="g"><header class="g-stage">
          <div class="g-words">${next ? `<div class="g-weeks" role="group" aria-label="Which list">${[['', 'This week'], ['next', 'Next week']].map(([k, l]) => `<button data-list="${k}" data-f="list${k}" aria-pressed="${which === k}">${l}</button>`).join('')}</div>` : ''}
            <h1></h1><p class="g-from"></p><div class="g-tally"><div class="g-bar" role="progressbar" aria-label="Got so far" aria-valuemin="0"><i></i></div><p class="g-had"></p><button class="pill" data-copy data-f="copy" aria-label="Copy list">${icon('copy', 20)}<span>Copy list</span></button></div>
            <button class="pill g-back" data-undo="all" data-f="undo" hidden>${icon('undo', 20)}Undo</button></div>
          <div class="g-art"></div></header>
        <div class="g-list"></div>
        <footer class="foot g-foot"><div class="g-go" hidden>${slab('See this week', { small: null, attrs: 'data-week data-f="main"' })}</div>
          <form class="g-add" novalidate><label class="sr" for="g-new">Add an item</label><input id="g-new" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Add an item" data-f="new"><button aria-label="Add">${icon('plus', 24)}<span>Add</span></button></form></footer></div>`;
      const field = $('#g-new', el), list = $('.g-list', el);

      /* ---------- Drawing ---------- */
      const row = (i, where) => `<li class="${i.own ? 'mine' : ''}${leaving.has(i.key) ? ' bye' : ''}" data-row="${esc(i.key)}"><button role="checkbox" class="g-row" aria-checked="${i.on}" data-tick="${esc(i.key)}" data-f="${where}${esc(i.key)}">${tick(false, 20)}<span>${soft(i.item)}</span>${i.qty ? `<b>${esc(i.qty)}</b>` : ''}${daysOf(i) ? `<small>${esc(daysOf(i))}</small>` : ''}</button><button class="g-undo" data-undo="${esc(i.key)}" data-f="u${esc(i.key)}" aria-label="Undo, ${esc(i.item)}">Undo</button>${i.own ? `<button class="g-x" data-remove="${esc(i.key)}" data-f="x${esc(i.key)}" aria-label="Remove ${esc(i.item)}">${icon('close', 22)}</button>` : ''}</li>`;
      const shown = i => !i.on || leaving.has(i.key);
      const blocks = l => [...(l.own.some(shown) ? [{ id: 'own', name: 'Your own items', items: l.own.filter(shown).reverse() }] : []),
        ...l.groups.map(g => ({ id: g.name, name: g.name === 'Already at home' ? 'Run out at home' : g.name, items: g.items.filter(shown) })).filter(g => g.items.length)];
      /* Share the groups over the columns once, keeping their order; ticking never moves a group to another column */
      function columnsFor(b) {
        const k = Math.min(held ? 1 : columns(), b.length || 1), ids = b.map(g => g.id);
        if (layout && layout.k === k && ids.every(x => x in layout.at) && new Set(ids.map(x => layout.at[x])).size === k) return layout;
        const size = b.map(g => 1.4 + g.items.length); let best = null;
        const split = (from, col, cuts) => {
          if (col === k - 1) { const c = [...cuts, b.length], tall = c.map((e, j) => size.slice(j ? c[j - 1] : 0, e).reduce((x, y) => x + y, 0)), worst = Math.max(...tall); if (!best || worst < best.worst) best = { worst, c }; return; }
          for (let e = from + 1; e <= b.length - (k - 1 - col); e++) split(e, col + 1, [...cuts, e]);
        };
        split(0, 0, []); const at = {}; b.forEach((g, i) => { at[g.id] = best.c.findIndex(e => i < e); });
        return layout = { k, at };
      }
      const shelf = (id, name, items, hint, bare) => !items.length ? '' : `<section class="g-shelf"><h2><button data-open="${id}" data-f="open-${id}" aria-expanded="${isOpen(id, bare)}"><i>${icon(id === 'bag' ? 'check' : 'home', 22)}</i><span>${name} (${items.length})</span>${icon('moredown', 28)}</button></h2>
        ${isOpen(id, bare) ? `<p>${hint}</p><ul>${items.map(i => row(i, id)).join('')}</ul>` : ''}</section>`;

      /* The header follows every tap at once: the number, the bar and the basket */
      function tally(l) {
        const n = l.bag.length + l.home.length, all = n + l.left, had = [l.bag.length && l.bag.length + ' in your bag', l.home.length && l.home.length + (l.bag.length ? ' at home' : ' already at home')].filter(Boolean).join(', ');
        const h = $('h1', el), c = $('.g-count', h); if (c && l.left) { countTo(c, l.left); $('span', h).textContent = things(l.left).replace(/^\d+ /, '') + ' to\u00a0get'; }
        $('.g-slim b', el).textContent = `${l.left} to get`; $('.g-had', el).textContent = had || 'Nothing in your bag yet';
        $$('.g-bar>i', el).forEach(x => x.style.scale = (all ? n / all : 0).toFixed(4) + ' 1');
        const bar = $('.g-tally .g-bar', el); bar.setAttribute('aria-valuemax', all); bar.setAttribute('aria-valuenow', n); bar.setAttribute('aria-valuetext', had || 'Nothing yet');
        const k = l.bag.length ? Math.min(5, Math.max(1, Math.floor(l.bag.length / l.total * 6))) : 0;
        $$('.g-food', el).forEach(g => { const on = +g.dataset.n <= (l.left ? k : 6), was = !g.classList.contains('off'); g.classList.toggle('off', !on);
          if (on && !was && el.ready) move(g, [{ transform: 'translate(24px,-28px) rotate(-24deg) scale(1.12)', opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'none', opacity: 1 }], 360); });
      }
      function paint() {
        const l = get(), all = !l.left && l.bag.length > 0, none = !l.left && !l.bag.length, a = document.activeElement, focus = el.contains(a) && a.dataset.f, y = el.scrollTop; held = l.held;
        const meals = l.held ? 0 : (which ? next : Loop.load()).left.filter(m => !m.made).length, bought = l.bag.some(i => !i.own);
        const h = $('h1', el), t = l.left ? `<b class="g-count${l.left > 99 ? ' wide' : ''}">${l.left}</b> <span></span>` : `<span class="t-poster">${all ? 'All in your bag' : l.held ? 'Your own list' : 'Nothing to buy'}</span>`;
        if (!!$('.g-count', h) !== !!l.left || !l.left || !h.firstChild || h.dataset.w !== which) { h.innerHTML = t; h.dataset.w = which; }
        $('.g-from', el).textContent = all ? `${things(l.bag.length)}${bought && meals ? ` for ${Loop.count(meals, 'meal')}` : ''}.` : l.held ? "We can't suggest dishes for allergies yet, so we can't write this list. Add what you need."
          : none ? l.home.length ? `You have everything for ${which ? 'next' : 'this'} week at home.` : 'Your list fills up when there are meals to cook.' : which ? 'For the week from ' + Loop.dateText(next.from) : Loop.storeText() ? 'From ' + Loop.storeText() : 'Tick things off as you go.';
        const g0 = $('.g', el); g0.classList.toggle('done', all); g0.classList.toggle('big', !l.left); g0.classList.toggle('held', l.held);
        $('.g-tally', el).hidden = !l.left; $('.g-slim', el).hidden = !l.left; $('.g-go', el).hidden = !!l.left || !!l.held; el.classList.toggle('g-ownlist', !!l.held && !l.left); $('.g-back', el).hidden = !(all && gone.length);
        const art = $('.g-art', el), kind = l.held ? 'held' : none ? 'none' : 'fill'; if (art.dataset.k !== kind) { art.dataset.k = kind; art.innerHTML = kind === 'fill' ? '<img src="img/groceries-bag.webp" width="1200" height="896" alt="">' : plate(Art.emptyBasket()); el.ready = false; }
        tally(l); el.ready = true;
        /* The list */
        const b = blocks(l), g = columnsFor(b), cols = Array.from({ length: b.length ? g.k : 0 }, (_, c) => b.filter(x => g.at[x.id] === c)), note = navigator.onLine === false ? "You're offline. Your list works while this page stays open." : Store.blocked ? "This browser won't keep your list after you close it." : '';
        list.innerHTML = (note ? `<p class="g-note">${icon('info', 24)}<span>${note}</span></p>` : '') + (cols.length ? `<div class="g-cols" style="--k:${cols.length}">${cols.map(c => `<div class="g-col">${c.map(x => `<section><h2>${esc(x.name)}</h2><ul>${x.items.map(i => row(i, 'l')).join('')}</ul></section>`).join('')}</div>`).join('')}</div>` : '')
          + shelf('bag', 'In your bag', l.bag.filter(i => !leaving.has(i.key)), 'Tap one to put it back on the list.', !cols.length) + shelf('home', 'Already at home', l.home.filter(i => !leaving.has(i.key)), 'Run out of something? Untick it.') + (none && l.held ? '<p class="g-none">Nothing on it yet. Add the first thing above.</p>' : '');
        el.scrollTop = y; roll(); dock();
        if (focus && document.activeElement === document.body) { const x = $$('[data-f]', el).find(x => x.dataset.f === focus); x && x.offsetParent && x.focus({ preventScroll: true }); }
        return all;
      }
      el.repaint = () => { const l = Loop.list(); if (l.none || !Loop.nextWeek() !== !next || (l.over && !showOld && !which)) return App.redraw(); leaving.clear(); clearTimeout(wait); paint(); };

      /* ---------- Ticking: the row changes in place, nothing moves under the thumb ---------- */
      const find = key => { const l = get(); return [...l.groups.flatMap(g => g.items), ...l.own].find(i => i.key === key); };
      const focusOn = f => { const x = f && $$('[data-f]', el).find(x => x.dataset.f === f); x ? x.focus({ preventScroll: true }) : focusTop(el); };
      const nextRow = b => { const l = $$('.g-list [data-tick]', el).filter(x => x.offsetParent), i = l.indexOf(b), ok = x => !leaving.has(x.dataset.tick); return l.slice(i + 1).find(ok) || l.slice(0, i).reverse().find(ok); };
      /* Rows leave together once the thumb has rested. The first row in sight that stays keeps its place on the screen. */
      function leave() {
        if (!el.isConnected || el.inert || !leaving.size) return;
        if (touching || performance.now() - moved < 400) return rest(400);
        const rows = $$('.g-cols .bye', el), a = document.activeElement, on = rows.some(r => r.contains(a)), to = on && nextRow($('[data-tick]', a.closest('li'))), f = to && to.dataset.f;
        const top = el.getBoundingClientRect().top + ($('.g', el).offsetHeight ? 56 : 0), stay = $$('.g-cols li:not(.bye)', el).find(x => x.getBoundingClientRect().top >= top), key = stay && stay.dataset.row, was = stay && stay.getBoundingClientRect().top;
        gone = [...leaving]; const last = !get().left;
        const fade = rows.map(r => move(r, [{ opacity: 1 }, { opacity: 0 }], 120, 'leave')); rows.forEach(r => r.classList.add('out'));
        after(fade[0], () => {
          if (!el.isConnected) return; gone.forEach(k => leaving.delete(k)); settle(last ? 700 : 320);
          if (last) { paint(); el.scrollTop = 0; roll(); move($('.g-art .plate', el), [{ transform: 'translateX(40%) rotate(60deg)' }, { transform: 'none' }], 400); buzz(12); say(`${$('h1', el).textContent}. ${$('.g-from', el).textContent}`); if (on || a === document.body) focusTop(el); return; }
          settleRows(list, () => { paint(); const x = key && $(`.g-cols [data-row="${CSS.escape(key)}"]`, el); if (x && was < innerHeight && el.scrollTop > 0) el.scrollTop += x.getBoundingClientRect().top - was; });
          if (on) focusOn(f);
        });
      }
      const rest = (ms = get().left ? STAY : LAST) => { clearTimeout(wait); wait = setTimeout(leave, ms); };
      function mark(key, v) {
        const i = find(key); if (!i) return; Loop.tickItem(i, v); const li = $(`.g-cols [data-row="${CSS.escape(key)}"]`, el), l = get();
        v ? leaving.add(key) : leaving.delete(key); buzz(6);
        if (li) { li.classList.toggle('bye', v); $('.g-row', li).setAttribute('aria-checked', String(v)); if (v) popTick($('.g-row', li)); }
        if (!li || (!v && !l.left)) paint(); else if (l.left) tally(l); else { $('.g-slim b', el).textContent = 'All in your bag'; $$('.g-bar>i', el).forEach(x => x.style.scale = '1 1'); }
        if (leaving.size) rest(); else clearTimeout(wait);
        say(v ? `Got ${i.item}. ${l.left ? l.left + ' to get.' : "That's all."}` : `${i.item} is back on the list. ${l.left} to get.`);
      }
      el.addEventListener('pointerdown', () => { touching = true; }, { passive: true });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, () => { touching = false; }, { passive: true }));

      el.addEventListener('click', async e => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
        if ('undo' in d) {
          if (d.undo !== 'all') { mark(d.undo, false); return focusOn('l' + d.undo); }
          gone.forEach(k => { const i = find(k); i && Loop.tickItem(i, false); }); gone = []; settle(); paint(); focusTop(el); say(`Back on the list. ${get().left} to get.`);
        } else if (d.tick) {
          const inShelf = b.closest('.g-shelf'); if (!inShelf) return mark(d.tick, b.getAttribute('aria-checked') !== 'true');
          const to = nextRow(b), f = to && to.closest('.g-shelf') === inShelf ? to.dataset.f : '', i = find(d.tick); if (!i) return;
          Loop.tickItem(i, false); gone = []; settle(); paint(); toast(`${i.item} is back on your list.`, null, 2500); const x = f && $$('[data-f]', el).find(x => x.dataset.f === f) || $('.g-shelf button', el) || $('h1', el); x.focus({ preventScroll: true });
        } else if (d.remove) { const i = find(d.remove), to = nextRow($('[data-tick]', b.closest('li'))), f = to && to.dataset.f; if (!i) return; Loop.removeItem(i); focusOn(f); }
        else if (d.open) { open[d.open] = b.getAttribute('aria-expanded') !== 'true'; paint(); const x = $(`[data-open="${d.open}"]`, el); x.focus({ preventScroll: true }); if (open[d.open]) { const s = x.closest('section').getBoundingClientRect(), v = $('.g-foot', el).getBoundingClientRect(), low = innerWidth < 1024 ? v.top : el.getBoundingClientRect().bottom; if (s.bottom > low) el.scrollBy({ top: Math.min(s.bottom - low, s.top - el.getBoundingClientRect().top - 60), behavior: calm() ? 'auto' : 'smooth' }); } }
        else if ('list' in d) { if (d.list === which) return; which = App.params.week = d.list; App.mark(); leaving.clear(); gone = []; clearTimeout(wait); layout = null; el.ready = false; $$('.g-weeks button', el).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.list === which))); settle(); paint(); el.scrollTop = 0; say(`${b.textContent}: ${things(get().left)} to get.`); }
        else if ('week' in d) App.go('week', {}, { how: 'back' });
        else if ('copy' in d) {
          const text = Loop.listText(which), n = get().left;
          if (!allowed('clipboard-write')) return byHand(text);
          try { await navigator.clipboard.writeText(text); toast(`Copied. ${things(n)} to get.`, null, 3500); } catch { byHand(text); }
        }
      });
      /* Add several in a row: the field keeps the focus and the keyboard stays up. The field itself says what was added. */
      let told = 0;
      $('.g-add', el).onsubmit = e => {
        e.preventDefault(); const text = field.value.trim().replace(/\s+/g, ' '); field.focus({ preventScroll: true }); field.value = '';
        if (!Loop.addItem(text)) return;
        gone = []; paint(); if (leaving.size) rest(); buzz(6); say(`${text} added. ${get().left} to get.`);
        field.placeholder = `${text.length > 18 ? text.slice(0, 17).trim() + '…' : text} added`; clearTimeout(told); told = setTimeout(() => { field.placeholder = 'Add an item'; }, 2000);
        const li = $('.g-cols .mine', el); li && move(li, [{ transform: 'translateX(-24px)' }, { transform: 'none' }], 200, 'slide');
      };
      const byHand = text => openSheet({ title: 'Your list', html: `<p class="g-hint">Your browser won't let us copy. ${matchMedia('(pointer:coarse)').matches ? 'Press and hold the list, then copy it.' : 'The list is selected, so press Ctrl C or Cmd C.'}</p><textarea class="field g-text" readonly aria-label="Grocery list">${esc(text)}</textarea>`,
        wire(sh) { const t = $('textarea', sh), all = () => { t.focus({ preventScroll: true }); t.select(); }; t.onfocus = () => t.select(); setTimeout(all, 50); } });

      /* The big count rolls up into a slim bar */
      const slim = $('.g-slim', el), stage = $('.g-stage', el);
      function roll() { const up = el.scrollTop > stage.offsetHeight - 64 && !slim.hidden; if (up === el.classList.contains('g-up')) return; el.classList.toggle('g-up', up); slim.inert = !up; }
      el.addEventListener('scroll', () => { moved = performance.now(); roll(); }, { passive: true });
      el.resized = () => { if (k0 !== columns()) { k0 = columns(); layout = null; paint(); } };
      el.online = () => paint();
      paint();
    }
  });

  /* No answers yet. The person's own picture of a shop, and only here. */
  function empty(el) {
    el.innerHTML = `<div class="fill g-empty"><div class="g-words"><h1 class="t-poster">Nothing to buy yet</h1><p>${Store.any() ? 'Finish your questions' : 'Answer 15 short questions'} and we'll write the list.</p></div>
      ${Store.any() ? `<div class="g-hole">${plate(Art.emptyBasket())}</div>` : '<figure class="g-photo"><img src="img/groceries-bag.webp" width="1200" height="896" alt="A paper bag of vegetables beside two bowls of food" decoding="async"><figcaption>Example shop, not your list.</figcaption></figure>'}
      <div class="foot">${slab(Store.any() ? 'Carry on' : 'Get started', { small: null, attrs: 'data-main' })}</div></div>`;
    el.repaint = () => { if (!Loop.list().none) App.redraw(); }; $('[data-main]', el).onclick = () => App.resume();
  }
  /* The week is over: a new plan comes first, last week's list is one tap away */
  function plan(el) {
    el.innerHTML = `<div class="fill g-empty"><div class="g-words"><h1 class="t-poster">No list yet</h1><p>Last week is over. Plan the next one and we'll write a new list.</p><button class="act" data-old>${icon('list', 24)}See last week's list</button></div><div class="g-hole">${plate(Art.emptyBasket())}</div>
      <div class="foot">${slab('Plan next week', { small: null, attrs: 'data-main' })}</div></div>`;
    el.repaint = () => { if (!Loop.list().over) App.redraw(); };
    $('[data-main]', el).onclick = () => App.go('next'); $('[data-old]', el).onclick = () => { showOld = true; App.redraw(); };
  }
  App.onShow(n => { if (n !== 'groceries') { showOld = false; which = null; } });
  which = null;
  const here = () => App.current === 'groceries' && App.live();
  addEventListener('resize', () => { const el = here(); el && el.resized && el.resized(); });
  ['online', 'offline'].forEach(t => addEventListener(t, () => { const el = here(); el && el.online && el.online(); }));
})();
