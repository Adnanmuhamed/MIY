/* Cook: "Get these out", then one step at a time. Used with wet hands from a metre away, so everything is very large.
   Steps, ticks and timers live in Loop's sessions; several dishes can be on at once. Session extras used here:
   begun (past the first page), got { name: true } (what is already out), seen (which dish was open last), fresh (a second
   serving that is cooked again after all). */
(() => {
  /* phone, short (a small phone), tab: one column. side: a phone on its side. desk: panes. */
  const mode = () => $('#phone').offsetHeight < 700 ? 'short' : 'phone';
  const DOTS = '<svg class="ic" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>';

  /* Keep the screen on while cooking, where the browser allows it */
  let lock = null;
  const rest = () => { try { lock && lock.release(); } catch {} lock = null; };
  const awake = async () => { try { if (!lock && navigator.wakeLock && allowed('screen-wake-lock') && !document.hidden && App.current === 'cook') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); if (App.current !== 'cook') rest(); } } catch {} };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && App.current === 'cook') awake(); });
  App.onShow(n => { if (n !== 'cook') rest(); });

  /* What to have on the counter besides food, read from the recipe itself */
  const tools = d => { const t = d.steps.map(s => s.t).join(' '), has = r => r.test(t), l = [];
    if (d.equip.includes('cooker')) l.push('Pressure cooker'); if (d.equip.includes('mixer')) l.push('Mixer');
    if (has(/heavy pot/)) l.push('Heavy pot with a lid'); else if (has(/deep pot/)) l.push('Deep pot'); else if (has(/\b([Hh]eat|[Ff]ry|hot) .*(oil|butter)|\bpan\b/)) l.push('Kadai or pan');
    if (has(/\btawa\b/)) l.push('Tawa'); if (has(/Roll the dough/)) l.push('Rolling pin'); if (has(/sieve/)) l.push('Sieve'); if (has(/idli moulds/)) l.push('Idli moulds');
    return l; };

  /* Everything else that is on: other dishes, and timers on other steps of this one. Finished ones first. */
  const others = (slot, at) => Loop.live().flatMap(s => {
    const ts = Object.entries(s.timers).filter(([i]) => !(s.slot === slot && +i === at)).map(([i, t]) => ({ s, i: +i, t }));
    return ts.length ? ts : s.slot === slot ? [] : [{ s, i: null }];
  }).sort((a, b) => rank(a) - rank(b));
  const rank = x => !x.t ? 9e15 : x.t.over ? 0 : x.t.end || 8e15;
  const place = s => s.begun || s.step ? 'Step ' + (s.step + 1) : 'Getting things out';
  function otherRow({ s, i, t }, here) {
    const d = DISHES[s.dish], mine = s.slot === here, id = s.slot + '|' + i, up = t && t.over;
    const big = up ? "Time's up" : mine ? 'Step ' + (i + 1) : esc(d.name), small = up ? (mine ? '' : esc(d.name) + ', ') + 'step ' + (i + 1) : mine ? innerWidth < 360 ? '' : esc(brief(d.steps[i].t, innerWidth < 600 ? 22 : 40)) : t ? 'Step ' + (i + 1) : place(s);
    return `<li class="${up ? 'up' : t ? 'run' : 'wait'}"><button data-f="o${id}" data-dish="${s.slot}" ${t ? `data-step="${i}"` : ''}><i>${icon(t ? 'timer' : 'pot', 24)}</i><span><b>${big}</b><small>${small}</small></span>${t && !up ? `<time ${t.end ? `data-clock="${id}"` : ''}>${Loop.clock(Loop.secsLeft(t))}</time>` : ''}${up ? '' : icon('chevron', 24)}</button>${up ? `<button class="c-off" data-f="q${id}" data-quiet="${id}" aria-label="Stop the timer for step ${i + 1}">Stop</button>` : ''}</li>`;
  }
  /* The start of a step, short enough for two lines and never cut in the middle of a phrase */
  const brief = (t, max = 58) => {
    const one = t.split(/(?<=\.)\s/)[0].replace(/\.$/, ''); if (one.length <= max) return one;
    const cut = one.slice(0, max), at = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf(' and '), cut.lastIndexOf(' then ')); return (at > max * .4 ? cut.slice(0, at) : cut.replace(/\s+\S*$/, '')).replace(/(?:[\s,]+(?:of|in|on|to|for|with|and|or|the|a|an|its|then|until|just))*[\s,]*$/, '') + '…';
  };
  const rings = t => new Date(t.end).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
  /* What to get out, in the order of a kitchen: food first, then the masala dabba and the oil, then the pans */
  const MAIN = ['Coconut milk', 'Peanuts', 'Cashews', 'Tamarind'];
  function groupsOf(d, amount) {
    const dry = i => i.group === 'Masala and basics' && !MAIN.includes(i.item), l = d.ingredients.map(i => ({ name: i.item, amt: amount(i), dry: dry(i) })), masala = l.filter(x => x.dry);
    return [['Main things', l.filter(x => !x.dry)], [masala.some(x => x.name === 'Oil') ? 'Masalas and oil' : 'Masalas', masala], ['Tools', tools(d).map(name => ({ name, amt: '' }))]].filter(([, x]) => x.length);
  }

  /* Draw a part again without losing the keyboard's place */
  function keep(box, draw) {
    const a = document.activeElement, was = box.contains(a) && a !== box ? a.dataset.f || '-' : ''; draw();
    if (was) { const b = $$('[data-f]', box).find(x => x.dataset.f === was) || $('[data-f=main]', box) || $('[data-t]', box) || $('button', box) || $('.c h1'); b && b.focus({ preventScroll: true }); }
  }

  App.register('cook', {
    label: 'Cooking',
    render(el, p) {
      const w0 = Loop.load(), last = Loop.live().sort((a, b) => (b.seen || 0) - (a.seen || 0))[0];
      const m = !w0.held && !w0.none && (w0.meals.find(x => x.slot === p.slot && !x.done) || last && last.m || !p.slot && w0.next), d = m && DISHES[m.dish];
      if (!d) return App.go('week', {}, { replace: true, how: 'none' });
      const slot = p.slot = m.slot, n = d.steps.length; el.dataset.meal = m.meal;
      Loop.startSession(slot); Loop.setSession(slot, { seen: Date.now() });
      const S = () => Loop.session(slot) || { step: 0, timers: {} };
      const second = Loop.doubleFor(m), first = m.made && w0.meals.find(x => x.slot === m.again);
      const amount = i => Plan.amount(i, Loop.people() * (second ? 2 : 1));
      const split = d.steps.flatMap(s => s.uses || []).filter((x, i, l) => l.indexOf(x) !== i);
      /* Something used in two steps goes in as a half and then the rest, as the steps say, so the whole amount is never read twice */
      const share = i => !split.includes(i.item) ? amount(i) : d.steps.findIndex(s => (s.uses || []).includes(i.item)) === at ? 'half of ' + amount(i) : 'the rest';
      const s0 = S(); let shown = null, at = !s0.begun && !s0.step && !(s0.timers[0] && s0.timers[0].over) ? -1 : Math.min(s0.step, n - 1), kind = '';
      const forWhom = 'for\u00a0' + Loop.people() + (second ? ', and again ' + (second.away === m.away + 1 && m.away === 0 ? 'tomorrow' : 'on ' + DAYNAME[second.day]) : '');
      const groups = groupsOf(d, amount);

      const bar = name => `<div class="c-bar"><button class="round" data-back data-f="leave" aria-label="Leave cooking. Your place is kept.">${icon('close')}</button><p class="c-title">${name}</p><button class="round" data-f="menu" data-menu aria-label="Cooking options">${DOTS}</button></div>`;
      const ingList = () => `<ul>${d.ingredients.map(i => `<li data-item="${esc(i.item)}"><span>${esc(i.item)}</span><b>${esc(amount(i))}</b></li>`).join('')}</ul>`;
      const picture = () => food(m.dish, { size: 'L' });

      /* ---------- The first page ---------- */
      const top = (h, line) => `<header class="c-top" data-stage><div class="c-art" data-land>${picture()}</div><div class="c-words"><h1>${h}</h1><p>${line}</p></div></header>`;
      function drawGet() {
        const prep = Loop.prepText(d, m);
        el.innerHTML = `<div class="c c-first" data-mode="${mode()}">${bar('Get these out')}${top('Get<br>these out', `${esc(d.name)}, ${forWhom}`)}
          <div class="c-page">${prep ? `<p class="c-note">${icon('clock', 24)}<span>${esc(prep)}</span></p>` : ''}
          <div class="c-groups">${groups.map(([name, l], g) => `<section><div class="c-gh"><h2>${name}</h2><button class="pill" data-every="${g}" data-f="every${g}"></button></div>
            <ul>${l.map(x => `<li><button role="checkbox" class="c-get" data-get="${esc(x.name)}" data-f="g${esc(x.name)}">${tick(false, 22)}<span>${esc(x.name)}</span><b>${esc(x.amt)}</b></button></li>`).join('')}</ul></section>`).join('')}</div></div>
          <div class="c-dock" data-dock><ul class="c-others" aria-label="Also on"></ul><div class="c-foot">${slab('Start step\u00a01', { attrs: 'data-next data-f="next"' })}</div></div></div>`;
        paintGot();
      }
      function paintGot() {
        const got = S().got || {}, all = groups.flatMap(g => g[1]), k = all.filter(x => got[x.name]).length;
        $$('[data-get]', el).forEach(b => b.setAttribute('aria-checked', String(!!got[b.dataset.get])));
        $$('[data-every]', el).forEach(b => { const [name, l] = groups[b.dataset.every], on = l.every(x => got[x.name]); b.textContent = on ? 'Untick all' : 'Tick all'; b.setAttribute('aria-label', b.textContent + ': ' + name); });
        $('.c-foot small', el).textContent = !k ? 'Tick things as you find them' : k === all.length ? 'Everything is out' : `${k} of ${all.length} out`;
      }
      /* The second serving of something already cooked: warm it up, that's all */
      function drawMade() {
        el.innerHTML = `<div class="c c-first c-made" data-mode="${mode()}">${bar('Warm it up')}${top('Warm it up', `${esc(d.name)}, for\u00a0${Loop.people()}`)}
          <div class="c-page"><p class="c-say">You made double on ${DAYNAME[first.day]}. Heat it until it's steaming hot all the way through.</p><button class="act" data-fresh data-f="fresh">${icon('list', 24)}None left? Cook it fresh</button></div>
          <div class="c-dock" data-dock><ul class="c-others" aria-label="Also on"></ul><div class="c-foot">${slab("It's ready", { cls: 'end', small: null, attrs: 'data-ready data-f="next"', ic: 'check' })}</div></div></div>`;
      }

      /* ---------- A step ---------- */
      function drawFrame() {
        const md = mode(), also = '<ul class="c-others" aria-label="Also on"></ul>';
        el.innerHTML = `<div class="c c-step" data-mode="${md}">${bar(esc(d.name))}
          ${md === 'desk' ? `<header class="c-top" data-stage><div class="c-words"><p>${Loop.when(m, w0.many)}</p><p class="c-dish">${esc(d.name)}</p></div><div class="c-art" data-land>${picture()}</div></header>` : ''}
          ${md === 'short' ? also : ''}<div class="c-main"><nav class="c-dots" aria-label="Steps">${d.steps.map((s, i) => `<button data-go="${i}" data-f="d${i}"><i></i></button>`).join('')}</nav>
            <h1></h1><div class="c-uses"></div></div>
          ${md === 'desk' || md === 'side' ? '' : `<div class="rising" data-stage><div data-land>${picture()}</div></div>`}
          <div class="c-dock" data-dock>${md === 'short' ? '' : also}<section class="c-timer" aria-label="Timer"></section><p class="c-then"></p>
            <div class="c-foot" data-dock><button class="c-prev" data-prev data-f="prev" aria-label="Back">${icon('back', 32)}</button>${slab('Next', { small: null, attrs: 'data-next data-f="next"' })}</div></div>
          ${md === 'desk' ? `<aside class="c-ing" tabindex="0" aria-label="Ingredients"><h2>Ingredients</h2><p>${cap(forWhom)}</p>${ingList()}</aside>` : ''}</div>`;
      }
      function paintDots() {
        const t = S().timers;
        $$('.c-dots button', el).forEach((b, i) => {
          const x = t[i], on = x ? x.over ? 'up' : 'run' : '';
          b.className = [i === at ? 'now' : i < at ? 'past' : '', on].join(' ').trim(); i === at ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current');
          b.setAttribute('aria-label', `Step ${i + 1}${on === 'up' ? ", time's up" : on ? ', timer on' : ''}`); $('i', b).innerHTML = b.className === 'past' ? icon('check', 20) : i + 1;
        });
      }
      function paintStep() {
        const s = d.steps[at], uses = (s.uses || []).map(x => d.ingredients.find(i => i.item === x)).filter(Boolean), k = s.t.length;
        $('h1', el).className = k <= 70 ? 'brief' : k > 100 ? 'more' : ''; $('h1', el).innerHTML = `<span class="sr">Step ${at + 1} of ${n}. </span>${esc(s.t)}`;
        $('.c-uses', el).innerHTML = (uses.length ? `<h2 class="sr">For this step</h2><ul>${uses.map(i => `<li><span>${esc(i.item)}</span><b>${esc(share(i))}</b></li>`).join('')}</ul>` : '')
          + ($('.c-ing', el) ? '' : `<button class="act" data-all data-f="all">${icon('list', 24)}All ingredients</button>`);
        $$('.c-ing li', el).forEach(li => li.classList.toggle('in', uses.some(i => i.item === li.dataset.item)));
        const pic = $('.plate>*', el); if (pic) pic.style.rotate = at * -14 + 'deg';
        $('.c-step', el).classList.toggle('timed', !!s.min);
        const end = at === n - 1, nx = $('[data-next]', el), then = $('.c-then', el); $('b', nx).textContent = end ? "It's ready" : 'Next'; nx.classList.toggle('end', end);
        then.hidden = end; then.innerHTML = end ? '' : `<span><b>Then:</b> ${esc(Loop.lowerFirst(brief(d.steps[at + 1].t)).replace(/^meanwhile,? /, ''))}</span>`;
        nx.lastElementChild.outerHTML = icon(end ? 'check' : 'next', 32); $('[data-prev]', el).setAttribute('aria-label', at ? 'Back to step ' + at : 'Back to Get these out');
      }
      /* The timer's keys sit in one row that never moves: 2 more minutes at the left, and at the right Pause, Carry on or Stop */
      function paintTimer() {
        const box = $('.c-timer', el); if (!box) return;
        const s = d.steps[at], t = S().timers[at], muted = Loop.sound.muted, was = box.classList.contains('up');
        box.className = 'c-timer' + (t ? t.over ? ' up' : ' run' : ''); box.hidden = !s.min && !t; $('.c-step', el).classList.toggle('on', !!t);
        if (box.hidden) { box.innerHTML = ''; return; }
        if (!t) { box.innerHTML = `<button class="c-start" data-t="start" data-f="start"><i>${icon('timer', 28, true)}</i><span>Start ${s.min} min timer</span></button>`; return; }
        const c = Loop.clock(Loop.secsLeft(t)), key = (k, l, more = '') => `<button data-t="${k}" data-f="main" ${more}>${l}</button>`, tip = Store.state().timerTip === slot + '|' + at;
        box.innerHTML = `<div class="c-band">${t.over ? `<p class="c-up">Time's up</p>`
          : `<div class="c-run"><time class="c-time${c.length > 4 ? ' long' : ''}" role="timer" ${t.end ? `data-clock="${slot}|${at}"` : ''}>${c}</time><button class="c-stop" data-t="stop" data-f="stop" aria-label="Stop timer">Stop</button></div>
            ${muted ? `<button class="c-mute" data-sound data-f="sound">Sound is off. <u>Turn on</u></button>` : `<p>${!t.end ? 'Paused' : tip ? 'Keep this open to hear it' : 'Rings at ' + rings(t)}</p>`}<i class="c-left"></i>`}</div>
          <div class="c-keys"><button data-t="add" data-f="add" aria-label="Add 2 minutes">+2 min</button>${t.over ? key('stop', 'Stop', 'class="c-end"') : t.end ? key('pause', 'Pause') : key('resume', 'Carry on')}</div>`;
        drain(); if (t.over && !was) move($('.c-up', box), [{ transform: 'translateY(100%)' }, { transform: 'none' }], 240);
      }
      /* The ring round the time empties, once a second */
      const drain = () => { const x = $('.c-left', el), t = at > -1 && S().timers[at]; if (x && t && t.total) x.parentNode.style.setProperty('--left', Math.min(1, Loop.secsLeft(t) / t.total).toFixed(4)); };
      const beat = setInterval(() => el.isConnected ? drain() : clearInterval(beat), 1000);
      function paintOthers() { const l = others(slot, at), k = mode() === 'tab' && l.length === 2 ? 2 : 1, box = $('.c-others', el); box.hidden = !l.length; $('.c', el).classList.toggle('also', !!l.length); box.innerHTML = l.slice(0, k).map(x => otherRow(x, slot)).join('') + (l.length > k ? `<li class="wait more"><button data-menu data-f="more"><span><b>${l.length - k} more on</b></span>${icon('chevron', 24)}</button></li>` : ''); }
      /* Very large text: the timer scrolls with the page, and only the last row stays at the bottom */
      const fit = () => { const c = $('.c', el), k = $('.c-dock', el); c.classList.remove('loose'); c.classList.toggle('loose', k.offsetHeight > el.clientHeight * .62 && !/desk|side/.test(c.dataset.mode)); };
      const paintLive = () => { keep($('.c-others', el), paintOthers); if (at > -1) { paintDots(); keep($('.c-timer', el), paintTimer); } fit(); dock(); };

      const paint = () => {
        const k = (at > -1 ? 'step' : first && !S().fresh ? 'made' : 'get') + ' ' + mode();
        if (k !== kind) { const y = el.scrollTop, a = document.activeElement, f = kind && el.contains(a) && a.dataset.f; at > -1 ? drawFrame() : k.startsWith('made') ? drawMade() : drawGet(); kind = k; shown = null; el.scrollTop = y; const b = f && $$('[data-f]', el).find(x => x.dataset.f === f); b && b.focus({ preventScroll: true }); }
        if (at > -1 && shown !== kind + at) { shown = kind + at; paintStep(); }
        paintLive(); past();
      };
      /* Once the first page's header has scrolled away, the bar takes its colour and its name */
      const past = () => { const t = $('.c-top', el), c = $('.c-first', el); c && c.classList.toggle('past', el.scrollTop > t.offsetHeight - 72); };
      el.addEventListener('scroll', past, { passive: true });
      el.repaint = paint; el.kindNow = () => kind.split(' ')[1]; el.fit = fit;
      const go = i => {
        const from = at, box = (from < 0) !== (i < 0) && boxOf($('[data-land] .plate', el)), old = $('.plate>*', el), turn = old && old.style.rotate;
        at = Math.max(-1, Math.min(n - 1, i)); Loop.setSession(slot, { step: Math.max(0, at), begun: at > -1 });
        settle(at === n - 1 && from < at ? 700 : 320);                                   /* "It's ready" stands where Next was: a tap too many must not finish the dish */
        paint(); el.scrollTop = 0; $$('.c-main,.c-page', el).forEach(x => x.scrollTop = 0);
        if (box) landPlate(box, el);
        else if (from !== at) { const x = at > from ? 24 : -24, now = $('.plate>*', el); $$('.c-main h1,.c-uses', el).forEach(y => move(y, [{ transform: `translateX(${x}px)` }, { transform: 'none' }], 200, 'slide')); if (now && turn) move(now, [{ rotate: turn }, { rotate: now.style.rotate }], 400); }
        focusTop(el);
      };
      const ready = () => { const plate = $('[data-land] .plate', el); Loop.markCooked(slot); buzz(12); App.go('done', { slot, fresh: true }, { replace: true, plate }); };
      /* Going on after "Time's up" also stops the ringing */
      const next = () => { const t = S().timers[at]; if (t && t.over) Loop.timer.clear(slot, at); at < n - 1 ? go(at + 1) : ready(); };
      const open = (to, i) => {
        if (to === slot) return go(i);
        Loop.setSession(to, { seen: Date.now(), ...(i === undefined ? {} : { step: i, begun: true }) }); App.go('cook', { slot: to }, { replace: true, how: 'none' });
      };
      const setTimer = t => Loop.setSession(slot, { timers: { ...S().timers, [at]: t } });
      const timerDo = k => {
        const t = S().timers[at], min = d.steps[at].min, step = at; let undo = null;
        if (k === 'start') { if (!Store.state().timerTip) Store.patch({ timerTip: slot + '|' + at }); Loop.timer.start(slot, at, min); say(`${Loop.count(min, 'minute')} timer started.`); }
        else if (!t) return;
        else if (k === 'pause') { Loop.timer.pause(slot, at); say('Paused.'); }
        else if (k === 'resume') { Loop.timer.resume(slot, at); say('Timer on again.'); }
        else if (k === 'stop') { const left = Loop.secsLeft(t); Loop.timer.clear(slot, at); if (Store.state().timerTip === slot + '|' + at) Store.patch({ timerTip: 'seen' });
          if (t.over || left < 1) say('Timer stopped.'); else undo = () => { if (!Loop.session(slot)) return; Loop.setSession(slot, { timers: { ...S().timers, [step]: { total: t.total, left } } }); if (t.end) Loop.timer.resume(slot, step); el.isConnected && paintLive(); say('Timer on again.'); }; }
        else if (t.over) { Loop.timer.start(slot, at, 2); say('2 more minutes.'); }
        else { setTimer({ ...t, total: t.total + 120, ...(t.end ? { end: t.end + 120000 } : { left: t.left + 120 }) }); say('2 minutes added.'); }
        settle(); paintLive(); buzz(6);
        if (undo) toast('Timer stopped.', { label: 'Undo', run: undo }); else $$('.toast').forEach(x => /^Timer stopped/.test(x.textContent) && x.remove());
      };
      const sound = v => { Loop.sound.muted = !v; if (v) Loop.sound.unlock(); paintLive(); };

      /* Options: other dishes that are on, the timer sound, and stopping */
      const menu = () => {
        const l = others(slot, at);
        openSheet({ title: 'Cooking options', html: `${l.length ? `<h3 class="c-h3">Also on</h3><ul class="c-others edge">${l.map(x => otherRow(x, slot)).join('')}</ul>` : ''}
          <button role="switch" class="switch" data-sound aria-checked="${!Loop.sound.muted}"><span>Timer sound</span><i></i></button>
          <p class="c-hint">You can leave any time. Your step and timers are kept.</p>
          <button class="act c-quit" data-quit>${icon('close', 24)}Stop cooking this</button>`,
          wire(sh) { sh.onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset;
            if ('sound' in k) { sound(Loop.sound.muted); b.setAttribute('aria-checked', String(!Loop.sound.muted)); }
            else if ('quit' in k) quit(); else if (k.dish) { closeSheet(true); open(k.dish, k.step && +k.step); } else if (k.quiet) { hush(k.quiet); closeSheet(); } }; } });
      };
      const quit = () => {
        const was = Store.all(); closeSheet(true); Loop.endSession(slot); App.back('week');
        Loop.offerUndo(`Stopped cooking ${d.name}.`, was, { then: () => App.go('cook', { slot }) });
      };
      const hush = id => { const [s, i] = id.split('|'); Loop.timer.clear(s, i); say('Timer stopped.'); settle(); paintLive(); };
      const allSheet = () => openSheet({ title: 'Ingredients', html: `<p class="c-hint">${esc(d.name)}, ${forWhom}</p><div class="c-list">${ingList()}</div>` });

      paint(); awake(); if (at === n - 1) settle(700);
      el.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || !el.contains(b)) return; const k = b.dataset;
        if ('back' in k) App.back('week');
        else if ('menu' in k) menu();
        else if ('all' in k) allSheet();
        else if ('next' in k) next();
        else if ('prev' in k) go(at - 1);
        else if ('ready' in k) ready();
        else if ('fresh' in k) { Loop.setSession(slot, { fresh: true }); settle(); paint(); el.scrollTop = 0; focusTop(el); }
        else if ('sound' in k) sound(Loop.sound.muted);
        else if (k.go) go(+k.go);
        else if (k.t) timerDo(k.t);
        else if (k.quiet) hush(k.quiet);
        else if (k.dish) open(k.dish, k.step && +k.step);
        else if (k.get) { const got = { ...(S().got || {}) }; got[k.get] ? delete got[k.get] : got[k.get] = true; Loop.setSession(slot, { got }); paintGot(); if (got[k.get]) popTick(b); buzz(6); }
        else if (k.every) {
          const l = groups[k.every][1], got = { ...(S().got || {}) }, on = !l.every(x => got[x.name]), fresh = l.filter(x => !got[x.name]).map(x => x.name); l.forEach(x => { on ? got[x.name] = true : delete got[x.name]; });
          Loop.setSession(slot, { got }); paintGot(); buzz(6); if (on) $$('[data-get]', el).filter(x => fresh.includes(x.dataset.get)).forEach(popTick); say(on ? `${groups[k.every][0]}: all ticked.` : `${groups[k.every][0]}: all unticked.`);
        }
      });
      /* Left and right arrows and Enter turn the page, Escape leaves. Enter never marks a dish cooked by itself: it goes to the button first. */
      el.keys = e => {
        if (e.key === 'Escape') return App.back('week');
        const step = { ArrowRight: 1, ArrowLeft: -1, Enter: 1 }[e.key]; if (!step || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key === 'Enter' && e.target.closest('button,a,input'))) return;
        e.preventDefault(); if (step > 0 && (at === n - 1 || kind.startsWith('made'))) return $('.c-foot .slab', el).focus(); if (step < 0 && at < 0) return; go(at + step);
      };
    }
  });
  const here = () => App.current === 'cook' ? App.live() : null;
  document.addEventListener('keydown', e => { const el = here(); el && el.keys && !sheetState && el.keys(e); });
  addEventListener('resize', () => { const el = here(); if (!el || !el.kindNow) return; el.kindNow() !== mode() ? el.repaint() : el.fit(); });
  Loop.onTimer(() => { const el = here(); el && el.repaint && el.repaint(); });
})();
