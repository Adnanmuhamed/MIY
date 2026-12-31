/* Welcome, the plan reveal, and signing in: ways, mobile number, code, email. Terms and Privacy too. */
(() => {
  /* ---------- Shared by these screens ---------- */
  const ALL = Array.from({ length: 15 }, (_, i) => i + 1);
  const isDone = n => Store.answered(n) && !(n === 7 && !Store.needsQ7() && !Store.answered(6));
  /* The person's own drawn thali: only the foods they have earned, the newest one turned towards --at. Lids on when an allergy is saved. */
  const myThali = (cls = '') => {
    if (isHeld()) return plate(Art.lidded(), 'whole ' + cls);
    const n = Store.count(), part = n && n < 15, d = document.createElement('div'); d.innerHTML = Art.thali({ vegan: Store.answer(6) === 'vegan' });
    $$('.th-item', d).forEach(g => g.classList.toggle('off', !!n && !isDone(+g.dataset.i)));
    return `<span class="plate ${part ? '' : 'whole'} ${cls}" style="--turn:${part ? TURN[Math.max(...ALL.filter(isDone))] : 0}deg" aria-hidden="true">${d.innerHTML}</span>`;
  };
  const NEXT = { 1: 'your goals', 2: 'where you shop', 3: 'who you cook for', 4: 'meals to plan', 5: 'your cooking days', 6: 'what you eat', 7: 'veg-only days', 8: 'any allergies', 9: "foods you don't like", 10: 'food you could eat every week', 11: 'your food vibe', 12: 'your kitchen', 13: 'what you have at home', 14: 'your calorie target', 15: 'your weekly budget' };
  const act = (ic, words, attrs) => `<button type="button" class="act" ${attrs}>${ic ? icon(ic, 24) : ''}${words}</button>`;
  const wire = (el, s, f) => $$(s, el).forEach(b => b.onclick = () => f(b));
  /* The sample a person walked into from here, untouched. The Demo tools' sample answers act like real ones, so they show the real reveal. */
  const isSample = () => !!Store.state().sample && Demo.isSample();
  /* From 1024px, and on a phone lying on its side, words and food sit side by side */
  const WIDE = matchMedia('not all'), COLS = WIDE;
  const toWeek = from => { Store.patch({ seenPlan: true }); App.reset(); App.go('week', {}, { replace: true, plate: from }); };

  /* ---------- Welcome ---------- */
  /* The first visit shows the person's own picture. If it can't load, the drawn thali takes its place. */
  const OWN = '<span class="plate own"><img src="img/welcome-thali.webp" width="658" height="658" alt="A thali with dal, palak paneer, rotis, rice and curd"></span>';
  let served = false;
  /* A plate slides (its box) and turns (the food inside it), so its shadow always falls the same way */
  const base = p => { const t = getComputedStyle(p).translate; return t === 'none' ? '0 0' : t; };
  const roll = (p, from, to, ms, ease, delay) => { move(p && p.firstElementChild, [{ rotate: from[1] + 'deg' }, { rotate: to[1] + 'deg' }], ms, ease, delay); return move(p, [{ translate: from[0] }, { translate: to[0] }], ms, ease, delay); };
  /* The plate comes in from the right and turns to a stop, once. After that a finger or mouse can turn it, like a plate on a table. */
  function serve(art) {
    const p = $('.plate', art), food = p.firstElementChild, img = $('img', p); let at = 0, last = 0, speed = 0, t = 0, run = null;
    const come = () => { p.style.visibility = ''; if (!served) roll(p, ['70% -12%', 150], [base(p), 0], 900); served = true; };
    if (img && !img.complete) {
      p.style.visibility = 'hidden'; img.onload = come;
      img.onerror = () => { const d = document.createElement('div'); d.innerHTML = myThali(); p.replaceWith(d.firstChild); served = true; };
    } else come();
    const angle = e => { const r = art.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - p.offsetTop - p.offsetHeight / 2, e.clientX - r.left - p.offsetLeft - p.offsetWidth / 2) * 180 / Math.PI; };
    const near = d => (d + 540) % 360 - 180;
    art.onpointerdown = e => { if (e.button) return; if (run) { at = near(parseFloat(getComputedStyle(food).rotate) || 0); run.cancel(); run = null; food.style.rotate = at + 'deg'; } last = angle(e); speed = 0; t = e.timeStamp; art.setPointerCapture(e.pointerId); };
    art.onpointermove = e => { if (!art.hasPointerCapture(e.pointerId)) return; const now = angle(e), d = near(now - last); last = now; at += d; speed = d / Math.max(1, e.timeStamp - t); t = e.timeStamp; food.style.rotate = at + 'deg'; };
    art.onpointerup = e => { if (calm() || e.timeStamp - t > 80 || Math.abs(speed) < .05) return; const from = at; at += Math.max(-300, Math.min(300, speed * 240)); food.style.rotate = at + 'deg'; run = move(food, [{ rotate: from + 'deg' }, { rotate: at + 'deg' }], 900); };
  }
  App.register('welcome', {
    label: 'Welcome',
    render(el) {
      const n = Store.count(), full = Store.complete(), st = Store.state(), saved = full && !!(st.signedIn || st.seenPlan), any = Store.any(), sample = saved && isSample();
      const w = saved && !isHeld() ? Loop.load() : null, m = w && w.next && w.next.dish && !w.next.late ? w.next : null;
      const copy = full
        ? `<h1 class="t-poster">${saved ? 'Welcome back' : 'Your plate is&nbsp;full'}</h1><p>${!saved ? 'All 15 done. Your week is ready to see.' : m ? `${Loop.when(m)}: ${Loop.lowerFirst(DISHES[m.dish].name)}.` : 'Your week is where you left it.'}</p>`
        : n ? `<h1><b class="t-number">${n}</b> <span class="t-head">of 15 done</span></h1><p>Next: ${NEXT[Store.firstOpen()]}.</p>`
        : `<h1 class="t-poster"><span>You set <i>the <u>budget</u>.</i></span> <span>We plan <i>the <u>food</u>.</i></span></h1><p>A week of home cooking, with the grocery list and every step.</p>`;
      const signin = st.signedIn ? '' : '<button type="button" class="pill" data-signin>Sign in</button>';
      const acts = [!any ? act('eye', 'Look around a sample week', 'data-sample') : '', any && !saved ? act('undo', 'Start again', 'data-again') : '', sample ? act('edit', 'Plan my own week', 'data-own') : ''].join('');
      el.innerHTML = `<div class="e-welcome tone-yellow${any ? n && !full ? ' part' : ' back' : ' first'}">
        <div class="e-art">${any ? myThali() : OWN}</div>${any ? '<button type="button" class="pill e-demo-pill" data-demo>Demo</button>' : ''}
        <div class="e-copy"><div class="e-brand"><span><i></i>Meal It Yourself</span>${signin}</div>${copy}${acts ? `<div class="e-acts">${acts}</div>` : ''}</div>
        <div class="foot">${slab(saved ? 'See my week' : full ? 'See my plan' : n ? 'Continue' : 'Get started', { attrs: 'data-main', small: any ? null : '15 short questions, no sign-in' })}</div></div>`;
      serve($('.e-art', el));
      wire(el, '[data-main]', () => full ? App.go(saved ? 'week' : 'plan') : App.resume());
      wire(el, '[data-signin]', () => App.go('signin', { from: 'welcome', mode: 'signin' }));
      wire(el, '[data-sample]', () => App.go('plan'));
      wire(el, '[data-own]', ownPlan);
      wire(el, '[data-again]', () => openSheet({
        title: 'Start again?',
        html: `<p class="t-text">This clears your ${n === 1 ? 'one answer' : n + ' answers'}.</p><div class="e-pair">${act('close', 'Clear and start again', 'data-clear')}</div>${slab('Keep my answers', { cls: 'edge', attrs: 'data-close', ic: '' })}`,
        wire(sh) {
          $('[data-clear]', sh).onclick = () => {
            const was = Store.all(); closeSheet(true); Store.clear(); App.reset(); App.go('q1');
            toast('Cleared.', { label: 'Undo', run() { Store.putAll(was); App.reset(); App.go('welcome', {}, { replace: true, how: 'back' }); toast('Back as it was.', null, 2500); } });
          };
        }
      }));
    }
  });
  /* From the sample to the person's own answers. The sample itself is never worth asking about. */
  function ownPlan() { Store.clear(); App.reset(); App.go('welcome', {}, { replace: true, how: 'none' }); App.go('q1'); }

  /* ---------- The plan reveal ---------- */
  let shown = '';                                             /* the answers the reveal was played for, so it plays once for each plan */
  const MEAL = { breakfast: ['breakfast', 'breakfasts'], lunch: ['lunch', 'lunches'], snack: ['snack', 'snacks'], dinner: ['dinner', 'dinners'] };
  const forWho = () => Loop.people();
  /* "5 lunches and 5 dinners for 2, Monday to Friday." Counted from this week's real meals, so it holds when today's lunch has already gone. */
  const onDays = l => { const t = dayText(l, true); return / to |every/.test(t) ? t : 'on ' + t; };
  const summary = w => `${andList(Object.keys(MEAL).map(m => [m, w.meals.filter(x => x.meal === m).length]).filter(([, n]) => n).map(([m, n]) => n + ' ' + MEAL[m][n === 1 ? 0 : 1]))} for\u00a0${forWho()}, ${w.days[0].day !== 'Mon' && / to /.test(dayText(w.meals.map(m => m.day))) ? 'on ' + new Set(w.meals.map(m => m.day)).size + ' days' : onDays(w.meals.map(m => m.day))}.`;
  const whenFor = m => m.away === 0 ? m.meal === 'dinner' ? 'tonight' : `for today's ${m.meal}` : m.away === 1 ? 'tomorrow' : 'on ' + DAYNAME[m.day];
  const mealName = (w, m) => w.held ? m.own || 'Your own dish' : m.dish ? DISHES[m.dish].name : 'Nothing fits yet';
  const picture = (w, m, set) => w.held ? plate(Art.lid()) : m.dish ? food(m.dish, set) : emptyPlate();
  /* One day: its meals by name, each with its food. The week runs from its first day, as on This week.
     A tap on a name or on its plate opens the dish. */
  function days(w, cols) {
    const list = cols ? w.days : w.days.filter(d => d.meals.length), kinds = Loop.MEALS.filter(k => w.meals.some(m => m.meal === k));
    const set = foods(w.meals.map(m => m.dish)), most = Math.max(1, ...list.map(d => d.meals.length)), dated = w.days[0].day !== 'Mon';
    const meal = (d, m) => {
      const name = mealName(w, m), label = `${DAYNAME[d.day]} ${m.meal}, `, say = `<span class="e-name">${kinds.length > 1 ? `<small>${cap(m.meal)}</small>` : ''}${soft(name)}</span>`;
      return `${m.dish && !w.held ? `<button type="button" class="e-meal" data-slot="${m.slot}" aria-label="${label}${esc(name)}">${say}</button>` : `<div class="e-meal"><span class="sr">${label}</span>${say}</div>`}`;
    };
    const day = (d, i) => `<li class="${!d.meals.length ? 'free' : d.away === 0 ? 'now' : ''}" style="--i:${i}"><h3><span class="e-day">${cols ? DAYNAME[d.day] : d.day}</span>${dated ? `<small>${+d.date.slice(8)}</small>` : ''}${d.veg && d.meals.length ? `<span class="e-leaf" role="img" aria-label="Veg-only day">${icon('leaf', 20)}</span>` : ''}</h3>
      ${d.meals.length ? `<div class="e-meals">${d.meals.map(m => meal(d, m)).join('')}</div><div class="e-plates" style="--n:${d.meals.length}">${d.meals.map((m, k) => `<span style="--k:${k}"${m.dish && !w.held ? ` data-slot="${m.slot}"` : ''}>${cols && w.held && (m.own || '').length > 20 ? '' : picture(w, m, set)}</span>`).join('')}</div>` : `<p>Free</p>${emptyPlate()}`}</li>`;
    const free = cols ? [] : w.days.filter(d => !d.meals.length).map(d => d.day);
    return `<section class="e-days ${cols ? 'cols' : 'list'}" data-most="${most}"><h2 class="sr">Your days</h2><ol>${list.map(day).join('')}${free.length ? `<li class="free" style="--i:${list.length}"><h3>${andList(free)}</h3><p>Free</p></li>` : ''}</ol></section>`;
  }
  /* The drawn thali they filled rolls away and the first real dish rolls in; then the days open one after another. Every word and button is already there. */
  function reveal(el) {
    buzz(12); if (calm()) return; const box = $('.e-hero', el), hero = $('.plate', box), img = $('img', hero), d = document.createElement('div');
    d.innerHTML = isHeld() ? '' : fullPlate(15, 'ghost'); const ghost = d.firstChild; if (ghost) { hero.before(ghost); hero.style.visibility = 'hidden'; }
    const go = () => {
      if (!el.isConnected) return; hero.style.visibility = '';
      if (ghost) after(roll(ghost, ['0 0', 0], ['-115% -20%', -90], 300, 'leave'), () => ghost.remove());
      roll(hero, ['80% -10%', 120], ['0 0', 0], 800, 'land', ghost ? 160 : 0);
    };
    img && !img.complete ? Promise.race([img.decode().catch(() => {}), new Promise(f => setTimeout(f, 500))]).then(go) : go();
    $$('.e-days li', el).slice(0, 7).forEach((li, i) => {
      li.classList.add('fresh'); setTimeout(() => li.classList.remove('fresh'), 1100 + i * 70);
      $$('.plate', li).forEach((p, k) => roll(p, ['90px 0', 100], ['0 0', 0], 640, 'land', 360 + i * 70 + k * 60));
    });
  }

  App.register('plan', {
    label: 'Your plan',
    render(el) {
      el.innerHTML = '<div></div>'; const root = el.firstChild;
      const draw = () => {
        const n = Store.count(), sample = !n || (Store.complete() && isSample() && !isHeld()), back = !n && typeof Demo === 'object' ? Demo.fill() : null;      /* no answers yet: the sample is only read, never saved */
        const full = Store.complete(), w = full ? Loop.load() : null, st = Store.state(), missing = ALL.filter(i => !isDone(i));
        const held = !!w && w.held, some = !!w && (held || w.meals.some(m => m.dish)), gone = !!w && !w.total, stuck = !!w && !gone && !some, bare = some && !held ? w.meals.filter(m => !m.dish).length : 0;
        const first = some && !held && !gone && w.next && w.next.dish && !w.next.late ? w.next : null, look = first || (w && !held && w.meals.find(m => m.dish));
        const title = !full ? n === 14 && missing[0] < 15 ? 'One answer needs another look' : Loop.count(missing.length, 'question') + ' left' : held ? gone ? 'No meals left this week' : 'Your week is ready for your dishes' : gone ? 'No meals left this week' : stuck ? 'No dish fits yet' : sample ? 'A sample week' : bare ? 'Your week is nearly set' : 'Your week is&nbsp;set';
        const line = !full ? 'Then your week is ready.' : held ? `We can't suggest dishes for allergies yet. You can add your own, and write your own grocery list.`
          : gone ? 'Plan next week when you like. Your answers are kept.' : stuck ? 'No dish we know fits all your answers. Changing one can open up more.' : first ? `First up: ${Loop.lowerFirst(DISHES[first.dish].name)}, ${whenFor(first)}.` : summary(w);
        const notes = [bare ? `Nothing fits ${Loop.count(bare, 'meal')} yet. Changing an answer can open up more.` : w && w.short && some && !held ? 'Only a few dishes fit your answers, so some repeat.' : ''].filter(Boolean);
        const saved = !full || sample || stuck ? '' : st.signedIn ? `<p class="e-saved">${icon('check', 24)}<span>Signed in (demo)</span></p>` : Store.blocked ? `<p class="e-saved">${icon('info', 24)}<span>This browser won't keep your plan after you close it.</span></p>`
          : `<p class="e-saved">${icon('check', 24)}<span>Saved in this browser.</span><button type="button" class="act" data-save>Sign in</button></p>`;
        const usual = full ? Plan.mealCount(Store.answers()) : 0, show = full && !gone && !stuck, photos = show && !held && (!!PHOTOS[look && look.dish] || !foods(w.meals.map(m => m.dish)).drawn);
        const second = sample ? act('eye', 'Look around this week', 'data-look') : full && !stuck ? act('edit', 'Change an answer', 'data-change') : '';
        const P = {
          hero: `<div class="e-hero">${held ? plate(Art.lidded(), 'whole') : look ? food(look.dish, { size: 'L' }) : full ? emptyPlate('whole') : myThali()}</div>`,
          words: `<div class="e-words"><h1 class="t-poster${title.length > 24 ? ' long' : ''}">${title}</h1><p>${line}</p>${notes.map(t => `<p class="e-note">${icon('info', 24)}<span>${t}</span></p>`).join('')}</div>`,
          end: full ? `<section class="e-end">${first ? `<p>${summary(w)}</p>` : ''}${stuck ? '' : `<p class="e-money"><b>${money(Store.answer(15))}</b><span>a week${usual ? `, about ${money(Plan.perMeal(Store.answers()))} a meal` : ''}</span></p>`}${second}${saved}</section>` : '',
          list: !full ? `<ul class="e-miss" aria-label="Questions left">${missing.map(i => `<li><button type="button" class="row" data-ask="${i}"><i>${i}</i><span><b>${cap(NEXT[i])}</b></span>${icon('next', 24)}</button></li>`).join('')}</ul>` : '',
          foot: `<div class="foot">${slab(!full ? 'Finish the questions' : stuck ? 'Change an answer' : sample ? 'Plan my own' : 'See my week', { cls: 'sun', small: null, attrs: 'data-main' })}</div>`,
          days: show ? days(w, COLS.matches) : '', note: photos ? '<p class="e-idea">Photos are serving ideas.</p>' : ''
        };
        root.className = 'e-plan' + (full ? '' : ' open') + (show ? '' : ' bare') + (held ? ' held' : '');
        root.innerHTML = WIDE.matches ? `<div class="e-head tone-deep on-deep"><div class="e-left">${P.words}${P.end}${P.foot}</div>${P.hero}</div>${P.list}${P.days}${P.note}`
          : `<header class="e-head tone-deep on-deep">${P.hero}${P.words}</header>${P.list}${P.days}${P.end}${P.note}${P.foot}`;
        if (back) back();
        const real = () => { if (!Store.any()) { Demo.fill(); Store.patch({ sample: true }); } };                /* going into the sample is what loads it */
        wire(el, '[data-main]', () => !full ? App.resume() : stuck ? App.go('you') : sample ? ownPlan() : toWeek($('.e-hero .plate', el)));
        wire(el, '[data-look]', () => { real(); toWeek($('.e-hero .plate', el)); });
        wire(el, '[data-save]', () => App.go('signin', { from: 'plan', mode: 'signin' }));
        wire(el, '[data-change]', () => App.go('you'));
        wire(el, '[data-slot]', b => { real(); App.go('dish', { slot: b.dataset.slot }, { plate: $(`.e-plates [data-slot="${b.dataset.slot}"] .plate`, el) }); });
        wire(el, '[data-ask]', b => App.go('q' + b.dataset.ask, { edit: true }));
        return show;
      };
      const key = JSON.stringify(Store.answers()) + Store.count(); if (draw() && shown !== key) { shown = key; reveal(el); }
      el.repaint = () => { const y = el.scrollTop, i = $$('button', el).indexOf(document.activeElement); draw(); el.scrollTop = y; const b = $$('button', el)[i]; b && b.focus({ preventScroll: true }); };
      const turn = () => { if (!el.isConnected) { WIDE.removeEventListener('change', turn); return COLS.removeEventListener('change', turn); } el.repaint(); };
      WIDE.addEventListener('change', turn); COLS.addEventListener('change', turn);
    }
  });

  /* ---------- Signing in: one frame for all four screens ---------- */
  const AUTH = ['signin', 'mobile', 'verify', 'email'];
  /* Sign-in screens replace each other, so the previous screen is always the one sign-in was opened from. */
  const step = (name, p, how) => App.go(name, p, { replace: true, how });
  const leave = p => { const home = p.from && !AUTH.includes(p.from) ? p.from : 'welcome'; for (let i = 0; i < 12; i++) { App.back(home); if (!AUTH.includes(App.current)) return; } App.go(home, {}, { replace: true, how: 'back' }); };
  /* Only the way of signing in is kept, never the number, address or password. */
  const done = (account, p) => {
    const full = Store.complete(); Store.patch({ signedIn: true, account });
    if (['plan', 'you'].includes(p.from) && full) leave(p); else { App.reset(); full ? toWeek() : step(Store.count() ? 'plan' : 'q1', {}); }
    toast(Store.blocked ? "Signed in (demo). This browser won't keep your plan after you close it." : 'Signed in (demo).');
  };
  /* A short pause so the button can answer the tap; does nothing if the person has left. */
  const finish = (el, btn, words, account, p) => {
    $('b', btn).textContent = words; btn.classList.add('busy'); btn.setAttribute('aria-busy', 'true'); say(words); $$('button,input,select', el).forEach(b => b.disabled = true);
    setTimeout(() => { if (el.isConnected && !el.inert) done(account, p); }, 500);
  };
  /* Deep header with the title, the form at once, and their thali rising into whatever height is left (beside the form on a desktop) */
  function authFrame(el, p, { back, title, html, later = true }) {
    el.innerHTML = `<div class="e-auth"><header class="e-top tone-deep on-deep"><div><button type="button" class="round" data-back aria-label="Back">${icon('back')}</button>${later ? '<button type="button" class="pill" data-later>Not now</button>' : ''}</div><h1>${title}</h1></header>${html}<div class="e-rise"><div><span class="plate" aria-hidden="true"><img src="img/welcome-thali.webp" width="658" height="658" alt=""></span></div></div></div>`;
    $('[data-back]', el).onclick = back || (() => leave(p));
    wire(el, '[data-later]', () => leave(p));
    el.addEventListener('keydown', e => { if (e.key === 'Escape') leave(p); });
  }
  const errorLine = id => `<p class="err" id="${id}" role="alert" hidden></p>`;
  const setErr = (box, input, text) => {
    box.hidden = !text; box.innerHTML = text ? icon('warning', 24) + `<span>${text}</span>` : '';
    text ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid');
  };
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const GOOGLE = '<svg class="ic" width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1Z"/><path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"/></svg>';
  const APPLE = '<svg class="ic" width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z"/></svg>';

  App.register('signin', {
    label: 'Sign in',
    render(el, params) {
      const p = { ...params, mode: params.mode || 'signup' };
      const way = (ic, words, attrs) => `<li><button type="button" class="row e-way" ${attrs}><i>${ic}</i><span><b>${words}</b></span>${icon('next', 28)}</button></li>`;
      authFrame(el, p, {
        title: '', html: `<div class="e-form ways"><p class="e-sub">This is a demo. Signing in sends nothing and won't move your plan to another device.</p>
        <ul class="e-ways">${way(GOOGLE, 'Continue with Google', 'data-way="Google"')}${isIOS() ? way(APPLE, 'Continue with Apple', 'data-way="Apple"') : ''}${way(icon('mail', 28), 'Continue with email', 'data-to="email"')}${way(icon('phone', 28), 'Continue with mobile', 'data-to="mobile"')}</ul>
        <div class="e-under"><button type="button" class="e-ask" data-mode></button><p class="e-legal"><span>By continuing, you agree to our</span><button type="button" class="act" data-doc="Terms">Terms</button><button type="button" class="act" data-doc="Privacy Policy">Privacy Policy</button></p></div></div>`
      });
      const paint = () => {
        const inn = p.mode === 'signin';
        $('h1', el).textContent = inn ? 'Sign in' : 'Create your account';
        $('[data-mode]', el).innerHTML = inn ? 'New here? <u>Create an account</u>' : 'Already have an account? <u>Sign in</u>';
      };
      paint();
      $('[data-mode]', el).onclick = () => { p.mode = App.params.mode = p.mode === 'signin' ? 'signup' : 'signin'; App.mark(); paint(); say($('h1', el).textContent); };
      wire(el, '[data-to]', b => step(b.dataset.to, p));
      wire(el, '[data-way]', b => finish(el, b, 'Signing you in', b.dataset.way, p));
      wire(el, '[data-doc]', b => openLegal(b.dataset.doc));
    }
  });

  /* Country rules. groups: how the digits are spaced while typing. */
  const LANDS = {
    '+91': { name: 'IN', max: 10, groups: [5, 5], eg: '98765 43210', ok: d => /^[6-9]\d{9}$/.test(d), err: 'Enter your 10-digit mobile number.' },
    '+1': { name: 'US', max: 10, groups: [3, 3, 4], eg: '201 555 0123' }, '+44': { name: 'UK', max: 11, groups: [5, 6], eg: '07400 123456' }, '+61': { name: 'AU', max: 10, groups: [4, 3, 3], eg: '0412 345 678' } };
  const spaced = (d, groups) => { const out = []; let i = 0; groups.forEach(g => { if (i < d.length) out.push(d.slice(i, i + g)); i += g; }); return out.join(' '); };

  App.register('mobile', {
    label: 'Mobile number',
    render(el, params) {
      const p = { ...params };
      authFrame(el, p, {
        back: () => step('signin', p, 'back'), title: 'Your mobile number',
        html: `<form class="e-form" novalidate><p class="e-sub">Any number works. This is a demo, so no code is sent.</p>
          <div class="e-fields"><label class="lbl" for="e-tel">Mobile number</label>
          <div class="e-tel"><span class="e-land"><select class="field" aria-label="Country code">${Object.entries(LANDS).map(([c, l]) => `<option value="${c}">${l.name} ${c}</option>`).join('')}</select>${icon('moredown', 24)}</span>
          <input class="field" id="e-tel" type="tel" inputmode="numeric" autocomplete="tel-national" aria-describedby="e-telerr"></div>${errorLine('e-telerr')}</div>
          ${slab('Send code', { small: null }).replace('type="button"', 'type="submit"')}</form>`
      });
      const sel = $('select', el), inp = $('#e-tel', el), err = $('.err', el);
      const land = () => LANDS[sel.value];
      const clean = raw => {
        let d = raw.replace(/\D/g, ''); const code = sel.value.slice(1);
        if (d.length > land().max && (raw.trim().startsWith('+') || d.length === code.length + 10) && d.startsWith(code)) d = d.slice(code.length);
        if (sel.value === '+91' && d.length === 11 && d[0] === '0') d = d.slice(1);
        return d.slice(0, land().max);
      };
      /* Keeps the cursor beside the same digit while spaces are added */
      const format = () => {
        const before = inp.value.slice(0, inp.selectionStart).replace(/\D/g, '').length, end = inp.selectionStart === inp.value.length;
        const v = spaced(clean(inp.value), land().groups); if (v === inp.value) return; inp.value = v;
        let at = v.length; if (!end) { at = 0; for (let k = 0; at < v.length && k < before; at++) if (/\d/.test(v[at])) k++; }
        if (document.activeElement === inp) inp.setSelectionRange(at, at);
      };
      if (p.cc) sel.value = p.cc; inp.placeholder = land().eg; if (p.phone) inp.value = spaced(p.phone, land().groups);
      inp.oninput = () => { format(); setErr(err, inp); };
      sel.onchange = () => { inp.placeholder = land().eg; format(); setErr(err, inp); };
      $('form', el).onsubmit = e => {
        e.preventDefault(); const d = clean(inp.value), l = land();
        if (l.ok ? !l.ok(d) : d.length < 7) { setErr(err, inp, l.err || 'Enter a valid mobile number with at least 7 digits.'); return inp.focus(); }
        step('verify', { ...p, cc: sel.value, phone: d });
      };
    }
  });

  App.register('verify', {
    label: 'Verification code',
    render(el, params) {
      const p = { ...params }, change = () => step('mobile', p, 'back');
      authFrame(el, p, {
        back: change, title: 'Enter the <span>6-digit</span> code',
        html: `<form class="e-form" novalidate><p class="e-sub">${p.phone ? `For <span class="e-num" role="text" aria-label="the number ending ${p.phone.slice(-4).split('').join(' ')}">${esc(p.cc)} ••••• •${esc(p.phone.slice(-4))}</span>. ` : ''}Any <span class="e-num">6 digits</span> work. This is a demo, so no code was sent.</p>
          <div class="e-code"><div aria-hidden="true">${'<i></i>'.repeat(6)}</div><input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" aria-label="6-digit code" aria-describedby="e-codeerr"></div><div class="e-fields">${errorLine('e-codeerr')}
          <div class="e-acts"><button type="button" class="act" data-resend></button>${act('', p.phone ? 'Change number' : 'Add your number', 'data-change')}</div><p class="e-sent" role="status"></p></div>
          ${slab('Verify', { small: null }).replace('type="button"', 'type="submit"')}</form>`
      });
      const inp = $('.e-code input', el), cells = $$('.e-code i', el), err = $('.err', el), re = $('[data-resend]', el), note = $('.e-sent', el), form = $('form', el);
      const paint = () => {
        const v = inp.value.replace(/\D/g, '').slice(0, 6); if (v !== inp.value) inp.value = v;
        const on = document.activeElement === inp;
        cells.forEach((c, i) => { c.textContent = v[i] || ''; c.className = (v[i] ? 'has' : '') + (on && i === Math.min(v.length, 5) ? ' at' : ''); });
        /* The cells show the next empty place, so typing always continues at the end */
        if (on) inp.setSelectionRange(v.length, v.length);
      };
      const send = () => { if (!inp.disabled) finish(el, $('.slab', el), 'Verifying', 'Mobile', p); };
      inp.oninput = () => { setErr(err, inp); paint(); if (inp.value.length === 6) send(); };             /* the sixth digit sends it */
      inp.onfocus = inp.onblur = inp.onclick = inp.onkeyup = paint;
      let left, timer;
      const tick = () => { re.setAttribute('aria-disabled', String(left > 0)); re.textContent = left > 0 ? `Resend code in 0:${String(left).padStart(2, '0')}` : 'Resend code'; };
      const count = () => { clearInterval(timer); left = 30; tick(); timer = setInterval(() => { if (!el.isConnected) return clearInterval(timer); left--; tick(); if (left <= 0) clearInterval(timer); }, 1000); };
      re.onclick = () => { if (left > 0) return; inp.value = ''; setErr(err, inp); note.textContent = 'This is a demo, so no code was sent. Any 6 digits still work.'; count(); inp.focus(); paint(); };
      $('[data-change]', el).onclick = change;
      form.onsubmit = e => { e.preventDefault(); if (inp.value.length < 6) { setErr(err, inp, 'Enter all 6 digits.'); return inp.focus(); } send(); };
      count(); paint(); setTimeout(() => { if (inp.isConnected) inp.focus({ preventScroll: true }); });
    }
  });

  App.register('email', {
    label: 'Email',
    render(el, params) {
      const p = { ...params }; let mode = p.mode || 'signup';
      const M = {
        signup: { h: 'Create your account', sub: "This is a demo and nothing is sent, so don't use a real password. 8 characters or more.", go: 'Create account', busy: 'Creating your account', ask: 'Already have an account?', act: 'Sign in' },
        signin: { h: 'Sign in', sub: "This is a demo and nothing is sent, so don't use a real password.", go: 'Sign in', busy: 'Signing you in', ask: 'New here?', act: 'Create an account' },
        reset: { h: 'Reset your password', sub: 'This is a demo, so no email is sent.', go: 'Send reset link' },
        sent: { h: 'Reset link', sub: 'In the real app, a reset link would go to that address now. This is a demo, so no email was sent.', go: 'Back to sign in' }
      };
      const go = m => { mode = m; paint(); el.scrollTop = 0; $('h1', el).focus({ preventScroll: true }); };
      authFrame(el, p, {
        back: () => mode === 'reset' || mode === 'sent' ? go('signin') : step('signin', { ...p, mode }, 'back'), title: '',
        html: `<form class="e-form" novalidate><p class="e-sub"></p>
          <div class="e-fields"><div data-mail><label class="lbl" for="e-mail">Email</label><input class="field" id="e-mail" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="name@example.com" aria-describedby="e-mailerr">${errorLine('e-mailerr')}</div>
          <div data-pw><label class="lbl" for="e-pass">Password</label><div class="e-pass"><input class="field" id="e-pass" type="password" aria-describedby="e-passerr"><button type="button" data-eye></button></div>${errorLine('e-passerr')}</div>
          <button type="button" class="act" data-forgot>Forgot password?</button></div>
          ${slab('', { small: null }).replace('type="button"', 'type="submit"')}
          <div class="e-under" data-mode-row><button type="button" class="e-ask" data-mode></button></div></form>`
      });
      const mail = $('#e-mail', el), pass = $('#e-pass', el), mErr = $('#e-mailerr', el), pErr = $('#e-passerr', el), send = $('.slab', el), eye = $('[data-eye]', el);
      const see = on => { pass.type = on ? 'text' : 'password'; eye.innerHTML = icon(on ? 'eyeoff' : 'eye', 24); eye.setAttribute('aria-pressed', String(on)); eye.setAttribute('aria-label', on ? 'Hide password' : 'Show password'); };
      function paint() {
        const m = M[mode], sent = mode === 'sent', pw = mode === 'signup' || mode === 'signin';
        $('h1', el).textContent = m.h; $('.e-sub', el).textContent = m.sub; $('b', send).textContent = m.go;
        setErr(mErr, mail); setErr(pErr, pass); pass.value = ''; see(false);
        $('.e-fields', el).hidden = sent; $('[data-pw]', el).hidden = !pw; $('[data-forgot]', el).hidden = mode !== 'signin'; $('[data-mode-row]', el).hidden = !pw;
        pass.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
        if (pw) $('[data-mode]', el).innerHTML = `${m.ask} <u>${m.act}</u>`;
      }
      paint();
      mail.oninput = () => setErr(mErr, mail); pass.oninput = () => setErr(pErr, pass);
      eye.onclick = () => see(pass.type !== 'text');
      $('[data-mode]', el).onclick = () => go(mode === 'signin' ? 'signup' : 'signin');
      $('[data-forgot]', el).onclick = () => go('reset');
      $('form', el).onsubmit = e => {
        e.preventDefault(); let bad = null;
        if (mode === 'sent') return go('signin');
        if (mode !== 'reset' && (!pass.value || (mode === 'signup' && pass.value.length < 8))) { setErr(pErr, pass, pass.value ? 'Password must be at least 8 characters.' : 'Enter your password.'); bad = pass; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail.value.trim())) { setErr(mErr, mail, 'Enter a valid email address.'); bad = mail; }
        if (bad) return bad.focus();
        if (mode === 'reset') return go('sent');
        pass.value = '';                                   /* the password is never kept, sent or logged */
        finish(el, send, M[mode].busy, 'Email', p);
      };
    }
  });
})();

