/* Loop: everything the weekly screens share. Dates, the week as people see it, changes with Undo, cooking sessions and
   timers, the grocery list, and the next week. No screens here: week.js, dish.js, cook.js, groceries.js and you.js draw. */
const Loop = (() => {
  const MEALS = ['breakfast', 'lunch', 'snack', 'dinner'];
  const CUT = { breakfast: 11, lunch: 16, snack: 19, dinner: 24 };               /* after this hour, today's meal is no longer "next" */
  const count = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const lowerFirst = s => s.charAt(0).toLowerCase() + s.slice(1);

  /* ---------- Dates ---------- */
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = () => iso(new Date());
  const addDays = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
  const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 864e5);
  const dayOf = s => (new Date(s + 'T12:00Z').getUTCDay() + 6) % 7;
  const dateText = s => { const d = new Date(s + 'T12:00'); return DAYS[(d.getDay() + 6) % 7] + ' ' + d.getDate() + ' ' + 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getMonth()]; };   /* 'Mon 4 Jan' */

  /* ---------- This week's answers: the saved ones, plus anything set for this week only on Next week ---------- */
  const usualKey = () => JSON.stringify([Store.answer(5), Store.answer(3)]);
  const thisWeekOnly = () => { const w = Store.state().weekOnly || {}; return w.usual === usualKey() ? w : {}; };
  const people = () => { const q = Store.answer(3); return (parseInt(q, 10) || 1) + (thisWeekOnly().guests || 0); };
  const map = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const answers = () => { const a = { ...Store.answers() }, w = thisWeekOnly(); if (w.days) a.q5 = w.days; if (a.q3) a.q3 = String(people()); a.budgetFor = Store.state().budgetFor; return a; };

  /* A new week gets its own order, saved as swaps. When a food or kitchen answer changes, only the swaps the person made and
     the meals already cooked stay; the rest is picked again, so the week really follows the answers. */
  const foodKey = a => JSON.stringify([a.q1, a.q6, a.q7, a.q8, a.q9, a.q10, a.q11, a.q12]) + '|' + Plan.budgetLevel(a), slotKey = a => JSON.stringify([a.q4, a.q5]);
  function followAnswers() {
    skipPast(); const s = Store.state(), a = answers(), old = JSON.stringify([a.q1, a.q6, a.q7, a.q8, a.q9, a.q10, a.q11, a.q12]), slots = JSON.stringify([a.q4, a.q5]);
    const sig = foodKey(a);
    if (s.madeFor === sig || s.madeFor === old) {
      if (s.madeFor === old) {                                                              /* a week saved before the budget counted keeps the dishes it had */
        const had = Plan.build({ ...a, q15: undefined }, s), swaps = { ...(s.swaps || {}) }; had.days.forEach(d => d.meals.forEach(m => { if (m.dish && !(s.cooked || {})[m.slot]) swaps[m.slot] = swaps[m.slot] || m.dish; }));
        Store.patch(had.held ? { madeFor: sig } : { madeFor: sig, swaps }); s.swaps = Store.state().swaps;
      }
      /* New days or meals in a mixed week get dishes of their own; the rest of the week stays as it is */
      if (s.daysFor !== slots) { Store.patch({ daysFor: slots }); if (s.weeksEver || s.weekOnly) mixWeek(s.lastWeek || {}); }
      return;
    }
    if (!s.madeFor) return Store.patch({ madeFor: sig, daysFor: slots });
    const mine = s.mine || {}, cooked = s.cooked || {};
    Store.patch({ madeFor: sig, daysFor: slots, pairs: null, swaps: Object.fromEntries(Object.entries(s.swaps || {}).filter(([k]) => mine[k] || cooked[k])) });
    if (s.weeksEver || s.weekOnly) mixWeek(s.lastWeek || {});
  }
  /* A day or meal added in the middle of the week starts from now: the part of it that is already over is left out, not missed */
  function skipPast() {
    const s = Store.state(), a = answers(), slots = JSON.stringify([a.q4, a.q5]); if (!s.daysFor || s.daysFor === slots) return;
    let was = []; try { was = JSON.parse(s.daysFor) || []; } catch {}
    const had = (d, m) => (was[0] || []).includes(m) && (was[1] || []).includes(d), auto = { ...(s.auto || {}) }, skipped = { ...(s.skipped || {}) }, start = dayOf(s.weekFrom), gone = daysBetween(s.weekFrom, today()), hour = new Date().getHours();
    if (gone > 6) return;
    (a.q5 || []).forEach(d => (a.q4 || []).forEach(m => { const away = (DAYS.indexOf(d) - start + 7) % 7 - gone, k = d + '-' + m; if (!had(d, m) && !(s.cooked || {})[k] && (away < 0 || (away === 0 && hour >= CUT[m]))) { auto[k] = true; skipped[k] = true; } }));
    Store.patch({ auto, skipped });
  }
  const RICH = ['paneer', 'chicken', 'fish'];
  /* A week with an order of its own, for the second week and later: { swaps, pairs }. Every dish still comes from Plan.options, so all
     the answers keep holding. a: answers, s: saved state of that week, last: {slot: dish} of the week before, only: { quick, tight }. */
  function mixed(a, s, last, only) {
    const home = Plan.regions(a), quick = (a.q11 || []).includes('quick'), plan = Plan.build(a, s), cooked = s.cooked || {}, keep = { ...(s.swaps || {}) }; if (plan.held) return { swaps: keep, pairs: null };
    const seen = Object.values(last), swaps = { ...keep }, used = {}, kept = s.kept || [], start = s.weekFrom ? dayOf(s.weekFrom) : 0, lead = Plan.lead(a, s);
    const all = plan.days.flatMap(d => d.meals.map(m => ({ ...m, at: (DAYS.indexOf(d.day) - start + 7) % 7 }))).sort((x, y) => x.at - y.at || MEALS.indexOf(x.meal) - MEALS.indexOf(y.meal)), day1 = (all.find(m => m.slot === lead) || {}).at;
    const settled = m => keep[m.slot] || cooked[m.slot] || (m.again && cooked[m.again]);      /* cooked, made already, or chosen by the person */
    const away = x => home.length > 0 && DISHES[x].region !== 'both' && !home.includes(DISHES[x].region);
    const picked = all.filter(m => m.dish && settled(m)).map(m => ({ x: m.dish, at: m.at }));      /* what stays counts too, so nothing repeats beside it */
    picked.forEach(p => { used[p.x] = (used[p.x] || 0) + 1; }); let others = picked.filter(p => away(p.x)).length; const most = Math.floor(all.length / 5);
    const take = (m, x) => { swaps[m.slot] = x; used[x] = (used[x] || 0) + 1; picked.push({ x, at: m.at }); if (away(x)) others++; };
    all.forEach(m => {
      if (!m.dish || settled(m)) return;
      if (m.again && swaps[m.again]) return take(m, swaps[m.again]);                       /* a second serving stays with its first */
      const twin = all.find(x => x.again === m.slot && !settled(x)), day = x => all.some(y => y !== m && y.at === m.at && (swaps[y.slot] || (settled(y) && y.dish)) === x);
      const both = twin && [twin.dish, ...Plan.options(twin.slot, a, { ...s, swaps }).map(o => o.id)];
      const pool = [m.dish, ...Plan.options(m.slot, a, { ...s, swaps }).map(o => o.id)].filter((x, i, l) => l.indexOf(x) === i && !day(x) && (!twin || DISHES[x].vibes.includes('cook_once_eat_twice') && both.includes(x)));
      const cost = (x, i) => { const d = DISHES[x]; return i * .5 + (used[x] || 0) * 30 + (last[m.slot] === x ? 12 : 0) + (seen.includes(x) ? 4 : 0) + (away(x) ? 12 + (others + (twin ? 2 : 1) > most ? 60 : 0) : 0) + (quick ? Math.max(0, d.time - 25) * .3 : 0) - (kept.includes(x) && !used[x] ? 4 : 0)
        + (picked.some(p => Math.abs(m.at - p.at) <= 1 && DISHES[p.x].main === d.main) ? 5 : 0) + (only.quick ? Math.max(0, d.time - 20) * .6 : 0) + (only.tight && RICH.includes(d.main) ? 14 : 0) + (m.at === day1 && /batter/.test(d.prep || '') ? 20 : 0); };
      const best = (pool.length ? pool : [m.dish]).map((y, i) => [y, cost(y, i)]).sort((p, q) => p[1] - q[1])[0][0]; take(m, best);
    });
    return { swaps, pairs: Object.fromEntries(all.filter(m => m.again).map(m => [m.slot, m.again])) };
  }
  function mixWeek(last) { const s = Store.state(); if (Plan.held(answers())) return; Store.patch(mixed(answers(), s, last, s.weekOnly || {})); }

  /* ---------- The week, as every screen sees it ----------
     load() -> { none } when questions are missing, else
     { s, a, held, short, from, over, many, meals, skipped, left, done, total, next, late, days, expired, cookedToday }
     A meal: { slot, meal, day, veg, away (0 today, 1 tomorrow, below 0 earlier), date, done, late, dish, own, again, made, moved }
     again: the slot this is a second serving of, or ''. made: that first one is cooked and still good, so this one is ready.
     own: the person's own words for the dish (used while dishes are held back for allergies). days: Monday to Sunday,
     [{ day, date, away, veg, meals, state: 'free'|'plan'|'part'|'done' }] in the order this week runs.
     expired: [{ slot, text }] second servings that got too old and left the week, until seenExpired(). cookedToday: all of today's meals are cooked. */
  const vegOn = day => Store.needsQ7() && !!Store.answer(7) && (Store.answer(7).days || []).includes(day);
  const daysFrom = (from, meals, gone) => Array.from({ length: 7 }, (_, i) => { const day = DAYS[(dayOf(from) + i) % 7], l = meals.filter(m => m.day === day), n = l.filter(m => m.done).length;
    return { day, date: addDays(from, i), away: i - gone, veg: vegOn(day), meals: l, state: !l.length ? 'free' : n === l.length ? 'done' : n ? 'part' : 'plan' }; });
  const inOrder = (x, y) => x.away - y.away || MEALS.indexOf(x.meal) - MEALS.indexOf(y.meal);
  function load() {
    if (!Store.complete()) return { none: true, meals: [], left: [], done: [], late: [], skipped: [], days: [], expired: [], total: 0, cookedToday: false };
    const up = upcoming(); if (up && today() >= up.from) { Store.patch({ upcoming: null }); newWeek(up); }
    let s = Store.state();
    if (!s.weekFrom || daysBetween(s.weekFrom, today()) < -7) startWeek(today());          /* a start far ahead means the phone's date was wrong */
    followAnswers(); s = Store.state();
    const a = answers(), plan = Plan.build(a, s), cooked = s.cooked || {}, as = s.cookedAs || {}, skipped = s.skipped || {}, auto = s.auto || {}, own = s.ownDish || {}, on = map(s.cookedOn);
    const start = dayOf(s.weekFrom), gone = daysBetween(s.weekFrom, today()), hour = new Date().getHours(), every = [];
    (plan.days || []).forEach(d => d.meals.forEach(m => {
      const i = (DAYS.indexOf(d.day) - start + 7) % 7, away = i - gone, done = !!cooked[m.slot], blank = done && m.slot in as && !DISHES[as[m.slot]];      /* cooked while dishes were held back: only their own words say what it was */
      every.push({ ...m, day: d.day, veg: d.veg, away, date: addDays(s.weekFrom, i), done, own: plan.held || blank ? own[m.slot] || '' : '', dish: plan.held || blank ? null : done && as[m.slot] || m.dish,
        late: !done && (away < 0 || (away === 0 && hour >= CUT[m.meal])), made: false });
    }));
    /* A second serving is good today and tomorrow, counted from the day its first was cooked. Then it leaves the week. */
    const old = [];
    every.forEach(m => {
      if (!m.again) return; const f = every.find(x => x.slot === m.again); if (!f) return m.again = '';
      if (!f.done) { if (f.away < 0 || skipped[f.slot]) m.again = ''; return; }                          /* its first was missed: a meal to cook by itself */
      if (m.done) return; const day = on[f.slot] || f.date;
      if (daysBetween(day, today()) <= 1) m.made = true; else if (!skipped[m.slot]) old.push({ slot: m.slot, text: `${DAYNAME[m.day]}'s second serving is off your week. It was cooked on ${DAYNAME[DAYS[dayOf(day)]]}.` });
    });
    const off = new Set(old.map(x => x.slot)), sorted = every.filter(m => !off.has(m.slot)).sort(inOrder), meals = sorted.filter(m => !skipped[m.slot] || m.done);
    const left = meals.filter(m => !m.done), can = left.filter(m => m.dish && DISHES[m.dish]), days = daysFrom(s.weekFrom, meals, gone), now = meals.filter(m => m.away === 0);
    return { s, a, held: !!plan.held, short: !!plan.short, from: s.weekFrom, meals, skipped: sorted.filter(m => skipped[m.slot] && !auto[m.slot] && !m.done), left, late: left.filter(m => m.late), done: meals.filter(m => m.done), total: meals.length,
      next: plan.held ? left.find(m => !m.late) || null : can.find(m => !m.late) || can[0] || null, over: gone >= 7, days, many: new Set(meals.map(m => m.meal)).size > 1,
      expired: old.filter(x => !map(s.expiredSeen)[x.slot]), cookedToday: now.length > 0 && now.every(m => m.done) };
  }
  const seenExpired = () => { const l = load().expired; if (l.length) Store.patch({ expiredSeen: { ...map(Store.state().expiredSeen), ...Object.fromEntries(l.map(x => [x.slot, true])) } }); };
  /* This is a second serving whose first is cooked and still good */
  const made = m => !!(m && m.made);
  /* The second serving to make double for while cooking m now, or null: only tomorrow's */
  const doubleFor = m => m && !m.done && !m.made && load().left.find(x => x.again === m.slot && (x.away === 1 || (x.away === 0 && new Date().getHours() < 5))) || null;
  /* A week starts now: meals whose time has already gone today are left out, so nothing begins as missed. */
  function startWeek(from) {
    const auto = {}, skipped = { ...(Store.state().skipped || {}) };
    if (from === today()) { const h = new Date().getHours(), moved = map(Store.state().moved), a = answers(); (a.q5 || []).forEach(d => (a.q4 || []).forEach(m => { const k = d + '-' + m; if (h >= CUT[m] && (moved[k] || d) === todayId()) { auto[k] = true; skipped[k] = true; } })); }
    Store.patch({ weekFrom: from, auto, skipped });
  }
  const bySlot = slot => load().meals.find(m => m.slot === slot);
  const nameOf = m => m.dish && DISHES[m.dish] ? DISHES[m.dish].name : m.own || cap(m.meal);

  /* "Tonight", "Today's lunch", "Tomorrow", "Thursday". many: more than one meal a day, so the meal is named too */
  function when(m, many) {
    if (m.late && !m.made) return 'Not cooked yet';
    if (m.away === 0) return m.meal === 'dinner' ? 'Tonight' : "Today's " + m.meal;
    const d = m.away === 1 ? 'Tomorrow' : m.away > 6 ? dateText(m.date) : DAYNAME[m.day];
    return many ? d + ', ' + m.meal : d;
  }
  const stove = () => { const has = Store.answer(12) || []; return ['flame', has.includes('gas') || !has.includes('induction') ? 'Gas' : 'Induction']; };
  /* [[icon, words], ...]: time, what it needs, people */
  const facts = d => {
    const n = { cooker: ['pot', 'Cooker'], mixer: ['blender', 'Mixer'] }, e = (d.equip || []).map(x => n[x]).filter(Boolean);
    return [['clock', d.time + ' min'], ...(e.length ? e.slice(0, 2) : [stove()]), ['group', 'For ' + people()]];
  };
  const factsHtml = d => `<ul class="facts">${facts(d).map(([i, t]) => `<li>${icon(i, 22)}${t}</li>`).join('')}</ul>`;
  /* Prep lines are written for the evening before. On any other day, say what is true on that day. */
  const prepText = (d, m) => {
    if (!d.prep || m.again && (m.made || m.away >= 1)) return '';                                       /* a second serving is prepared with its first */
    if (isPrepped(m)) return /^Soak/.test(d.prep) ? `The ${d.prep.match(/^Soak the ([\w ]+?) tonight/)[1]} is soaked.` : '';
    if (m.away === 1) return d.prep;
    const now = m.away === 0 || m.late, soak = d.prep.match(/^Soak the ([\w ]+?) tonight/), froze = d.prep.match(/^If the ([\w ]+?) is frozen/);
    if (soak) return now ? `The ${soak[1]} needs a night's soak. Not soaked yet? ${movesFor(m.slot).some(x => !x.here && !x.blocked && !x.late) ? 'Move it to another day.' : 'Swap it for something else.'}` : `Soak the ${soak[1]} the night before.`;
    if (froze) return now ? `If the ${froze[1]} is frozen, thaw it first.` : `If the ${froze[1]} is frozen, thaw it in the fridge the night before.`;
    if (/batter/.test(d.prep)) return "You'll need idli dosa batter ready.";
    return now ? '' : 'The night before: ' + d.prep.replace(/\s*tonight/, '');
  };
  /* One reason per dish, always something true about this person. o comes from Plan.options */
  function reasonFor(o, now) {
    const d = DISHES[o.id], why = (o.why || '').replace(/,? ?ready in \d+ minutes/i, '');
    if ((Store.state().kept || []).includes(o.id) && !/^Also/.test(why)) return "You said you'd make it again";
    const like = Plan.regions(Store.answers()).some(r => why.startsWith(cap(r)));
    if (/^(South|North|West|East) Indian$/.test(why) ? like : why) return / Indian$/.test(why) ? why + ', as you picked' : why;
    const home = ['rice', 'atta', 'dal'].filter(x => (Store.answer(13) || []).includes(x) && d.ingredients.some(i => i.pantry === x));
    return home.length ? `Uses the ${andList(home)} you have` : now && d.time < now.time ? `${now.time - d.time} min quicker` : '';
  }
  /* what: 'next' for the saved next week. Tonight's list puts dishes that need a night's soak last. */
  const swapsFor = (slot, what) => {
    const n = what === 'next', w = n ? nextWeek() : load(), m = w && w.meals.find(x => x.slot === slot); if (!m) return [];
    const l = (n ? Plan.options(slot, nextAnswers(upcoming()), nextState(upcoming())) : Plan.options(slot, answers(), w.s)).filter(o => o.id !== m.dish && DISHES[o.id]), wet = o => m.away === 0 && /^Soak/.test(DISHES[o.id].prep || '');
    return [...l.filter(o => !wet(o)), ...l.filter(wet)];
  };

  /* ---------- Tonight, for tomorrow ----------
     preps() -> every dish of tomorrow, in this week or the saved next one, that needs something tonight: { key, slot, dish, text, done }.
     prep() -> the first that is not done yet, else the first, or null. setPrep(key, on) ticks it. */
  const prepKey = m => m.date + '|' + m.slot + '|' + m.dish, isPrepped = m => !!(m.date && map(Store.state().prepDone)[prepKey(m)]);
  function preps() {
    const w = load(); if (w.none || w.held) return []; const n = nextWeek(), kind = d => /^Soak/.test(d.prep) ? 0 : /batter/.test(d.prep) ? 1 : 2;
    return [...w.left, ...(n ? n.meals : [])].filter(m => m.away === 1 && !m.again && m.dish && DISHES[m.dish].prep).map(m => { const p = DISHES[m.dish].prep, x = p.match(/^Soak the ([\w ]+?) tonight/);
      return { key: prepKey(m), slot: m.slot, dish: m.dish, text: x ? `Soak the ${x[1]} tonight, for tomorrow` : /batter/.test(p) ? 'Keep idli dosa batter ready tonight, for tomorrow' : p.replace(/^If the (\w+) is frozen, thaw it in the fridge tonight\.$/, (_, x) => `Tomorrow's ${x}: if it's frozen, thaw it in the fridge tonight.`), done: isPrepped(m), kind: kind(DISHES[m.dish]) }; }).sort((x, y) => x.kind - y.kind);
  }
  const prep = () => { const l = preps(); return l.find(x => !x.done) || l[0] || null; };
  const setPrep = (key, on) => { const o = Object.fromEntries(Object.entries(map(Store.state().prepDone)).filter(([k]) => k.slice(0, 10) >= today())); if (on) o[key] = true; else delete o[key]; Store.patch({ prepDone: o }); };

  /* ---------- Words ---------- */
  const goalText = () => {
    const g = { save_money: 'save money', order_out_less: 'order out less', eat_healthier: 'eat healthier', save_time: 'save time', learn_to_cook: 'learn to cook', waste_less_food: 'waste less food' };
    return andList((Store.answer(1) || []).map(x => g[x]).filter(Boolean));
  };
  const allergyList = () => { const v = Store.answer(8) || {}, l = (v.items || []).filter(x => x !== 'none' && x !== 'others'); if ((v.otherText || '').trim()) l.push(v.otherText.trim()); return l; };
  /* On leaving Question 8 with Others off: the words typed there go too. True when something was cleared. Until then they count as an allergy. */
  const tidyAllergies = () => { const v = Store.answer(8); if (!v || !v.otherText || (v.items || []).includes('others')) return false; Store.setAnswer(8, { ...v, otherText: '' }); return true; };
  const allergyWords = () => andList(allergyList().map(x => soft(x.replace('_', ' '))));          /* safe to put in HTML */
  const storeText = () => { const n = { instamart: 'Instamart', zepto: 'Zepto', blinkit: 'Blinkit', bigbasket: 'BigBasket', local_market: 'your local market' }; return (Store.answer(2) || []).map(x => n[x] || x).join(' or ').replace(/( or )(?=.* or )/g, ', '); };
  const NAMES = ['instamart', 'zepto', 'blinkit', 'bigbasket'];                /* shop names keep their capitals */
  const pick = (v, n) => (v || []).map((x, i) => i && n[x] && !NAMES.includes(x) ? lowerFirst(n[x]) : n[x] || x).join(', ');
  const CUISINE = { karnataka: 'Karnataka', tamil: 'Tamil', andhra: 'Andhra & Telangana', kerala: 'Kerala & coastal', north: 'North Indian', punjabi: 'Punjabi', maharashtra: 'Maharashtrian', gujarati: 'Gujarati & Rajasthani', bengali: 'Bengali & eastern', mix: 'A bit of everything',
    indo_chinese: 'Indo-Chinese', tibetan: 'Momos & Tibetan', italian: 'Italian & pizza', american: 'Burgers & American', mexican: 'Mexican', japanese: 'Japanese & Korean', thai: 'Thai & Asian curries', middle_eastern: 'Middle Eastern', continental: 'Continental' };
  const KITCHEN = { gas: 'Gas stove', induction: 'Induction', cooker: 'Pressure cooker', mixer: 'Mixer grinder', wet_grinder: 'Wet grinder', microwave: 'Microwave', oven: 'Oven or OTG', air_fryer: 'Air fryer', rice_cooker: 'Rice cooker', idli_steamer: 'Idli steamer' };
  /* True when nothing picked on Question 10 is from an Indian kitchen: our recipes can't follow it yet */
  const notIndian = v => (v || []).length > 0 && !v.some(x => Object.keys(CUISINE).indexOf(x) > -1 && Object.keys(CUISINE).indexOf(x) < 10);
  /* Every answer in plain words: ANSWER[n] = [label, value => text] */
  const ANSWER = {
    1: ['Goals', v => pick(v, { save_money: 'Save money', order_out_less: 'Order out less', eat_healthier: 'Eat healthier', save_time: 'Save time', learn_to_cook: 'Learn to cook', waste_less_food: 'Waste less food' })],
    2: ['Where you shop', v => pick(v, { instamart: 'Instamart', zepto: 'Zepto', blinkit: 'Blinkit', bigbasket: 'BigBasket', local_market: 'Local shop or market' })],
    3: ['Cooking for', v => v === '1' ? '1 person' : v + ' people'],
    4: ['Meals', v => pick(v, { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snacks', dinner: 'Dinner' })],
    5: ['Cooking days', v => cap(dayText(v, true))],
    6: ['What you eat', v => ({ vegan: 'Vegan', veg: 'Veg', egg: 'Eggetarian', non_veg: 'Non-veg' }[v])],
    7: ['Veg-only days', v => v.none ? 'No veg-only days' : cap(dayText(v.days, true))],
    8: ['Allergies', () => allergyList().map(x => cap(x.replace('_', ' '))).join(', ') || 'None'],
    9: ["Don't like", v => v.length ? v.join(', ') : 'Nothing listed'],
    10: ['Eat every week', v => v.map(x => CUISINE[x] || x).join(', ')],
    11: ['Food vibe', v => pick(v, { quick: 'Quick', one_pot: 'One pot', cook_once_eat_twice: 'Cook once, eat twice', ghar_jaisa: 'Ghar jaisa', light: 'Light', restaurant_style: 'Restaurant style' })],
    12: ['In your kitchen', v => pick(v, KITCHEN)],
    13: ['Already at home', v => v.length ? pick(v, { rice: 'Rice', atta: 'Atta', dal: 'Dal', oil: 'Oil', masalas: 'Masalas' }) : 'Nothing listed'],
    14: ['Calorie target', v => v.mode !== 'custom' ? 'Keep it simple' : [v.calories ? Number(v.calories).toLocaleString('en-IN') + ' kcal a day' : 'No daily number', v.split && `protein ${v.split.protein}%, carbs ${v.split.carbs}%, fat ${v.split.fat}%`].filter(Boolean).join(', ')],
    15: ['Weekly budget', v => '₹' + Number(v).toLocaleString('en-IN')]
  };
  const answerText = n => { const v = Store.answer(n); try { return Store.answered(n) && v !== undefined ? ANSWER[n][1](v) || '' : ''; } catch { return ''; } };
  /* Which answer rows to show: no veg-only days for people who are always veg */
  const answerRows = (from, to) => Object.keys(ANSWER).map(Number).filter(n => n >= from && n <= to && (n !== 7 || Store.needsQ7())).map(n => ({ n, label: ANSWER[n][0], text: answerText(n) }));

  /* ---------- Changes, each with a way back ---------- */
  const repaint = () => { const el = App.live(); el && el.repaint ? el.repaint() : App.redraw(); };
  const setIn = (key, slot, v) => { const o = { ...(Store.state()[key] || {}) }; if (v === undefined) delete o[slot]; else o[slot] = v; Store.patch({ [key]: o }); };
  /* Do something to the saved state, repaint, and offer Undo, which takes back only that change */
  function change(said, act) { const was = Store.all(); act(); settle(); closeSheet(true); repaint(); offerUndo(said, was); }
  /* was: Store.all() from before the change. Call it once the change is on the screen. */
  function offerUndo(said, was, { ms, then = repaint } = {}) {
    const after = Store.all(); toast(said, { label: 'Undo', run() { Store.takeBack(was, after); then(); tickNow(); toast('Back as it was.', null, 2500); } }, ms);
  }
  const swap = (slot, id) => change('Swapped. Your grocery list is updated.', () => { setIn('swaps', slot, id); setIn('mine', slot, true); });
  /* Move a meal. When that day already has the same meal and both fit, the two change places. */
  function move(slot, day) { return shift(slot, day, movesFor(slot), 'moved', o => Store.patch(o), Store.state()); }
  function shift(slot, day, rows, key, patch, from) {
    const to = rows.find(x => x.day === day); if (!to || to.here || to.blocked) return false;
    if (to.late) { toast('Too late for leftovers.'); return false; }
    const m = rows.find(x => x.here), at = d => to.next ? 'next ' + DAYNAME[d] : d === todayId() ? 'today' : DAYNAME[d], moved = { ...map(from[key]), [slot]: day }; if (to.swapSlot) moved[to.swapSlot] = m.day;
    change(to.swapSlot ? `Moved to ${at(day)}. ${to.swapWith} is on ${at(m.day)} now.`.replace(/ is on today/, ' is today') : `Moved to ${at(day)}.`, () => patch({ [key]: moved })); return true;
  }
  const skip = slot => change('Skipped. Your grocery list is updated.', () => setIn('skipped', slot, true));
  const unskip = slot => change('Back on your week.', () => setIn('skipped', slot, undefined));
  const clearLate = () => { const l = load().late; change(`${count(l.length, 'meal')} cleared.`, () => l.forEach(m => setIn('skipped', m.slot, true))); };
  const nameDish = (slot, text) => { setIn('ownDish', slot, text.trim().slice(0, 60) || undefined); };
  /* Days a meal can move to: [{ day, date, away, here, blocked (this dish has meat, fish or egg and the day is veg-only), late (a second serving
     would be too old by then), swapWith (name of the meal that would come to this one's day instead, or ''), swapSlot, meals }]. what: 'next' for the saved next week. */
  function movesFor(slot, what) {
    const n = what === 'next', w = n ? nextWeek() : load(), m = w && w.meals.find(x => x.slot === slot), d = m && DISHES[m.dish], meaty = d && !['vegan', 'veg'].includes(d.diet); if (!m) return [];
    const a = n ? nextAnswers(upcoming()) : w.a, s = n ? nextState(upcoming()) : w.s, f = m.again && w.meals.find(x => x.slot === m.again), last = f && addDays(f.done && map(s.cookedOn)[f.slot] || f.date, 1);
    const dry = (x, away) => away !== 0 || !x.dish || !/^Soak/.test(DISHES[x.dish].prep || '') || isPrepped(x);      /* nothing that still needs a night's soak lands on today */
    const dishes = moved => Object.fromEntries(Plan.build(a, { ...s, moved }).days.flatMap(x => x.meals.map(k => [k.slot, x.day + k.dish])));
    return w.days.filter(x => x.away >= 0).map(x => {
      const here = x.day === m.day, blocked = !!(meaty && x.veg), late = !!last && x.date > last, there = x.meals.filter(k => k.meal === m.meal && !k.done && k !== m), k = there[0];
      let ok = !here && !blocked && !late && !m.late && !m.done && there.length === 1 && !k.again && !k.late && dry(m, x.away) && dry(k, m.away);
      if (ok && !w.held) { const now = map(s.moved), then = dishes({ ...now, [slot]: x.day, [k.slot]: m.day }), was = dishes(now); ok = Object.keys(was).every(z => z === slot ? then[z] === x.day + m.dish : z === k.slot ? then[z] === m.day + k.dish : then[z] === was[z]); }
      return { ...x, here, blocked, late, next: n, swapWith: ok ? nameOf(k) : '', swapSlot: ok ? k.slot : '', meals: x.meals.filter(k => k !== m) };
    });
  }
  function markCooked(slot) {
    const m = bySlot(slot), s = Store.state(); if (!m || m.done) return;
    const x = session(slot), two = doubleFor(m), rest = Object.fromEntries(Object.entries(map(s.undoSession)).filter(([k]) => k !== slot));
    /* The place in the recipe is kept, so "Not cooked yet" can bring it back: running timers wait with the time they had left */
    if (x) rest[slot] = { ...x, at: Date.now(), timers: Object.fromEntries(Object.entries(x.timers).filter(([, t]) => !t.over && secsLeft(t) > 0).map(([i, t]) => [i, { total: t.total, left: secsLeft(t) }])) };
    Store.patch({ cooked: { ...(s.cooked || {}), [slot]: true }, cookedAs: { ...(s.cookedAs || {}), [slot]: m.dish }, cookedOn: { ...map(s.cookedOn), [slot]: today() }, batch: { ...map(s.batch), [slot]: two ? two.slot : '' }, undoSession: rest, mealsEver: (s.mealsEver || 0) + 1, lastCooked: today(), lastDone: slot });
    endSession(slot);
  }
  /* Returns { step } when there was a cooking session to go back to */
  function uncook(slot) {
    const old = map(map(Store.state().undoSession)[slot]); let back = null;
    change('Back on your list to cook.', () => {
      ['cooked', 'cookedAs', 'cookedOn', 'batch', 'undoSession'].forEach(k => { const o = { ...map(Store.state()[k]) }; delete o[slot]; Store.patch({ [k]: o }); });
      const s = Store.state(), m = bySlot(slot); Store.patch({ mealsEver: Math.max(0, (s.mealsEver || 1) - 1), lastCooked: s.lastCooked === today() && !Object.values(map(s.cookedOn)).includes(today()) ? null : s.lastCooked, ...(s.lastDone === slot ? { lastDone: null } : {}) });
      if (m && old.dish && old.dish === m.dish && Date.now() - old.at < STALE) { setSession(slot, { dish: old.dish, step: old.step || 0, begun: !!old.begun, timers: map(old.timers), ...(old.got ? { got: old.got } : {}) }); back = { step: old.step || 0 }; }
    });
    tickNow(); return back;
  }
  /* verdict('yes'|'no'|undefined): make it again, leave it out, or no opinion */
  const verdict = (id, v) => { const s = Store.state(), out = l => (l || []).filter(x => x !== id); Store.patch({ kept: v === 'yes' ? [...out(s.kept), id] : out(s.kept), dropped: v === 'no' ? [...out(s.dropped), id] : out(s.dropped) }); };

  /* ---------- What an edited answer did to the week ---------- */
  const dishesNow = () => { const w = load(); return w.none || w.held ? null : Object.fromEntries(w.meals.map(m => [m.slot, m.dish])); };
  const shot = () => ({ saved: Store.all(), dishes: dishesNow(), held: Plan.held(Store.answers()), answers: JSON.stringify(Store.answers()) });
  function changed(was) {
    if (JSON.stringify(Store.answers()) === was.answers) return '';
    const now = dishesNow(), held = Plan.held(Store.answers());
    if (was.held !== undefined && was.held !== held && Store.complete()) return held ? 'Saved. Our dishes are off your week.' : 'Saved. Your dishes are back.';
    if (!was.dishes || !now) return 'Saved.';
    const old = Object.keys(was.dishes), more = Object.keys(now).filter(k => !old.includes(k)).length, gone = old.filter(k => !(k in now)).length, n = old.filter(k => k in now && was.dishes[k] !== now[k]).length;
    const said = [more && count(more, 'meal') + ' added', gone && count(gone, 'meal') + ' fewer this week', n && count(n, 'dish', 'dishes') + ' changed'].filter(Boolean).join(', ');
    return said ? `Saved. ${said}.` : JSON.parse(was.answers).q3 !== Store.answer(3) ? `Saved. Same dishes, with amounts for ${people()}.` : 'Saved. Your dishes stay the same.';
  }

  /* ---------- Cooking: one session per meal, so two dishes can be on at once ----------
     sessions: { slot: { dish, step, timers: { stepIndex: { total, end } | { total, left } | { total, over:true } }, got: { item: true } } } */
  const sessions = () => {
    const s = Store.state();
    if (s.cooking && s.cooking.slot) { const c = s.cooking; Store.patch({ cooking: null, ...(DISHES[c.dish] && !Plan.held(answers()) ? { swaps: { ...(s.swaps || {}), [c.slot]: c.dish } } : {}), sessions: { ...(s.sessions || {}), [c.slot]: { dish: c.dish, step: c.step || 0, timers: c.timers || {} } } }); return Store.state().sessions; }
    return s.sessions || {};
  };
  /* Not offered any more: left alone for 12 hours with no timer running, or from a week that is over. One saved before times were kept starts counting now. */
  const STALE = 12 * 36e5;
  const session = slot => {
    const x = sessions()[slot]; if (!x) return null; const w = load(), m = w.meals.find(k => k.slot === slot); if (!m || m.done || w.over || m.dish !== x.dish) return null;
    if (!(x.at > 0)) { Store.patch({ sessions: { ...sessions(), [slot]: { ...x, at: Date.now() } } }); return x; }
    return Date.now() - x.at < STALE || Object.values(x.timers).some(t => t.end > Date.now()) ? x : null;
  };
  const live = () => Object.keys(sessions()).filter(session).map(slot => ({ slot, ...session(slot), m: bySlot(slot) }));
  const setSession = (slot, o) => { const all = { ...sessions() }; if (o === null) delete all[slot]; else all[slot] = { step: 0, timers: {}, ...(all[slot] || {}), ...o, at: Date.now() }; Store.patch({ sessions: all }); };
  const startSession = slot => { const m = bySlot(slot); if (m && !session(slot)) { setSession(slot, null); setSession(slot, { dish: m.dish, step: 0, timers: {} }); } return session(slot); };
  const endSession = slot => { setSession(slot, null); tickNow(); };
  const setTimer = (slot, i, t) => { const s = session(slot); if (!s) return; const ts = { ...s.timers }; if (t) ts[i] = t; else delete ts[i]; setSession(slot, { timers: ts }); tickNow(); };
  const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const secsLeft = t => t.over ? 0 : t.end ? Math.max(0, Math.ceil((t.end - Date.now()) / 1000)) : t.left;
  const timer = {
    start(slot, i, min) { sound.unlock(); setTimer(slot, i, { total: min * 60, end: Date.now() + min * 60000 }); },
    pause(slot, i) { const t = (session(slot) || { timers: {} }).timers[i]; if (!t || t.over) return; setTimer(slot, i, { total: t.total, left: secsLeft(t) }); },
    resume(slot, i) { sound.unlock(); const t = (session(slot) || { timers: {} }).timers[i]; if (!t || !(t.left >= 0)) return; setTimer(slot, i, { total: t.total, end: Date.now() + t.left * 1000 }); },
    clear(slot, i) { setTimer(slot, i, null); }
  };
  /* A soft two-note chime, made in the browser. Phones only allow sound after a tap, so Start timer unlocks it. */
  const sound = (() => {
    let ctx = null, rings = 0, wait = 0;
    const note = (f, at) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.25, at + .02); g.gain.exponentialRampToValueAtTime(.001, at + .9); o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + 1); };
    const API = {
      get muted() { return !!Store.state().mute; }, set muted(v) { Store.patch({ mute: !!v }); if (v) API.stop(); },
      unlock() { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume && ctx.resume().catch(() => {}); } catch {} },
      play() { if (API.muted || !ctx || ctx.state !== 'running') return; try { note(784, ctx.currentTime); note(1047, ctx.currentTime + .28); } catch {} },
      ring() { clearTimeout(wait); if (!rings) rings = 1; API.play(); buzz([180, 90, 180]); if (rings++ < 20) wait = setTimeout(API.ring, 6000); },     /* for up to two minutes */
      stop() { clearTimeout(wait); rings = 0; }
    };
    return API;
  })();
  /* Timers are kept as end times, so a refresh or a visit to another screen doesn't stop them.
     Every quarter second: [data-clock="slot|step"] texts are updated, finished timers ring, and listeners hear about it. */
  let ticking = 0, ringing = false; const onTimer = [];
  function tickNow() {
    clearTimeout(ticking); let run = false, over = false, done = null;
    live().forEach(({ slot, timers }) => Object.entries(timers).forEach(([i, t]) => {
      if (t.end && Date.now() >= t.end) { const ts = { ...session(slot).timers, [i]: { total: t.total, over: true } }; setSession(slot, { timers: ts }); done = { slot, i: +i }; over = true; return; }
      if (t.over) { over = true; return; }
      if (t.end) { run = true; $$(`[data-clock="${slot}|${i}"]`).forEach(x => { const c = clock(secsLeft(t)); if (x.textContent !== c) x.textContent = c; }); }
    }));
    if (over && !ringing) { ringing = true; sound.stop(); sound.ring(); } else if (!over && ringing) { ringing = false; sound.stop(); }
    if (done) { const m = bySlot(done.slot); say(`Time's up. ${nameOf(m)}, step ${done.i + 1}.`); if (ringing) { sound.stop(); sound.ring(); } onTimer.forEach(f => f(done)); }
    paintBar(); if (run) ticking = setTimeout(tickNow, 250);
  }
  /* The cooking bar, on every screen with navigation: carry on where you were, live clocks, and time's up until dismissed */
  let barWas = '';
  function paintBar() {
    const bar = $('#bar'), d = App.screens[App.current] || {}, l = live(), show = App.current !== 'cook' && d.tab && l.length;
    const html = !show ? '' : l.map(({ slot, step, begun, timers, m }) => {
      const up = Object.entries(timers).find(([, t]) => t.over), run = Object.entries(timers).filter(([, t]) => t.end).sort((x, y) => x[1].end - y[1].end)[0];
      if (App.current === 'week' && !up && !run && (load().next || {}).slot === slot) return '';           /* the poster already says Carry on */
      return `<div class="overbar${up ? ' up' : ''}"><button class="cookbar" data-carry="${slot}" ${up ? `data-step="${up[0]}"` : ''}>${icon(up ? 'timer' : 'pot', 26)}<span><b>${up ? "Time's up" : begun || step ? 'Carry on, step ' + (step + 1) : 'Carry on'}</b>${esc(nameOf(m))}${up ? ', step ' + (+up[0] + 1) : ''}</span>${run ? `<time data-clock="${slot}|${run[0]}">${clock(secsLeft(run[1]))}</time>` : ''}${icon('next', 26)}</button>${up ? `<button class="pill" data-hush="${slot}|${up[0]}">Stop</button>` : ''}</div>`;
    }).join('');
    const key = html.replace(/>\d+:\d\d</g, '><'); if (key !== barWas) { bar.innerHTML = html; barWas = key; }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-carry],[data-hush]'); if (!b) return;
    if (b.dataset.hush) { const [slot, i] = b.dataset.hush.split('|'); return timer.clear(slot, i); }
    if (b.dataset.step) setSession(b.dataset.carry, { step: +b.dataset.step }); App.go('cook', { slot: b.dataset.carry });
  });
  App.onShow(() => tickNow());

  /* ---------- Groceries ----------
     list() -> { none, held, groups:[{ name, items }], buy, bag, home, own, left, total }. list('next') is the same for the saved next week, with next: true;
     with nothing saved it is empty. Its ticks are its own, and go along when that week starts.
     An item: { key, item, qty, days, home, on (ticked or at home), own, next }. buy: still to get; bag: ticked; home: already at home; */
  function list(what) {
    const n = what === 'next', w = n ? nextWeek() : load(), s = Store.state(), o = n ? map(s.upcoming) : s; if (n && !w) return { none: load().none, held: false, over: false, next: true, groups: [], own: [], buy: [], bag: [], home: [], left: 0, total: 0 };
    const gone = map(o.gone), ticks = map(o.ticks), got = map(o.got);
    const on = i => { const t = ticks[i.key], had = got[i.key]; if (t === undefined) return !!i.home; return !!t && !(had && i.need > had.need && i.qty !== had.qty); };   /* the week now needs more than was ticked off */
    /* Only meals still to be cooked need food: not the cooked, the skipped, the ready second servings or the ones that got too old */
    const need = new Set((w.left || []).filter(m => !m.made).map(m => m.slot)), a = n ? nextAnswers(o) : answers(), st = n ? nextState(o) : s, off = {};
    if (!w.none && !w.held) Plan.build(a, st).days.forEach(d => d.meals.forEach(m => { if (!need.has(m.slot)) off[m.slot] = true; }));
    const groups = w.none || w.held ? [] : Plan.groceries(a, { ...st, skipped: off }).map(g => ({ name: g.name, items: g.items.filter(i => !gone[i.key]).map(i => ({ ...i, on: on(i), next: n })) })).filter(g => g.items.length);
    /* Their own items are one list. What was bought this week is left out of next week's. */
    const own = (s.own || []).filter(x => !n || !map(s.ticks)[x.id] || ticks[x.id]).map(x => ({ key: x.id, item: x.text, qty: '', days: [], own: true, on: !!ticks[x.id], next: n }));
    const all = [...groups.flatMap(g => g.items), ...own], home = all.filter(i => i.home && i.on), buy = all.filter(i => !i.on), bag = all.filter(i => i.on && !i.home);
    return { none: w.none, held: w.held, over: !!w.over, next: n, groups, own, buy, bag, home, left: buy.length, total: buy.length + bag.length };
  }
  /* An item knows which list it is on (next), so the same calls work for both */
  const setNext = (key, slot, v) => { const u = map(Store.state().upcoming), o = { ...map(u[key]) }; if (v === undefined) delete o[slot]; else o[slot] = v; Store.patch({ upcoming: { ...u, [key]: o } }); };
  const tickItem = (i, v) => { const put = i.next ? setNext : setIn; put('ticks', i.key, v); put('got', i.key, v && !i.home && !i.own ? { need: i.need, qty: i.qty } : undefined); if (i.next && i.own) setIn('ticks', i.key, v || undefined); };
  const addItem = text => { const t = text.trim().replace(/\s+/g, ' ').slice(0, 60); if (!t) return false; const s = Store.state(); Store.patch({ own: [...(s.own || []), { id: 'own_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: t }] }); return true; };
  const removeItem = i => change(`${i.item} removed.`, () => i.own ? Store.patch({ own: (Store.state().own || []).filter(o => o.id !== i.key) }) : (i.next ? setNext : setIn)('gone', i.key, true));
  const listText = what => { const l = list(what), by = {}; l.groups.forEach(g => { const x = g.items.filter(i => !i.on); if (x.length) by[g.name === 'Already at home' ? 'Run out at home' : g.name] = x; }); const o = l.own.filter(i => !i.on); if (o.length) by['Your own items'] = o;
    return Object.entries(by).map(([n, x]) => n + '\n' + x.map(i => '- ' + i.item + (i.qty ? ', ' + i.qty : '')).join('\n')).join('\n\n'); };

  /* ---------- A new week ----------
     newWeek({ days, guests, quick, tight, from }): starts now, or from a date.
     planNext(opts) builds the week after this one and saves it in upcoming: { ...opts, from, sig, swaps, pairs, mine, moved, ticks, got, gone }.
     When its first day comes, load() starts it as it was saved, ticks included. Only a changed food answer or day picks its dishes again. */
  const isDate = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !!Date.parse(v);
  const upcoming = () => { const u = Store.state().upcoming; return u && isDate(u.from) ? u : null; };
  const sameDays = d => !Array.isArray(d) || !d.length || sortDays(d).join() === sortDays(Store.answer(5)).join();
  const nextAnswers = u => { const a = { ...Store.answers() }; if (!sameDays(u.days)) a.q5 = sortDays(u.days); if (a.q3) a.q3 = String((parseInt(a.q3, 10) || 1) + (+u.guests || 0)); return a; };
  const nextState = u => { const s = Store.state(); return { weekFrom: u.from, swaps: map(u.swaps), pairs: u.pairs, moved: map(u.moved), kept: s.kept, dropped: s.dropped }; };
  const nextSig = u => { const a = nextAnswers(u); return foodKey(a) + slotKey(a); };
  /* The dishes of the saved week. What the person swapped in stays. */
  function fillNext(u, last) {
    const mine = map(u.mine), swaps = Object.fromEntries(Object.entries(map(u.swaps)).filter(([k]) => mine[k])), a = nextAnswers(u);
    const out = { ...u, swaps, pairs: null, sig: nextSig(u) }; return Plan.held(a) ? out : { ...out, ...mixed(a, nextState(out), last, out) };
  }
  const dishesOf = w => Object.fromEntries(w.meals.filter(m => m.dish).map(m => [m.slot, m.dish]));
  function newWeek(o = {}) {
    let { days, guests = 0, quick, tight, from } = o;
    const w = load(), s = Store.state(), last = dishesOf(w), saved = o.sig || o.swaps, missed = !!from && daysBetween(from, today()) >= 7;
    if (missed) from = today();                              /* a saved week nobody opened begins today instead of being over already */
    const u = saved ? (o.sig === nextSig(o) && !missed ? o : fillNext({ ...o, from }, last)) : {}, ticks = map(u.ticks);
    Store.patch({ cooked: {}, cookedAs: {}, cookedOn: {}, batch: {}, undoSession: {}, expiredSeen: {}, ticks, got: map(u.got), gone: map(u.gone), swaps: {}, pairs: null, mine: map(u.mine), ownDish: {}, lastWeek: last, moved: map(u.moved), skipped: {}, auto: {}, sessions: {}, cooking: null, lastDone: null, upcoming: null,
      own: (s.own || []).filter(x => !map(s.ticks)[x.id] || ticks[x.id]), weeksEver: (s.weeksEver || 0) + (w.done.length ? 1 : 0),
      weekOnly: { usual: usualKey(), days: sameDays(days) ? null : sortDays(days), guests: +guests || 0, quick: !!quick, tight: !!tight } });
    startWeek(from || (s.lastCooked === today() ? addDays(today(), 1) : today()));
    const a = answers(); Store.patch({ madeFor: foodKey(a), daysFor: slotKey(a) });
    if (u.swaps) Store.patch({ swaps: u.swaps, pairs: u.pairs || null }); else mixWeek(last);
  }
  const nextStart = () => { const f = addDays(Store.state().weekFrom || today(), 7); return f < today() ? today() : f; };        /* the day after this week ends */
  function planNext({ days, guests = 0, quick, tight } = {}) {
    const u = { days: sameDays(days) ? null : sortDays(days), guests: +guests || 0, quick: !!quick, tight: !!tight, from: nextStart() }, had = upcoming(), w = load();
    Store.patch({ upcoming: fillNext(had ? { ...u, mine: had.mine, swaps: had.swaps, ticks: had.ticks, got: had.got, gone: had.gone } : u, dishesOf(w)) });
  }
  const cancelNext = () => change('Next week is not planned yet.', () => Store.patch({ upcoming: null }));
  /* The saved next week, or null: { from, held, short, meals, days, left, total, many, people, opts } in the same shapes as load() */
  function nextWeek() {
    const w = load(); let u = upcoming(); if (w.none || !u) return null;
    if (u.sig !== nextSig(u)) { u = fillNext(u, dishesOf(w)); Store.patch({ upcoming: u }); }      /* an answer changed since it was saved */
    const plan = Plan.build(nextAnswers(u), nextState(u)), gone = daysBetween(u.from, today()), start = dayOf(u.from);
    const meals = plan.days.flatMap(d => d.meals.map(m => { const i = (DAYS.indexOf(d.day) - start + 7) % 7; return { ...m, day: d.day, veg: d.veg, away: i - gone, date: addDays(u.from, i), done: false, late: false, made: false, own: '' }; })).sort(inOrder);
    return { from: u.from, held: !!plan.held, short: !!plan.short, meals, left: meals, done: [], late: [], skipped: [], expired: [], total: meals.length, next: null, over: false, days: daysFrom(u.from, meals, gone), many: new Set(meals.map(m => m.meal)).size > 1,
      people: parseInt(nextAnswers(u).q3, 10) || 1, opts: { days: u.days || null, guests: u.guests || 0, quick: !!u.quick, tight: !!u.tight } };
  }
  const nextSwap = (slot, id) => change("Swapped. Next week's list is updated.", () => { nextWeek(); setNext('swaps', slot, id); setNext('mine', slot, true); });
  const nextMove = (slot, day) => shift(slot, day, movesFor(slot, 'next'), 'moved', o => Store.patch({ upcoming: { ...upcoming(), ...o } }), upcoming() || {});

  addEventListener('load', () => setTimeout(tickNow, 300));
  /* A page left open moves on by itself: past midnight, and past the hour when today's lunch is no longer next. Never under someone's hands. */
  const moment = () => today() + MEALS.filter(m => new Date().getHours() >= CUT[m]);
  let drawnAt = moment();
  function moveOn() {
    if (document.hidden || drawnAt === moment()) return;
    if (sheetState || document.activeElement.matches('input,textarea') || !['week', 'dish', 'groceries', 'recap'].includes(App.current)) return;
    drawnAt = moment(); repaint();
  }
  App.onShow(() => { drawnAt = moment(); }); setInterval(moveOn, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tickNow(); moveOn(); } });
  sessions();                                  /* a dish being cooked in the first draft's data stays on its day */
  return { MEALS, CUT, count, lowerFirst, today, addDays, daysBetween, dateText, people, answers, load, bySlot, made, doubleFor, seenExpired, prep, preps, setPrep, nameOf, when, facts, factsHtml, prepText, reasonFor, swapsFor, movesFor,
    CUISINE, KITCHEN, notIndian, goalText, tidyAllergies, allergyWords, allergyList, storeText, ANSWER, answerText, answerRows, change, offerUndo, repaint, setIn, swap, move, skip, unskip, clearLate, nameDish, markCooked, uncook, verdict, shot, changed,
    session, live, startSession, setSession, endSession, timer, clock, secsLeft, sound, onTimer: f => onTimer.push(f), paintBar,
    list, tickItem, addItem, removeItem, listText, newWeek, planNext, cancelNext, nextWeek, nextSwap, nextMove, nextStart, thisWeekOnly };
})();
