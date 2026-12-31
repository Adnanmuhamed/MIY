/* Demo tools, only for looking around, and the start of the app. */
const Demo = (() => {
  const SAMPLE = {
    q1: ['save_money', 'learn_to_cook'], q2: ['zepto', 'local_market'], q3: '2', q4: ['lunch', 'dinner'], q5: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    q6: 'non_veg', q7: { days: ['Tue'], none: false }, q8: { items: ['none'], otherText: '' }, q9: ['Karela (bitter gourd)'], q10: ['karnataka', 'tamil'],
    q11: ['quick', 'one_pot'], q12: ['gas', 'cooker', 'mixer', 'air_fryer'], q13: ['rice', 'dal', 'oil'], q14: { mode: 'simple', calories: null }, q15: 2500 };
  const ALLERGY = { ...SAMPLE, q8: { items: ['peanuts', 'dairy'], otherText: '' } };
  const same = o => { const a = Store.answers(); return Object.keys(a).length === 15 && Object.keys(o).every(k => JSON.stringify(a[k]) === JSON.stringify(o[k])); };
  const isSample = () => same(SAMPLE) || same(ALLERGY);
  const own = () => Store.any() && !isSample();              /* answers a person gave, which filling samples would replace */
  /* fill() loads the sample week; fill('allergy') the same with allergies. It returns a function that puts back what was there. */
  function fill(kind) {
    const was = Store.all(), o = kind === 'allergy' ? ALLERGY : SAMPLE;
    Store.clear(); Object.keys(o).forEach(k => Store.setAnswer(k.slice(1), o[k])); Store.patch({ seenPlan: true });
    return () => Store.putAll(was);
  }
  const at = (name, p) => { App.reset(); App.go(name, p || {}, { replace: true, how: 'none' }); };
  const undoTo = (back, name) => ({ label: 'Undo', run() { back(); at(name); toast('Back as it was.', null, 2500); } });
  function clear() {
    const was = Store.all(), from = App.current;
    Store.clear(); at('welcome'); toast('Everything is cleared.', undoTo(() => Store.putAll(was), from), 12000);
  }

  /* ---------- Jump to a screen ---------- */
  const NEEDS = ['plan', 'week', 'dish', 'cook', 'done', 'groceries', 'recap', 'next', 'you'];
  const GROUPS = [
    ['Start and save', 'butter', [['welcome', 'Welcome'], ['plan', 'Your plan'], ['signin', 'Sign in'], ['mobile', 'Mobile'], ['verify', 'Code'], ['email', 'Email']]],
    ['Every week', 'peach', [['week', 'This week'], ['dish', 'A dish'], ['cook', 'Cooking'], ['done', "Dinner's done"], ['groceries', 'Groceries'], ['recap', 'Week recap'], ['next', 'Next week'], ['you', 'You']]],
    ['About you', 'mint', [['q1', 'Goals'], ['q2', 'Shops'], ['q3', 'People'], ['q4', 'Meals'], ['q5', 'Cooking days']]],
    ['Your food', 'yellow', [['q6', 'What you eat'], ['q7', 'Veg-only days'], ['q8', 'Allergies'], ['q9', 'Dislikes'], ['q10', 'Eat every week'], ['q11', 'Food vibe']]],
    ['Your kitchen', 'orange', [['q12', 'Kitchen'], ['q13', 'At home']]],
    ['Your target', 'deep', [['q14', 'Calories'], ['q15', 'Budget']]]];
  function jump(name) {
    let back = null; const from = App.current, mine = own();
    if (NEEDS.includes(name) && !Store.complete()) back = fill();
    let p = {};
    if (['dish', 'cook', 'done'].includes(name)) {
      if (Loop.allergyList().length) { const mineToo = own(), b = fill(); if (mineToo) back = b; }      /* these need a dish, and dishes are held back for allergies */
      const w = Loop.load(), m = w.next || w.meals.find(x => x.dish && !x.done) || w.meals.find(x => x.dish);
      if (name !== 'done') p = m ? { slot: m.slot } : {};
      else if (!Store.state().lastDone || !w.done.length) { if (m) { Loop.markCooked(m.slot); p = { slot: m.slot }; } } else p = { slot: Store.state().lastDone };
    }
    at(name, p);
    if (back && mine) toast('Sample answers are in. Yours are kept.', undoTo(back, from), 12000);
  }
  /* This week as it is, with the next one saved after it */
  function saveNext() {
    const from = App.current, was = Store.all(), mine = own(); if (!Store.complete() || Plan.held(Store.answers())) fill();
    Loop.planNext(); at('week'); toast(`Next week is saved. It starts ${Loop.dateText(Loop.nextWeek().from)}.`, undoTo(() => Store.putAll(was), from), mine ? 12000 : 6000);
  }
  function open() {
    const n = Store.count(), mine = own(), done = Store.complete();
    openSheet({
      title: 'Demo tools', html: `<p class="t-text">For looking around. Nothing you do here is sent anywhere.</p>
        ${mine ? `<p class="y-dm-warn">${icon('info', 24)}<span>Samples replace your ${n === 1 ? 'one answer' : n + ' answers'}. You can undo it.</span></p>` : ''}
        <div class="edge y-dm-top">${slab('Fill in sample answers', { small: null, attrs: 'data-fill' })}
          <button class="y-dm-line" data-allergy>${icon('shield', 24)}<span>Sample with an allergy</span></button>
          <button class="y-dm-line" data-saved>${icon('calendar', 24)}<span>Next week saved</span></button>
          <button class="y-dm-line" data-clear ${Store.any() ? '' : 'hidden'}>${icon('close', 24)}<span>Clear everything</span></button></div>
        <h3 class="t-slab y-dm-h">Jump to a screen</h3>${done ? '' : `<p class="t-text y-dm-p">Screens after the questions use the sample answers.</p>`}
        <div class="edge y-dm-all">${GROUPS.map(([g, tone, l]) => { const have = l.filter(([k]) => App.screens[k]); return have.length ? `<section class="tone-${tone}"><h4>${g}</h4><div>${have.map(([k, t]) => `<button data-jump="${k}" ${k === App.current ? 'aria-current="page"' : ''}>${/^q\d/.test(k) ? `<i>${k.slice(1)}</i>` : ''}${t}</button>`).join('')}</div></section>` : ''; }).join('')}</div>`,
      wire(sh) {
        sh.classList.add('y-dm');
        const load = kind => { const from = App.current, back = fill(kind); closeSheet(true); at(kind ? 'week' : 'plan'); toast(kind ? 'Sample answers are in, with allergies.' : 'Sample answers are in.', mine ? undoTo(back, from) : null, mine ? 12000 : 4000); };
        sh.addEventListener('click', e => {
          const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
          if ('fill' in d) load(); else if ('allergy' in d) load('allergy'); else if ('saved' in d) { closeSheet(true); saveNext(); } else if ('clear' in d) { closeSheet(true); clear(); } else if (d.jump) { closeSheet(true); jump(d.jump); }
        });
      }
    });
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-demo]')) open(); });

  return { fill, clear, open, saveNext, isSample };
})();
App.start();
