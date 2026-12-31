/* You: where the plan is kept, what the person told us, dishes they like or left out, reminders, and the way to start again. Class prefix y- */
{
  const TIMES = { breakfast: ['7:00 am', '7:30 am', '8:00 am', '8:30 am', '9:00 am'], lunch: ['11:30 am', '12:00 pm', '12:30 pm', '1:00 pm', '1:30 pm'], snack: ['4:00 pm', '4:30 pm', '5:00 pm', '5:30 pm', '6:00 pm'], dinner: ['6:30 pm', '7:00 pm', '7:30 pm', '8:00 pm', '8:30 pm'] };
  const WILL = ['Goals, shops, people, meals and cooking days', 'What you eat, allergies, dislikes and favourite food', "What you cook with, and what's already there", 'Calories and your weekly budget'];

  /* The thali with one food for every saved answer, or every lid on when an allergy is saved. A part-filled plate turns its newest food to the visible side, --at. */
  const myPlate = full => {
    if (isHeld()) return `<span class="y-plate">${Art.lidded()}</span>`;
    const d = document.createElement('div'); d.innerHTML = Art.thali({ vegan: Store.answer(6) === 'vegan' }); let last = 0;
    $$('.th-item', d).forEach(g => { const i = +g.dataset.i, on = Store.answered(i) && !(i === 7 && !Store.needsQ7() && !Store.answered(6)); g.classList.toggle('off', !on); if (on) last = Math.max(last, i); });
    return `<span class="y-plate" style="--turn:${full || !last ? 0 : TURN[last]}deg">${d.innerHTML}</span>`;
  };

  /* ---------- Where the plan is ---------- */
  function kept(s) {
    const a = s.account, how = typeof a === 'string' ? a : a && typeof a === 'object' ? a.way || a.method || a.label || '' : '';
    return `<section class="y-kept" aria-label="Where your plan is kept">${icon(Store.blocked ? 'info' : 'check', 24)}<p><b>${Store.blocked ? "This browser won't keep your plan" : 'Saved in this browser'}</b>${Store.blocked ? '<small>It goes when you close it.</small>' : s.signedIn ? `<small>Signed in${how ? ' with ' + soft(how) : ''} (demo)</small>` : ''}</p>${s.signedIn ? '<button class="act" data-out data-f="acc">Sign out</button>' : '<button class="pill" data-in data-f="acc">Sign in</button>'}</section>`;
  }

  /* ---------- What you told us: four groups, closed, each saying what is in it ---------- */
  const T = n => Loop.answerText(n), few = l => l.filter(Boolean).join(', ');
  const SUM = [() => few([T(3), andList(Store.answer(4) || []), T(5)]), () => few([T(6), T(10), Loop.allergyList().length ? 'allergies: ' + T(8).toLowerCase() : '']), () => T(12), () => `${Store.answered(15) ? money(Store.answer(15)) + ' a week' : ''}`];
  const note = n => n === 8 && Loop.allergyList().length ? "We can't suggest dishes for allergies yet" : n === 10 && Loop.notIndian(Store.answer(10)) ? 'Our recipes are Indian for now' : n === 14 && Store.answered(14) ? "Dishes don't show calories yet" : n === 15 && Store.answered(15) ? 'A guide. Shop prices vary' : '';
  const row = ({ n, label, text }) => `<li><button class="row y-row" data-q="${n}" data-f="q:${n}"><span><small>${label}</small><b>${n === 15 && text ? money(Store.answer(15)) + ' a week' : text ? soft(text) : 'Not answered yet'}</b>${note(n) ? `<small>${note(n)}</small>` : ''}</span>${icon(text ? 'edit' : 'next', 24)}<span class="sr">${text ? 'Change' : 'Answer'}</span></button></li>`;
  const group = (x, i, open) => {
    const l = Loop.answerRows(x.from, x.to), sum = SUM[i]() || (l.some(r => r.text) ? '' : 'Not answered yet');
    return `<div class="y-group"><h3><button class="row" aria-expanded="${open}" aria-controls="y-g${i}" data-group="${i}" data-f="g:${i}"><span><b>${x.name}</b><small class="y-sum">${sum.startsWith('<') ? sum : soft(sum)}</small></span>${icon('moredown', 24)}</button></h3><ul id="y-g${i}" ${open ? '' : 'hidden'}>${l.map(row).join('')}</ul></div>`;
  };

  /* ---------- Dishes the person has judged ---------- */
  function dishes(s) {
    const real = l => (l || []).filter(x => DISHES[x]), like = real(s.kept), out = real(s.dropped), pics = foods([...like, ...out]);
    if (isHeld()) return '';                                  /* no dish names or pictures while an allergy is saved */
    const list = (l, verb, key) => `<ul>${l.map(x => `<li class="y-dish">${food(x, pics)}<b>${esc(DISHES[x].name)}</b><button class="pill" data-${key}="${x}" data-f="${key}:${x}">${verb}<span class="sr">: ${esc(DISHES[x].name)}</span></button></li>`).join('')}</ul>`;
    return `<section class="y-sec"><h2 class="t-head" data-h="unlike">Dishes you like</h2>${like.length ? list(like, 'Remove', 'unlike') : `<p class="t-text">None yet. Cook a dish, say you'd make it again, and it lands here.</p>`}</section>`
      + (out.length ? `<section class="y-sec"><h2 class="t-head" data-h="back">Left out</h2>${list(out, 'Put back', 'back')}</section>` : '');
  }

  /* ---------- Reminders: saved in place, in the same shape as before ---------- */
  function reminders(box) {
    const meals = Loop.MEALS.filter(m => (Store.answer(4) || ['dinner']).includes(m)), r0 = Store.state().reminders || {}, first = meals.includes('dinner') ? 'dinner' : meals[0] || 'dinner', usual = sortDays(Store.answer(5) || DAYS.slice(0, 5));
    const r = { days: usual, meal: first, time: TIMES[first][2], on: false, cook: true, soak: true, shop: true, plan: true, ...r0 };
    r.days = sortDays(Array.isArray(r.days) ? r.days : []); if (!r.days.length) r.days = usual;
    if (!meals.includes(r.meal)) r.meal = first; if (!TIMES[r.meal].includes(r.time)) r.time = TIMES[r.meal][2];
    const save = () => Store.patch({ reminders: { ...r, saved: true } });
    const sw = (k, t, sub) => `<button class="switch" role="switch" aria-checked="${!!r[k]}" data-sw="${k}"><span>${t}<small>${sub}</small></span><i></i></button>`;
    const pick = (k, label, l) => `<label class="y-pick"><span class="lbl">${label}</span><span><select class="field" data-pick="${k}">${l.map(x => `<option value="${x}" ${x === r[k] ? 'selected' : ''}>${cap(x)}</option>`).join('')}</select>${icon('moredown', 24)}</span></label>`;
    box.innerHTML = `<h2 class="t-head">Reminders</h2><p class="t-text">Demo: reminders are saved here but not sent.</p>
      <button class="switch" role="switch" aria-checked="${r.on}" data-sw="on"><span>Remind me</span><i></i></button>
      <div class="y-set" ${r.on ? '' : 'hidden'}>
        <div><p class="lbl" id="y-days">On these days</p><div class="y-days" role="group" aria-labelledby="y-days">${DAYS.map(d => `<button aria-pressed="${r.days.includes(d)}" data-day="${d}" aria-label="${DAYNAME[d]}">${icon('check', 20)}<span>${d}</span></button>`).join('')}</div><p class="y-few" role="status"></p>
          <div class="y-picks">${meals.length > 1 ? pick('meal', 'Meal', meals) : ''}${pick('time', 'Time to start', TIMES[r.meal])}</div></div>
        <div>${sw('cook', 'Cook', "When it's time to start")}${sw('soak', 'Soak or thaw', 'The evening before')}${sw('shop', 'Shop', 'Before your first cooking day')}${sw('plan', 'Plan', 'When your week is finished')}</div></div>`;
    box.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.sw) { r[d.sw] = !r[d.sw]; b.setAttribute('aria-checked', String(r[d.sw])); buzz(6); if (d.sw === 'on') $('.y-set', box).hidden = !r.on; }
      if (d.day) {
        const on = r.days.includes(d.day), warn = $('.y-few', box); warn.textContent = '';
        if (on && r.days.length === 1) { warn.textContent = 'Keep at least one day, or switch reminders off.'; return; }
        r.days = on ? r.days.filter(x => x !== d.day) : sortDays([...r.days, d.day]); b.setAttribute('aria-pressed', String(!on)); buzz(6);
      }
      save();
    };
    box.onchange = e => {
      const k = e.target.dataset.pick; if (!k) return; r[k] = e.target.value;
      if (k === 'meal') { r.time = TIMES[r.meal].includes(r.time) ? r.time : TIMES[r.meal][2]; $('[data-pick=time]', box).innerHTML = TIMES[r.meal].map(x => `<option ${x === r.time ? 'selected' : ''}>${x}</option>`).join(''); }
      save();
    };
  }

  /* ---------- Sound, the small print, and starting again on its own at the very end ---------- */
  const rest = () => `<section class="y-sec y-app"><h2 class="t-head">This app</h2><button class="switch" role="switch" aria-checked="${!Loop.sound.muted}" data-sound data-f="sound"><span>Timer sound<small>A soft chime when a cooking timer ends</small></span><i></i></button>
      <div class="y-links"><button class="act" data-doc="Terms" data-f="terms">Terms</button><button class="act" data-doc="Privacy Policy" data-f="privacy">Privacy Policy</button><button class="act" data-demo data-f="demo">Demo tools</button></div></section>
      ${Store.any() ? `<p class="y-reset"><button class="act" data-reset data-f="reset">${icon('undo', 24)}Start again</button></p>` : ''}`;
  function startAgain() {
    openSheet({ title: 'Start again?', html: `<p class="t-text">This clears your answers, your week and your grocery list.</p><div class="y-ends"><button class="act" data-yes>${icon('close', 24)}Clear and start again</button></div>${slab('Keep my plan', { cls: 'edge', small: null, attrs: 'data-close', ic: 'check' })}`,
      wire(sh) { $('[data-yes]', sh).onclick = () => Demo.clear(); } });
  }

  App.register('you', {
    label: 'You', group: 'Every week', tab: 'you',
    render(el, p) {
      el.classList.add('y'); const open = p.open || (p.open = {});          /* which groups are open, kept while an answer is changed */
      WeekUI.paints(el, () => {
        const s = Store.state(), n = Store.count(), full = Store.complete(), name = (s.name || '').trim();
        const h1 = !n ? 'Your plate is empty' : name ? name + "'s plate" : 'Your plate';
        const line = !n ? 'Answer 15 short questions and your week lands here.' : full ? '' : `${n} of 15 answered`;
        const main = !n ? slab('Start the questions', { cls: 'sun', small: null, attrs: 'data-go data-f="main"' }) : !full ? slab('Carry on', { cls: 'sun', small: 15 - n === 1 ? 'One question left' : 15 - n + ' questions left', attrs: 'data-go data-f="main"' }) : '';
        el.innerHTML = `<div class="y-in"><header class="y-stage on-deep${full ? '' : ' part'}"><div class="y-top"><div class="y-food" aria-hidden="true">${myPlate(full)}</div>
            <div class="y-words"><h1 class="t-poster${h1.length > 12 ? ' long' : ''}">${soft(h1)}</h1>${line ? `<p class="t-text">${line}</p>` : ''}</div></div>${main}</header>
          <div class="y-main">${n || s.signedIn || Store.blocked ? kept(s) : ''}
            <section class="y-sec y-told"><h2 class="t-head">${n ? 'What you told us' : "What we'll ask"}</h2>${n ? SECTIONS.map((x, i) => group(x, i, !!open[i])).join('') : `<ol>${SECTIONS.map((x, i) => `<li><b>${x.name}</b><span>${WILL[i]}</span></li>`).join('')}</ol>`}</section>
            ${full ? dishes(s) + '<section class="y-sec y-rem"></section>' : ''}${rest()}</div></div>`;
        if (full) reminders($('.y-rem', el));
      });
      /* A dish that left its list: the keyboard goes to the heading of that list */
      const judged = (key, id, said) => { Loop.change(said, () => Loop.verdict(id)); const h = $(`[data-h="${key}"]`, el) || $('[data-h]', el); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
      el.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
        if (d.q) App.go('q' + d.q, { edit: true });
        else if (d.group) { const on = !open[d.group]; open[d.group] = on; b.setAttribute('aria-expanded', String(on)); $('#y-g' + d.group, el).hidden = !on; }
        else if ('go' in d) App.resume();
        else if ('in' in d) App.go('signin', { from: 'you', mode: 'signin' });
        else if ('out' in d) { const was = Store.all(); Store.patch({ signedIn: false, account: null }); el.repaint(); Loop.offerUndo('Signed out. Your plan stays here.', was); }
        else if (d.unlike) judged('unlike', d.unlike, `${DISHES[d.unlike].name} removed from dishes you like.`);
        else if (d.back) judged('back', d.back, `${DISHES[d.back].name} can be planned again.`);
        else if ('sound' in d) { Loop.sound.muted = !Loop.sound.muted; b.setAttribute('aria-checked', String(!Loop.sound.muted)); if (!Loop.sound.muted) { Loop.sound.unlock(); setTimeout(() => Loop.sound.play(), 60); } }
        else if (d.doc) openLegal(d.doc);
        else if ('reset' in d) startAgain();
      });
    }
  });
}