/* ---------- Terms and Privacy: plain words, and only what is true of this demo. You opens them too: openLegal('Terms') ---------- */
const LEGAL = {
  'Terms': () => [
    ['What this is', 'Meal It Yourself is a demo of a home-cooking planner. It is free, and nothing in it is for sale.'],
    ['Cooking', 'Times and amounts are a guide. Check that food is cooked through before you eat it.'],
    ['Allergies', 'We never check a dish for allergens. If you or someone you cook for has an allergy, read every label yourself.'],
    ['Budget', 'Your budget helps us choose dishes. Shop prices change, so the total at the shop can be different.'],
    ['Pictures', 'Dish photos are serving ideas. Yours may look different.'],
    ...(PHOTO_BY.length ? [[`Dish photos from ${typeof PHOTO_FROM === 'string' ? PHOTO_FROM : 'Pexels and Unsplash'}`, `By ${esc(andList(PHOTO_BY))}.`]] : [])],
  'Privacy Policy': () => [
    ['What we keep', 'Your answers, your week and your grocery list are saved in this browser, on this device. We do not receive them.'],
    ['Signing in', 'Signing in is a demo. We keep only which way you chose. Your number, email, code and password are never saved or sent.'],
    ['Other companies', 'The app asks no other company for anything while you use it: no ads and no tracking. The website that hosts it may count visits.'],
    ['Deleting it', 'Open You and choose Start again. Clearing this browser\'s data removes everything too.']]
};
function openLegal(which) {
  openSheet({ title: which, html: `<div class="e-legal-text">${LEGAL[which]().map(([h, t]) => `<h3>${h}</h3><p>${t}</p>`).join('')}<p class="e-draft">A plain summary for this demo. The full text comes before the app opens to everyone.</p></div>${slab('Got it', { cls: 'edge', attrs: 'data-close', ic: '' })}` });
}
