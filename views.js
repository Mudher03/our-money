/* Views, forms, events. Each view returns an HTML string; charts draw after mount. */
'use strict';
const TABS = ['home', 'bills', 'spend', 'debts', 'income', 'ideas'];
const V = { tab: 'home', m: mk(today()), q: '', sel: null, more: 15 };
let pend = false, hold = 0, missed = false, pressing = false;
/* Never redraw between press and release, or the tap would land on nothing */
addEventListener('pointerdown', () => pressing = true, true);
['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => setTimeout(() => { pressing = false; if (missed) render(); }, 60), true));
function render(nav) {
  if (!S.ready) return; if (nav) return paint(true);
  if (pend) return; pend = true; setTimeout(() => { pend = false; paint(); }, Math.max(0, hold - Date.now()));
}
const typing = () => { const a = document.activeElement; return a && $('#view').contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName); };
function paint(nav) {
  if (!S.ready) return; if (!nav && (Sheet.closing || pressing || typing())) { missed = true; return; } missed = false;
  const s = set(), v = $('#view'), fresh = !started() && S.mode !== 'example';
  document.documentElement.style.setProperty('--bold', PAINTS[s.bold] || PAINTS.Persimmon);
  $('#house').textContent = s.house || 'Our money'; $('#markblot').innerHTML = blot('mark');
  $('#tabs').hidden = fresh; $('#plus').hidden = fresh || V.tab === 'ideas'; $('#help').hidden = fresh || !!window.claude; $('.mark').disabled = fresh;
  note(S.mode === 'example' ? '<span>These are example numbers. Try anything, nothing is saved.</span><button class="link" data-act="leave">Start with ours</button>' : S.mode === 'local' && !fresh && S.signedOut ? '<span class="soft">Sign in to Claude to share this between you. For now it is saved in this browser only.</span>' : S.mode === 'local' && !fresh && !window.claude && backupDue() ? '<span>It has been a month since your last backup.</span><button class="link" data-act="save">Save one now</button>' : '');
  const before = nav ? null : new Map($$('[data-flip]', v).map(e => [e.dataset.flip, e.getBoundingClientRect()])), y = scrollY, focus = !nav && v.contains(document.activeElement) && (document.activeElement.dataset.key || document.activeElement.dataset.ref);
  v.innerHTML = fresh ? welcome() : { home, bills, spend, debts, income, ideas: ideasView }[V.tab]();
  v.classList.toggle('enter', !!nav); [...v.children].forEach((c, i) => c.style.setProperty('--i', i));
  $$('#tabs [data-tab]').forEach(b => b.dataset.tab === V.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  stroke(nav); charts(); liven(v);
  if (nav) scrollTo(0, 0); else {
    scrollTo(0, y); if (focus) $(`[data-key="${CSS.escape(focus)}"],[data-ref="${CSS.escape(focus)}"]`, v)?.focus({ preventScroll: true });
    if (!calm() && before.size) $$('[data-flip]', v).forEach(e => {
      const a = before.get(e.dataset.flip), b = e.getBoundingClientRect(); if (b.top > innerHeight + 200 || b.bottom < -200) return;
      if (!a) e.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
      else if (Math.abs(a.top - b.top) > 1 || Math.abs(a.left - b.left) > 1) e.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.22,1,.36,1)' });
    });
  }
}
document.addEventListener('focusout', e => { if (missed && $('#view').contains(e.target)) setTimeout(() => render(), 0); });
/* The brush stroke slides under the section you are in */
let sx, sw;
function stroke(nav) {
  const b = $('#tabs [aria-current]'), el = $('#stroke'); if (!b || !b.offsetWidth) return; if (!el.innerHTML) el.innerHTML = '<svg viewBox="0 0 100 10" preserveAspectRatio="none"><path fill="var(--bold)" d="M1 6.500C12 3.200 27 3.900 41 3.300 58 2.500 78 1.300 98 2.600 99.600 3.400 99.300 5 97.500 5.400 82 6 66 6.400 50 7.200 34 8 18 8.400 4 9.200 1.600 9.200.2 7.500 1 6.500Z"/></svg>';
  const x = b.offsetLeft + 8, w = b.offsetWidth - 16, put = () => { el.style.transform = `translateX(${sx.x}px)`; el.style.width = Math.max(4, sw.x) + 'px'; };
  if (!sx) { sx = { x }; sw = { x: w }; put(); sx = spring({ x, to: x, resp: .4, damp: .8, on: put0 => put() }); sw = spring({ x: w, to: w, resp: .34, on: put }); }
  else { sx.to(x); sw.to(w); }
}
addEventListener('resize', () => { stroke(); charts(); });
function go(tab) { if (!TABS.includes(tab)) tab = 'home'; V.tab = tab; V.q = ''; V.more = 15; paint(true); }
addEventListener('hashchange', () => { const t = location.hash.slice(1) || 'home'; if (t !== V.tab) go(t); });
const nav = t => { if (t === V.tab) return scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); V.tab = t; try { location.hash = t; } catch { } go(t); };

/* ---------- Shared bits ---------- */
const monthBar = () => `<div class="month"><button class="icon" data-act="month" data-v="-1" aria-label="Previous month"><svg class="ico" viewBox="0 0 24 24"><path d="M14 6l-6 6 6 6"/></svg></button><span>${mname(V.m, true)}</span><button class="icon" data-act="month" data-v="1" aria-label="Next month"><svg class="ico" viewBox="0 0 24 24"><path d="M10 6l6 6-6 6"/></svg></button></div>`;
const addBtn = (kind, label) => `<button class="link" data-act="add" data-kind="${kind}" data-key="add-${kind}">${label}</button>`;
const dueRow = o => `<li class="with" data-flip="${o.ref}">${tick(o.pay, `data-act="paid" data-ref="${o.ref}"`, `${o.b.name}, ${fd(o.d)}, paid`)}<button class="row press" data-act="edit" data-kind="${o.b.debt ? 'debts' : 'bills'}" data-id="${o.b.id}" data-key="r-${o.ref}"><span class="t"><b dir="auto">${esc(o.b.name)}</b><small>${o.pay ? 'Paid ' + fd(o.pay.d) : o.d < today() ? `<span class="bad">${-gap(today(), o.d)} day${gap(today(), o.d) === -1 ? '' : 's'} late</span>` : when(o.d)}${o.b.auto && !o.pay ? ', pays itself' : ''}</small></span><span class="num">${money(o.amount)}</span></button></li>`;
const bar = (k, pct, cls = '') => `<span class="bar ${cls}"><i data-w="${clamp(pct, 0, 100).toFixed(1)}" data-k="${esc(k)}"></i></span>`;

/* ---------- Welcome ---------- */
function welcome() {
  const s = set();
  return `<div class="welcome"><div><h1>Let’s put your money in one place</h1><p class="lede">Bills, spending, debts, income and ideas. Pick your currency and a colour. Both can change later.</p>
  <label class="field" style="max-width:320px"><span>Currency</span><select id="w-cur">${CURS.map(c => `<option value="${c}" ${c === s.cur ? 'selected' : ''}>${new Intl.DisplayNames('en', { type: 'currency' }).of(c)}</option>`).join('')}</select></label>
  <div class="field"><span>Colour</span>${dabs(s.bold)}</div>
  <div class="chips"><button class="pill" data-act="start">Start with our numbers</button><button class="pill quiet" data-act="example">Look at an example first</button></div></div>
  <div class="art" aria-hidden="true"><span class="blot" style="width:78%;aspect-ratio:1;left:14%;top:10%;animation:splash 1.2s var(--out)">${blot('hello7', { big: 1 })}</span><span class="blot" style="width:26%;aspect-ratio:1;left:0;top:2%;animation:splash 1.2s .15s var(--out) backwards">${blot('b', { color: 'var(--ink)', grain: 1 })}</span><span class="blot" style="width:34%;aspect-ratio:1;right:0;bottom:0;animation:splash 1.2s .25s var(--out) backwards">${blot('c2', { color: 'var(--stone)', grain: 1 })}</span></div></div>`;
}
const dabs = on => `<div class="dabs" role="radiogroup" aria-label="Colour">${Object.entries(PAINTS).map(([n, c]) => `<button type="button" class="dab" role="radio" aria-checked="${n === on}" data-act="dab" data-v="${n}" aria-label="${n}"><span class="blot">${blot(n, { color: c })}</span></button>`).join('')}</div>`;

/* ---------- Home ---------- */
function home() {
  const s = set(), M = month(V.m), now = V.m === mk(today()), has = M.income || M.spent || M.due, short = M.left < 0, on = s.home.filter(h => h.on && HOME[h.k]).map(h => h.k);
  const n = Math.abs(M.left), up = on.includes('next') ? coming() : '';
  const hero = has ? `<div class="hero"><div class="left"><span class="blot" aria-hidden="true" style="--s:${(M.income ? .34 + .66 * Math.sqrt(clamp(M.left / M.income, 0, 1)) : .3).toFixed(2)}">${blot('hero3', { big: 1 })}</span>${monthBar()}
    <p style="margin-top:14px">${M.income ? short ? 'Short by' : now ? 'Left to spend' : 'Left over' : 'Spent and due'}</p><h1 class="figure ${n >= 100000 ? 'long' : ''}" data-num="${M.income ? n : M.spent + M.due}" data-k="hero">${money(M.income ? n : M.spent + M.due, { round: 1 })}</h1>
    <p class="bal">${M.income ? `of ${money(M.income, { round: 1 })} in. ${money(M.spent, { round: 1 })} spent${M.due ? `, ${money(M.due, { round: 1 })} of bills to come` : ''}.` : 'Add what comes in to see what is left.'}</p>${M.income ? '' : `<p>${addBtn('streams', 'Add income')}</p>`}</div><div>${up}</div></div>`
    : `<div class="hero"><div class="left"><span class="blot" aria-hidden="true" style="--s:.95">${blot('hero3', { big: 1 })}</span>${now ? '' : monthBar()}<h1>${now ? 'Three things to begin' : 'Nothing in ' + mname(V.m, true)}</h1></div><div><ul class="rows">${[['streams', 'What comes in', 'Salary, rent, anything regular'], ['bills', 'What goes out', 'Rent, power, phone, subscriptions'], ['debts', 'What is owed', 'Cards, car, mortgage']].map(([k, t, d]) => `<li><button class="row press" data-act="add" data-kind="${k}" data-key="b-${k}"><span class="t"><b style="font-size:1.35rem">${t}</b><small>${d}</small></span>${list(k).length ? tickMark : '<svg class="ico" style="margin:0" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>'}</button></li>`).join('')}</ul></div></div>`;
  const parts = { trend: trendSec, where: whereSec, accounts: accountsSec, goals: goalsSec, review: reviewSec };
  return hero + on.filter(k => parts[k]).map(k => parts[k](M)).join('') + `<section><button class="link" data-act="arrange" data-key="arrange">Arrange this page</button></section>`;
}
const tickMark = '<span class="blot" style="width:30px;height:30px">' + blot('ok') + '</span>';
function coming() {
  const t = today(), m = mk(t), L = [...dues(addM(m, -1)).filter(o => !o.pay && gap(o.d, t) < 32), ...dues(m), ...dues(addM(m, 1))].filter(o => !o.pay || Date.now() < hold).slice(0, 5);
  return `<div class="head"><h2>Coming up</h2>${addBtn('bills', 'Add a bill')}</div>${L.length ? `<ul class="rows">${L.map(dueRow).join('')}</ul>` : '<p class="soft">No bills yet. Add one and it shows up here before it is due.</p>'}`;
}
const six = () => Array.from({ length: 6 }, (_, i) => { const m = addM(V.m, i - 5), M = month(m); return { m, i: M.got, o: M.spent - M.saved }; });
function trendSec() {
  const D = six().filter((d, i, a) => a.slice(0, i + 1).some(x => x.i || x.o)), cur = D.at(-1);
  if (D.length < 2) return `<section><h2>In and out</h2><p class="lede">After two months of numbers, this shows money in against money out: green when there was some left, red when there was not.</p></section>`;
  const good = D.filter(d => d.i >= d.o).length;
  return `<section><h2>${good === D.length ? 'More came in than went out every month' : `More came in than went out in ${good} of ${D.length} months`}</h2><div class="chart" id="trend" style="margin-top:20px"></div>
  <table class="vh"><caption>Money in and out by month</caption><tr><th>Month</th><th>In</th><th>Out</th></tr>${D.map(d => `<tr><td>${mname(d.m, true)}</td><td>${money(d.i)}</td><td>${money(d.o)}</td></tr>`).join('')}</table></section>`;
}
const slices = M => { let a = Object.entries(M.by).filter(x => x[1] > 0).map(([id, v]) => ({ id, n: cat(id).n, v })).sort((x, y) => y.v - x.v); if (a.length > 8) a = [...a.slice(0, 7), { id: '_rest', n: 'Everything else', v: sum(a.slice(7), x => x.v) }]; return a; };
function whereSec(M) {
  const a = slices(M), T = sum(a, x => x.v), f = leaks().fees, feeT = sum(f, x => x.a);
  if (!a.length) return `<section><div class="head"><h2>Where it went</h2>${addBtn('tx', 'Add spending')}</div><p class="soft">Nothing logged for ${mname(V.m, true)} yet.</p></section>`;
  if (!a.some(x => x.id === V.sel)) V.sel = a[0].id;
  let at = 0; const g = a.length > 1 ? 1.1 : 0;
  const arcs = a.map(x => { const p = x.v / T * 360, s0 = at + g, s1 = Math.max(s0 + .6, at + p - g); at += p; const P = d => { const r = (d - 90) * Math.PI / 180; return `${(100 + 82 * Math.cos(r)).toFixed(2)} ${(100 + 82 * Math.sin(r)).toFixed(2)}`; }; return `<path data-act="slice" data-v="${x.id}" d="M${P(s0)}A82 82 0 ${s1 - s0 > 180 ? 1 : 0} 1 ${P(Math.min(s1, s0 + 359.9))}"/>`; }).join('');
  return `<section><div class="head"><h2>Where it went</h2>${addBtn('tx', 'Add spending')}</div><div class="two" style="align-items:center"><div class="donut" id="donut"><div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true">${arcs}</svg><div class="mid"></div></div><div class="keys">${a.map(x => `<button data-act="slice" data-v="${x.id}"><span dir="auto">${esc(x.n)}</span><span class="num">${money(x.v, { round: 1 })}</span></button>`).join('')}</div></div>
  <div><h3>${feeT ? `${money(feeT)} went to fees in the last 90 days` : 'No fees found in the last 90 days'}</h3><p class="soft" style="margin-top:4px">${feeT ? 'Banks often refund a first late or overdraft fee when you call and ask.' : 'Bank, late and overdraft charges will be picked out here.'}</p>${feeT ? `<ul class="rows" style="margin-top:8px">${f.slice(0, 4).map(x => `<li class="row"><span class="t"><b>${esc(x.n)}</b><small>${fd(x.d)}</small></span><span class="num">${money(x.a)}</span></li>`).join('')}</ul>` : ''}</div></div></section>`;
}
function pickSlice(id) {
  V.sel = id; const d = $('#donut'); if (!d) return; const a = slices(month(V.m)), T = sum(a, x => x.v), x = a.find(z => z.id === id); if (!x) return;
  $$('[data-v]', d).forEach(e => e.classList.toggle('on', e.dataset.v === id)); $$('.keys button', d).forEach(e => e.setAttribute('aria-pressed', e.dataset.v === id));
  $('.mid', d).innerHTML = `<b>${Math.round(x.v / T * 100)}%</b><small dir="auto">${esc(x.n)}</small>`;
}
const OWN = { checking: 'Checking', savings: 'Savings', cash: 'Cash', retire: '401(k) or pension', invest: 'Investments', crypto: 'Crypto', gold: 'Gold', prop: 'Property', other: 'Other' };
function accountsSec() {
  const A = list('accounts').sort((a, b) => b.bal - a.bal), D = owed().filter(d => d.bal > 0).sort((a, b) => b.bal - a.bal), own = sum(A, a => a.bal), owe = sum(D, d => d.bal);
  const row = (x, k, sub) => `<li data-flip="${x.id}"><button class="row press" data-act="edit" data-kind="${k}" data-id="${x.id}" data-key="a-${x.id}"><span class="t"><b dir="auto">${esc(x.name)}</b><small>${sub}</small></span><span class="num">${money(x.bal)}</span></button></li>`;
  return `<section><div class="head"><h2>${A.length || D.length ? `<span class="num" data-num="${own - owe}" data-k="net">${money(own - owe)}</span> after debts` : 'Accounts'}</h2>${addBtn('accounts', 'Add an account')}</div><div class="two"><div><h3>What you have${own ? ', ' + money(own, { round: 1 }) : ''}</h3>${A.length ? `<ul class="rows">${A.map(a => row(a, 'accounts', `${OWN[a.kind] || 'Other'}, updated ${when(a.upd || today()).toLowerCase().replace(/^\w{3} /, c => c[0].toUpperCase() + c.slice(1))}`)).join('')}</ul>` : '<p class="soft" style="margin-top:8px">Checking, savings, retirement, crypto, gold, property. Balances only, never account numbers.</p>'}</div>
  <div><h3>What you owe${owe ? ', ' + money(owe, { round: 1 }) : ''}</h3>${D.length ? `<ul class="rows">${D.map(d => row(d, 'debts', [d.cur !== set().cur && money(d.own.bal, { cur: d.cur }), rateText(d)].filter(Boolean).join(', '))).join('')}</ul>` : `<p class="soft" style="margin-top:8px">Cards, loans and the mortgage. ${addBtn('debts', 'Add a debt')}</p>`}</div></div></section>`;
}
function goalsSec() {
  const G = list('goals').sort((a, b) => a.at - b.at);
  return `<section><div class="head"><h2>Goals</h2>${addBtn('goals', 'Add a goal')}</div>${G.length ? `<ul class="rows">${G.map(g => { const f = goalForecast(g); return `<li class="with" data-flip="${g.id}"><button class="row press" data-act="edit" data-kind="goals" data-id="${g.id}" data-key="${g.id}" style="display:block;padding:14px 0"><span style="display:flex;justify-content:space-between;gap:12px;margin-bottom:8px"><b style="font-weight:500" dir="auto">${esc(g.name)}</b><span class="num">${money(g.saved)} <span class="soft">of ${money(g.target)}</span></span></span>${bar('g' + g.id, g.saved / g.target * 100, 'paint')}<small class="${f.late ? 'bad' : 'soft'}" style="display:block;margin-top:8px;font-size:.93rem">${f.txt}</small></button>${f.n === 0 ? '' : `<button class="chip" data-act="contrib" data-id="${g.id}" data-key="c-${g.id}">Add</button>`}</li>`; }).join('')}</ul>` : `<p class="soft">A common order: a small emergency fund first, then three to six months of expenses, then everything else.</p><div class="chips" style="margin-top:14px"><button class="chip" data-act="preset" data-v="1000|First emergency fund">First emergency fund</button><button class="chip" data-act="preset" data-v="${Math.round(3 * Math.max(month(addM(mk(today()), -1)).spent, month(mk(today())).spent)) || ''}|Three months of expenses">Three months of expenses</button></div>`}</section>`;
}
function reviewSec() {
  const s = set(), d = s.done[weekKey()] || [], left = s.review.filter(r => !d.includes(r)).length;
  return `<section><div class="head"><h2>${left ? '15 minutes, once a week' : 'This week’s review is done'}</h2><span class="soft">Starts over on Monday</span></div><ul class="rows">${s.review.map((r, i) => `<li class="with">${tick(d.includes(r), `data-act="review" data-n="${i}"`, r)}<span class="row" dir="auto" style="${d.includes(r) ? 'color:var(--soft)' : ''}">${esc(r)}</span></li>`).join('')}</ul></section>`;
}

/* ---------- Bills ---------- */
function bills() {
  const t = today(), now = mk(t), L = [...(V.m === now ? dues(addM(now, -1)).filter(o => !o.pay && gap(o.d, t) < 32) : []), ...dues(V.m)], open = L.filter(o => !o.pay), paid = L.filter(o => o.pay), all = list('bills');
  const late = open.filter(o => o.d < t), soon = open.filter(o => o.d >= t && gap(t, o.d) <= 7), later = open.filter(o => o.d >= t && gap(t, o.d) > 7), grp = (n, a) => a.length ? `<div class="group"><h3>${n}</h3><ul class="rows">${a.map(dueRow).join('')}</ul></div>` : '';
  return `${monthBar()}<h1 style="margin-top:8px">${!L.length ? all.length ? 'Nothing due in ' + mname(V.m, true) : 'Add your first bill' : open.length ? `${money(sum(open, o => o.amount), { round: 1 })} still to pay in ${fd(V.m + '-01', { month: 'long' })}` : `Everything is paid for ${fd(V.m + '-01', { month: 'long' })}`}</h1>
  ${L.length ? dayLine(L) : `<p class="lede">Put in the name, the amount and when it is next due. Repeating ones come back by themselves.</p><p style="margin-top:20px"><button class="pill" data-act="add" data-kind="bills" data-key="add-bills">Add a bill</button></p>`}
  <div class="two">${L.length ? `<div>${grp('Late', late)}${grp('Next seven days', soon)}${grp(soon.length || late.length ? 'Later' : 'To pay', later)}</div><div>${grp('Paid', paid)}</div>` : ''}</div>
  ${all.length ? `<section><div class="head"><h2>${money(sum(all, b => b.amount * PERMONTH[b.every]), { round: 1 })} a month in bills</h2>${addBtn('bills', 'Add a bill')}</div><ul class="rows">${all.sort((a, b) => b.amount * PERMONTH[b.every] - a.amount * PERMONTH[a.every]).map(b => `<li data-flip="all-${b.id}"><button class="row press" data-act="edit" data-kind="bills" data-id="${b.id}" data-key="${b.id}"><span class="t"><b dir="auto">${esc(b.name)}</b><small>${esc(cat(b.cat).n)}, ${EVERY[b.every].toLowerCase()}</small></span><span class="num">${money(b.amount)}</span></button></li>`).join('')}</ul></section>` : ''}`;
}
function dayLine(L) {
  const n = dim(V.m), by = {}; L.filter(o => mk(o.d) === V.m).forEach(o => (by[+o.d.slice(8)] ||= []).push(o)); const max = Math.max(...Object.values(by).map(a => sum(a, o => o.amount)), 1), X = d => (2 + (d - 1) / (n - 1) * 96).toFixed(2) + '%', T = +today().slice(8);
  return `<div class="days" role="group" aria-label="Bills by day"><div class="axis"></div>${V.m === mk(today()) ? `<div class="now ${T > n * .7 ? 'r' : ''}" style="left:${X(T)}"><span>Today</span></div>` : ''}${Object.entries(by).map(([d, a]) => { const z = 14 + Math.sqrt(sum(a, o => o.amount) / max) * 62, p = a.every(o => o.pay), t = `${fd(a[0].d)}: ${a.map(o => `${o.b.name} ${money(o.amount)}`).join(', ')}${p ? ', paid' : ''}`; return `<button class="d" style="left:${X(d)}" data-tip="${esc(a.map(o => `${o.b.name}  ${money(o.amount)}`).join('\n'))}" aria-label="${esc(t)}"><span class="blot" style="width:${z}px;height:${z}px">${blot('d' + d, { color: p ? 'var(--stone)' : 'var(--bold)', grain: 1 })}</span></button>`; }).join('')}${[1, 8, 15, 22, n].map(d => `<span class="lab" style="left:${X(d)}">${d}</span>`).join('')}</div>`;
}

/* ---------- Spend ---------- */
/* Bills and spending are one list seen from two sides: a bill waits here until it is paid, then it is spending and counts once */
function toPay(m) {
  if (m > mk(today())) return ''; const L = dues(m).filter(o => !o.pay); if (!L.length) return ''; const some = V.allDue ? L : L.slice(0, 5);
  return `<section><h2>${money(sum(L, o => o.amount), { round: 1 })} of bills not paid yet</h2><p class="soft" style="margin-top:4px">Tick one when it is paid. It moves into spending and counts only once.</p><ul class="rows" style="margin-top:6px">${some.map(dueRow).join('')}</ul>${L.length > some.length ? `<button class="link" data-act="alldue">Show all ${L.length}</button>` : ''}</section>`;
}
function spend() {
  const s = set(), M = month(V.m), T = inMonth(V.m), W = list('waits').sort((a, b) => a.at - b.at), kept = sum(W.filter(w => w.off), w => w.price), lk = leaks().all;
  const g = { need: 0, want: 0, save: 0 }; Object.entries(M.by).forEach(([c, v]) => g[cat(c).g] += v); const aim = set().aim, wd = set().waitDays;
  const cs = s.cats.filter(c => c.b > 0 || M.by[c.id]).sort((a, b) => (M.by[b.id] || 0) - (M.by[a.id] || 0));
  return `${monthBar()}<h1 style="margin-top:8px">${M.spent ? `${money(M.spent, { round: 1 })} went out in ${fd(V.m + '-01', { month: 'long' })}` : 'Nothing spent yet in ' + fd(V.m + '-01', { month: 'long' })}</h1>
  <div class="chips" style="margin-top:22px"><button class="pill" data-act="add" data-kind="tx" data-key="add-tx">Add spending</button><button class="pill quiet" data-act="import" data-key="import">Paste from the bank</button></div>
  ${toPay(V.m)}
  <section class="two"><div><h2>Budgets</h2><div style="margin-top:8px">${cs.map(c => { const v = M.by[c.id] || 0, over = c.b && v > c.b; return `<button class="barrow press" data-act="cat" data-id="${c.id}" data-key="cat-${c.id}"><span class="l"><b dir="auto">${esc(c.n)}</b><span class="num">${money(v, { round: 1 })}${c.b ? ` <span class="soft">of ${money(c.b)}</span>` : ''}</span></span>${bar('c' + c.id, c.b ? v / c.b * 100 : M.spent ? v / M.spent * 100 : 0, over ? 'over' : c.b ? 'paint' : '')}${over ? `<span class="bad small" style="display:block;margin-top:5px">${money(v - c.b)} over</span>` : ''}</button>`; }).join('') || '<p class="soft">Categories appear here once something is logged.</p>'}</div><button class="link" data-act="settings" data-key="set2">Edit categories and budgets</button></div>
  <div><h2>Needs, wants, savings</h2><p class="soft" style="margin-top:4px">Slide a mark to set your split${M.income ? ` of ${money(M.income, { round: 1 })}` : ''}. The others make room.</p>${Object.keys(g).map(k => { const p = M.income ? g[k] / M.income * 100 : 0; return `<div class="barrow aim"><span class="l"><b>${GROUPS[k]}</b><span class="num">${M.income ? Math.round(p) + '%' : money(g[k])} <span class="soft" data-aimt="${k}">${aimText(k, aim[k], M.income)}</span></span></span><span class="slide"><span class="bar"><i data-w="${clamp(p, 0, 100).toFixed(1)}" data-k="g-${k}"></i></span><input type="range" min="0" max="100" step="1" value="${aim[k]}" data-aim="${k}" data-key="aim-${k}" aria-label="Aim for ${GROUPS[k].toLowerCase()}, percent of income"></span></div>`; }).join('')}<button class="link" id="aimreset" data-act="aimreset" ${isDefaultAim(aim) ? 'hidden' : ''}>Back to 50/30/20</button></div></section>
  <section><h2>${lk.length ? `Worth a look: up to ${money(sum(lk, l => l.save), { round: 1 })} a month` : 'Worth a look'}</h2>${lk.length ? `<ul class="rows" style="margin-top:8px">${lk.slice(0, 8).map(l => `<li class="with" data-flip="${esc(l.k)}"><span class="row"><span class="t"><b dir="auto">${esc(l.n)}</b><small dir="auto">${esc(l.why)}${/[?.]$/.test(l.why) ? '' : '.'} ${esc(l.how)}</small></span><span class="num" style="text-align:end">${money(l.save, { round: 1 })}<small class="soft" style="display:block;font-weight:400">${money(l.save * 12, { round: 1 })} a year</small></span></span><button class="icon" data-act="ignore" data-v="${esc(l.k)}" aria-label="Keep ${esc(l.n)}, stop showing it">${cross}</button></li>`).join('')}</ul>` : '<p class="lede">Fees, subscriptions, small repeat buys and blown budgets get listed here, biggest saving first.</p>'}</section>
  <section><div class="head"><h2 id="waith">${waitTitle(wd)}</h2>${addBtn('waits', 'Add something you want')}</div><p class="soft" id="waitp">${waitText(wd)}</p><input class="waitd" type="range" id="waitd" data-key="waitd" min="1" max="90" value="${clamp(wd, 1, 90)}" style="--p:${(clamp(wd, 1, 90) - 1) / 89 * 100}%" aria-label="Days to wait"><div id="waitl">${W.filter(w => !w.off).map(w => waitRow(w)).join('')}</div>${kept ? `<p style="margin-top:12px;font-weight:500">${money(kept)} kept so far by letting things go.</p>` : ''}</section>
  <section><div class="head"><h2>Everything in ${fd(V.m + '-01', { month: 'long' })}</h2><label style="flex:0 1 260px"><span class="vh">Search</span><input id="q" type="search" placeholder="Search" dir="auto" value="${esc(V.q)}"></label></div><div id="txl">${txRows(T)}</div></section>`;
}
const waitTitle = n => `Wait ${n} day${n === 1 ? '' : 's'}`, waitText = n => `Want something that isn’t a need? Put it here first. If you still want it in ${n === 1 ? 'a day' : n + ' days'}, buy it.`;
const waitRow = (w, all = set().waitDays) => { const n = w.days || all, d = clamp(gap(w.at0, today()), 0, n), C = 2 * Math.PI * 19; return `<div class="wait" data-flip="${w.id}"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19" fill="none" stroke="var(--pale)" stroke-width="5"/><circle cx="23" cy="23" r="19" fill="none" stroke="var(--bold)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${C * d / n} ${C}" transform="rotate(-90 23 23)"/></svg><button class="row press" data-act="edit" data-kind="waits" data-id="${w.id}" data-key="${w.id}"><span class="t"><b dir="auto">${esc(w.name)}</b><small>${money(w.price)}, ${d >= n ? 'the wait is over' : `${n - d} day${n - d === 1 ? '' : 's'} to go`}</small></span></button><button class="chip" data-act="letgo" data-id="${w.id}">Let it go</button></div>`; };
/* Needs, wants and savings always add up to 100: slide one and the other two share what is left, in the proportions they had */
const aimText = (k, v, inc) => `aim ${v}%${inc ? ', ' + money(inc * v / 100, { round: 1 }) : ''}`, isDefaultAim = a => Object.keys(a).every(k => a[k] === DEF.aim[k]);
function moveAim(k, v) {
  if (V.grab?.k !== k) V.grab = { k, was: { ...(V.aim || set().aim) } };
  const [a, b] = Object.keys(GROUPS).filter(x => x !== k), w = V.grab.was, all = w[a] + w[b], first = Math.round((100 - v) * (all ? w[a] / all : .5));
  V.aim = { [k]: v, [a]: first, [b]: 100 - v - first };
  const inc = month(V.m).income; Object.entries(V.aim).forEach(([x, n]) => { $(`[data-aim=${x}]`).value = n; $(`[data-aimt=${x}]`).textContent = aimText(x, n, inc); }); $('#aimreset').hidden = isDefaultAim(V.aim);
}
function moveWait(t) {
  const n = +t.value; t.style.setProperty('--p', (n - 1) / 89 * 100 + '%'); $('#waith').textContent = waitTitle(n); $('#waitp').textContent = waitText(n);
  $('#waitl').innerHTML = list('waits').filter(w => !w.off).sort((a, b) => a.at - b.at).map(w => waitRow(w, n)).join('');
}
function txRows(T) {
  const q = V.q.trim().toLowerCase(), L = T.filter(t => !q || (t.n + ' ' + cat(t.c).n + ' ' + t.a).toLowerCase().includes(q)).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
  return L.length ? `<ul class="rows">${L.slice(0, V.more).map(t => `<li data-flip="${t.id}"><button class="row press" data-act="edit" data-kind="tx" data-id="${t.id}" data-key="${t.id}"><span class="t"><b dir="auto">${esc(t.n)}</b><small>${when(t.d)}${t.io === 'in' ? '' : ', ' + esc(cat(t.c).n)}</small></span><span class="num ${t.io === 'in' ? 'good' : ''}">${t.io === 'in' ? '+' : ''}${money(t.a)}</span></button></li>`).join('')}</ul>${L.length > V.more ? '<button class="link" data-act="more">Show more</button>' : ''}` : `<p class="soft">${q ? 'No matches.' : 'Add one thing at a time, or paste a whole month from the bank.'}</p>`;
}

/* ---------- Debts ---------- */
const WAYS = { aval: ['Highest rate first', 'Avalanche'], snow: ['Smallest first', 'Snowball'], hyb: ['One quick win, then highest rate', 'Hybrid'] };
function debts() {
  const D = owed(), open = D.filter(d => d.bal > 0), s = set(); V.extra ??= s.extra; V.strat ??= s.strat;
  if (!D.length) return `<h1>Add what you owe and see the day it ends</h1><p class="lede">For each debt: the balance, what you pay each month, and the yearly rate if you know it. Dinars, dollars or euros can sit side by side. Then try three ways to pay it off and compare them side by side.</p><p style="margin-top:20px"><button class="pill" data-act="add" data-kind="debts" data-key="add-debts">Add a debt</button></p>`;
  if (!open.length) return `<h1>Nothing owed. Every debt is paid.</h1><section><ul class="rows">${D.map(debtRow).join('')}</ul>${addBtn('debts', 'Add a debt')}</section>`;
  const top = Math.max(500, Math.ceil(sum(open, d => d.min) / 100) * 200);
  return `<h1 id="d-title"></h1><p class="lede" id="d-lede"></p>
  <section style="margin-top:34px"><div class="two" style="align-items:end"><label><span style="display:flex;justify-content:space-between;align-items:baseline"><span>Extra each month, on top of the minimums</span><b class="num" id="d-extra" style="font-size:1.7rem;font-weight:500;letter-spacing:-.02em;flex:none;padding-left:14px"></b></span><input type="range" id="extra" min="0" max="${Math.max(top, V.extra)}" step="${top > 2000 ? 50 : 10}" value="${V.extra}"></label><p class="soft" id="d-save"></p></div>
  <div class="ways" role="radiogroup" aria-label="Way to pay it off" id="ways" ${open.length < 2 ? 'hidden' : ''}></div><div class="chart" id="dchart" style="margin-top:26px"></div></section>
  <section class="two"><div><h2>Pay this each month</h2><p class="soft" id="d-order" style="margin-top:4px"></p><div id="d-alloc" style="margin-top:8px"></div></div><div><div class="head" style="margin-bottom:0"><h2>${money(sum(open, d => d.bal), { round: 1 })} owed</h2>${addBtn('debts', 'Add a debt')}</div><ul class="rows">${D.sort((a, b) => b.bal - a.bal).map(debtRow).join('')}</ul></div></section>
  ${debtTable(open)}`;
}
const rateText = d => +d.rate ? `${+d.rate}% a year` : 'No interest rate';
const debtRow = d => `<li data-flip="${d.id}"><button class="barrow press" data-act="edit" data-kind="debts" data-id="${d.id}" data-key="${d.id}"><span class="l"><b dir="auto">${esc(d.name)}</b><span class="num">${money(d.own.bal, { cur: d.cur })}${d.cur === set().cur ? '' : ` <span class="soft">about ${money(d.bal, { round: 1 })}</span>`}</span></span>${bar('d' + d.id, d.orig ? (1 - d.bal / d.orig) * 100 : 0, 'paint')}<span class="soft small" style="display:block;margin-top:6px">${rateText(d)}${d.min ? `, ${money(d.own.min, { cur: d.cur })} a month` : ''}${d.orig > d.bal ? `, ${Math.round((1 - d.bal / d.orig) * 100)}% paid off` : ''}</span></button></li>`;
/* Every debt in one table, in as many currencies as they like. The first one shown is the big one. */
const shown = () => { const s = set(), used = [...new Set([s.cur, ...owed().map(d => d.cur)])]; return (s.show?.length ? s.show : used).filter(k => CURS.includes(k)); };
const offered = () => [...new Set([set().cur, ...owed().map(d => d.cur), ...shown(), 'USD', 'JOD', 'EUR'])];
const stack = (n, cls = '') => shown().map((k, j) => `<span class="${j ? 'soft small' : cls}">${money(conv(n, set().cur, k), { cur: k, round: 1 })}</span>`).join('');
function debtTable(D) {
  const on = shown(), main = set().cur, others = [...new Set([...on, ...D.map(d => d.cur)])].filter(k => k !== main), rest = CURS.filter(k => !offered().includes(k));
  if (others.length) freshRates();
  return `<section id="dtable"><div class="head" style="margin-bottom:0"><h2>All your debts</h2></div>
  <div class="chips" role="group" aria-label="Currencies in the table" style="margin-top:6px">${offered().map(k => `<button class="chip" data-act="showcur" data-v="${k}" data-key="cur-${k}" aria-pressed="${on.includes(k)}" aria-label="${esc(curName(k))}">${k}</button>`).join('')}<label class="morecur"><span class="vh">Add another currency</span><select id="morecur"><option value="">More</option>${rest.map(k => `<option value="${k}">${esc(curName(k))}</option>`).join('')}</select></label></div>
  <table class="debts"><thead><tr><th scope="col">Debt</th><th scope="col" class="wide">Yearly rate</th><th scope="col">Each month</th><th scope="col">Owed</th><th scope="col" class="wide">Done by</th></tr></thead>
  <tbody>${D.map(d => `<tr><th scope="row"><button class="press" data-act="edit" data-kind="debts" data-id="${d.id}" data-key="t-${d.id}"><b dir="auto">${esc(d.name)}</b><small class="narrow">${rateText(d)}</small><small class="narrow" data-done="${d.id}"></small></button></th><td class="wide">${+d.rate ? +d.rate + '%' : '<span class="soft">None</span>'}</td><td class="num" data-pay="${d.id}"></td><td class="num">${stack(d.bal, 'b')}</td><td class="wide" data-done="${d.id}"></td></tr>`).join('')}</tbody>
  <tfoot><tr><th scope="row">Total</th><td class="wide"></td><td class="num" data-pay="all"></td><td class="num">${stack(sum(D, d => d.bal), 'b')}</td><td class="wide" data-done="all"></td></tr></tfoot></table>
  ${others.length ? `<div class="rates">${others.map(k => `<label>1 ${k} = <input inputmode="decimal" autocomplete="off" data-fx="${k}" value="${+(perUSD(main) / perUSD(k)).toPrecision(5)}" aria-label="One ${esc(curName(k))} in ${esc(curName(main))}"> ${main}</label>`).join('')}</div><p class="soft small" style="margin-top:8px">${Object.keys(set().fx).length ? 'Using the rate you typed. <button class="link" data-act="fxreset">Use today’s rate</button>' : `${fxDay ? `Rate from ${when(fxDay).toLowerCase()}` : 'A recent rate'}. Type over it to use your own.`} <a class="soft" href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">Rates By Exchange Rate API</a></p>` : ''}</section>`;
}
let lastRun;
function drawDebt() {
  if (V.tab !== 'debts' || !$('#ways')) return; const D = owed().filter(d => d.bal > 0), x = V.extra, R = Object.fromEntries(Object.keys(WAYS).map(k => [k, payoff(D, x, k)])), base = payoff(D, 0, 'min'), r = R[V.strat];
  const fin = Object.entries(R).filter(e => isFinite(e[1].interest)), low = fin.length ? Math.min(...fin.map(e => e[1].interest)) : 0, same = fin.length === 3 && fin.every(e => Math.abs(e[1].interest - low) < 1);
  $('#extra').style.setProperty('--p', x / $('#extra').max * 100 + '%'); $('#d-extra').textContent = money(x);
  $('#d-title').textContent = r.end ? `Debt free in ${mname(r.end, true)}` : sum(D, d => d.min) + x > 0 ? 'These payments don’t cover the interest yet' : 'Add a monthly payment to see the day it ends';
  const first = r.cleared[0]; $('#d-lede').textContent = r.end ? `${span(r.months)} from now. ${first && D.length > 1 ? `${first.name} goes first, in ${mname(addM(mk(today()), first.t), true)}.` : ''}` : 'Slide the extra payment up until a date appears.';
  $('#d-save').textContent = !r.end ? '' : isFinite(base.interest) ? x || base.interest - r.interest > 1 ? base.interest - r.interest < 1 ? `Done ${span(Math.max(0, base.months - r.months))} sooner than paying only the minimums.` : `Saves ${money(base.interest - r.interest, { round: 1 })} in interest and ${span(Math.max(0, base.months - r.months))}, compared with paying only the minimums.` : 'Slide to see what a little extra does.' : 'On minimums alone, this debt would never end.';
  const w = $('#ways'), html = Object.entries(WAYS).map(([k, [n, aka]]) => `<button class="way" role="radio" aria-checked="${k === V.strat}" data-act="way" data-v="${k}"><b>${n}</b><small>${aka}</small><strong>${R[k].end ? mname(R[k].end, true) : 'No end yet'}</strong><small>${R[k].end ? money(R[k].interest, { round: 1 }) + ' interest' : ''}</small>${!same && isFinite(R[k].interest) && R[k].interest - low < 1 ? '<span class="best">Least interest</span>' : ''}</button>`).join('');
  if (w.children.length) { const t = document.createElement('div'); t.innerHTML = html; [...w.children].forEach((c, i) => { if (c.innerHTML !== t.children[i].innerHTML) c.innerHTML = t.children[i].innerHTML; c.setAttribute('aria-checked', t.children[i].getAttribute('aria-checked')); }); } else w.innerHTML = html;
  const al = D.map(d => ({ d, v: r.first[d.id] || 0 })).sort((a, b) => b.v - a.v), mx = al[0].v;
  $('#d-order').textContent = `${money(sum(al, a => a.v), { round: 1 })} in total. When one is finished, its payment moves to the next.`;
  const h = $('#d-alloc'); if (h.children.length === al.length) al.forEach((a, i) => { const c = h.children[i]; $('b', c).textContent = a.d.name; $('.num', c).textContent = money(a.v); $('i', c).style.setProperty('--w', a.v / mx * 100 + '%'); }); else { h.innerHTML = al.map(a => `<div class="barrow"><span class="l"><b dir="auto">${esc(a.d.name)}</b><span class="num">${money(a.v)}</span></span><span class="bar"><i style="--w:${a.v / mx * 100}%"></i></span></div>`).join(''); }
  D.forEach(d => { const c = r.cleared.find(c => c.id === d.id), t = c ? mname(addM(mk(today()), c.t), true) : 'No end yet'; $(`[data-pay="${d.id}"]`).innerHTML = stack(r.first[d.id] || 0, 'b'); $$(`[data-done="${d.id}"]`).forEach(e => e.textContent = e.matches('small') ? c ? 'Done ' + t : t : t); });
  $('[data-pay=all]').innerHTML = stack(sum(al, a => a.v), 'b'); $('[data-done=all]').textContent = r.end ? mname(r.end, true) : '';
  lastRun = { r, base }; lineDebt();
}

/* ---------- Income ---------- */
const TYPES = { 'Salary': [3, 2], 'Side business': [6, 6], 'Rental property': [8, 8], 'Dividends': [3, 7], 'Investments': [3, 7], 'Royalties': [7, 8], 'Capital gains': [5, 6], 'Other': [5, 5] };
function income() {
  const s = set(), A = list('streams'), on = A.filter(x => x.status === 'now').sort((a, b) => b.amount - a.amount), next = A.filter(x => x.status !== 'now').sort((a, b) => (10 - b.hard + b.spread) - (10 - a.hard + a.spread)), T = sum(on, x => x.amount), top = on[0], mx = Math.max(...A.map(x => x.amount), 1), m = mk(today()), refs = new Set(txs().map(t => t.ref));
  const free = Object.keys(TYPES).filter(t => t !== 'Other' && !A.some(a => a.type === t)).slice(0, Math.max(0, 7 - A.length)), hrs = sum(next, x => x.hours), cost = sum(next, x => x.cost);
  return `<h1>${!T ? 'Map where money could come from' : on.length === 1 ? `Everything rests on ${esc(top.name)}` : `${Math.round(top.amount / T * 100)}% of income rests on ${esc(top.name)}`}</h1>
  <p class="lede">${T ? `${money(T, { round: 1 })} a month from ${on.length} stream${on.length > 1 ? 's' : ''}. ` : ''}Seven is a good number to aim for. Bigger paint means more money; the open rings are waiting for an idea.</p>
  <div class="streams">${[...on, ...next].map(x => `<button class="stream press" data-act="edit" data-kind="streams" data-id="${x.id}" data-key="${x.id}" data-flip="${x.id}"><span class="well"><span class="blot" style="width:${30 + Math.sqrt(x.amount / mx) * 70}%">${blot(x.id, { color: x.status === 'now' ? 'var(--bold)' : 'var(--stone)', grain: 1 })}</span></span><b dir="auto">${esc(x.name)}</b><small>${x.status === 'now' ? money(x.amount, { round: 1 }) : 'Building'}</small></button>`).join('')}${free.map(t => `<button class="stream press" data-act="add" data-kind="streams" data-type="${t}" data-key="t-${t}"><span class="well"><svg viewBox="-100 -100 200 200" width="82%" aria-hidden="true">${hoop(t)}<path d="M0-15V15M-15 0H15" stroke="var(--soft)" stroke-width="4.5" stroke-linecap="round"/></svg></span><b class="soft">${t}</b></button>`).join('')}</div>
  <section class="two"><div><div class="head"><h2>Received in ${fd(m + '-01', { month: 'long' })}</h2>${addBtn('streams', 'Add income')}</div>${on.length ? `<ul class="rows">${on.map(x => { const ref = `in:${x.id}@${m}`, h = refs.has(ref); return `<li class="with" data-flip="in-${x.id}">${tick(h, `data-act="got" data-id="${x.id}" data-ref="${ref}"`, x.name + ' received')}<span class="row"><span class="t"><b dir="auto">${esc(x.name)}</b><small>${h ? 'Received' : 'Tick it when it arrives'}</small></span><span class="num">${money(x.amount)}</span></span></li>`; }).join('')}</ul>` : '<p class="soft">Add a salary or anything else that arrives each month.</p>'}</div>
  <div><div class="head"><h2>Lean less on one income</h2></div><ul class="rows">${s.steps.map((x, i) => `<li class="with">${tick(x.d, `data-act="step" data-n="${i}"`, x.t)}<span class="row" dir="auto" style="${x.d ? 'color:var(--soft)' : ''}">${esc(x.t)}</span></li>`).join('')}</ul></div></section>
  <section><div class="head"><h2>The next 12 months</h2><button class="link" data-act="room" data-key="room">${s.hours || s.capital ? `${s.hours || 0} hours a week, ${money(s.capital)} to use` : 'Set your free hours and money'}</button></div>${next.length ? `<p class="soft">Easiest and most different from what you have comes first.${s.hours && hrs > s.hours ? ` <span class="bad">Together these need ${hrs} hours a week.</span>` : ''}${s.capital && cost > s.capital ? ` <span class="bad">Together they cost ${money(cost)} to start.</span>` : ''}</p>
  <ul class="rows gantt" style="margin-top:14px"><li aria-hidden="true"><span></span><span class="mos">${Array.from({ length: 12 }, (_, i) => `<span>${mname(addM(m, i))}</span>`).join('')}</span></li>${[...on.map(x => [x, 0]), ...next.map((x, i) => [x, x.start ?? Math.min(11, 1 + i * 3)])].map(([x, st]) => `<li class="${x.status === 'now' ? 'on' : ''}" data-flip="g-${x.id}"><button class="row press" data-act="edit" data-kind="streams" data-id="${x.id}" data-key="g-${x.id}"><span class="t"><b dir="auto">${esc(x.name)}</b><small>${x.status === 'now' ? 'Already coming in' : `Difficulty ${x.hard}, spreads risk ${x.spread}`}</small></span></button><span class="track"><i style="--l:${clamp(st, 0, 11) / 12 * 100}%"></i></span></li>`).join('')}</ul>` : '<p class="soft">Tap an open ring above to plan a new stream. Each one gets a difficulty score, a score for how much it spreads your risk, and a month to start.</p>'}</section>`;
}

/* ---------- Charts ---------- */
function charts() { if ($('#donut')) pickSlice(V.sel); drawTrend(); drawDebt(); }
const nice = m => { const p = 10 ** Math.floor(Math.log10(m || 1)); return [.2, .25, .5, 1, 2, 2.5, 5, 10].map(k => k * p).find(k => k * 3 >= m); };
const short = n => money(n, { short: 1, round: 1 });
function drawTrend() {
  const el = $('#trend'); if (!el) return; const D = six().filter((d, i, a) => a.slice(0, i + 1).some(x => x.i || x.o)), W = el.clientWidth, H = 270, L = 54, R = 40, B = 54, top = 12, st = nice(Math.max(...D.flatMap(d => [d.i, d.o]))), X = i => L + 26 + i * (W - L - R - 40) / (D.length - 1), Y = v => H - B - v / (st * 3) * (H - B - top);
  let fill = ''; for (let i = 0; i < D.length - 1; i++) { const a = D[i], b = D[i + 1], g0 = a.i - a.o, g1 = b.i - b.o, x0 = X(i), x1 = X(i + 1), tri = (P, ok) => fill += `<path d="M${P.map(p => p.join(' ')).join('L')}Z" fill="var(--${ok ? 'good' : 'bad'})" opacity=".3"/>`; if (g0 * g1 < 0) { const t = g0 / (g0 - g1), xc = x0 + (x1 - x0) * t, yc = Y(a.i + (b.i - a.i) * t); tri([[x0, Y(a.i)], [xc, yc], [x0, Y(a.o)]], g0 > 0); tri([[x1, Y(b.i)], [xc, yc], [x1, Y(b.o)]], g1 > 0); } else tri([[x0, Y(a.i)], [x1, Y(b.i)], [x1, Y(b.o)], [x0, Y(a.o)]], g0 + g1 >= 0); }
  const line = k => 'M' + D.map((d, i) => `${X(i)} ${Y(d[k])}`).join('L'), e = D.at(-1), ex = X(D.length - 1), near = Math.abs(Y(e.i) - Y(e.o)) < 18, up = e.i >= e.o;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${[0, 1, 2, 3].map(k => `<path d="M${L} ${Y(k * st)}H${W - R + 6}" stroke="var(--hair)"/><text x="${L - 10}" y="${Y(k * st) + 4}" text-anchor="end">${short(k * st)}</text>`).join('')}${fill}<path d="${line('o')}" fill="none" stroke="#857b6c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="${line('i')}" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
  ${D.map((d, i) => `<text class="k" x="${X(i)}" y="${H - 26}" text-anchor="middle">${mname(d.m)}</text><text x="${X(i)}" y="${H - 7}" text-anchor="middle" style="fill:var(--${d.i >= d.o ? 'good' : 'bad'});font-weight:500">${(v => W < 560 ? v.replace(/[^\d.,K−-]/g, '') : v)(W < 560 && Math.abs(d.i - d.o) >= 1000 ? (d.i < d.o ? '−' : '') + (Math.abs(d.i - d.o) / 1000).toFixed(1) + 'K' : short(d.i - d.o)).replace(/^(?!−)/, '+')}</text>`).join('')}
  <circle cx="${ex}" cy="${Y(e.i)}" r="5" fill="var(--ink)"/><circle cx="${ex}" cy="${Y(e.o)}" r="5" fill="#857b6c"/><text class="k" x="${ex + 12}" y="${Y(e.i) + (near ? up ? -3 : 13 : 5)}">In</text><text x="${ex + 12}" y="${Y(e.o) + (near ? up ? 13 : -3 : 5)}">Out</text><path id="hair" d="" stroke="var(--ink)" stroke-width="1"/></svg>`;
  hover(el, x => { const i = clamp(Math.round((x - X(0)) / ((X(1) - X(0)) || 1)), 0, D.length - 1), d = D[i]; $('#hair').setAttribute('d', `M${X(i)} ${top}V${H - B}`); return [X(i), Math.min(Y(d.i), Y(d.o)), `<b>${mname(d.m, true)}</b><br>In ${money(d.i, { round: 1 })}<br>Out ${money(d.o, { round: 1 })}`]; }, () => $('#hair')?.setAttribute('d', ''));
}
function lineDebt() {
  const el = $('#dchart'); if (!el || !lastRun) return; const { r, base } = lastRun, W = el.clientWidth, H = 270, L = 58, R = 20, B = 34, top = 26, n = Math.ceil(Math.max(6, Math.min(360, Math.max(isFinite(r.months) ? r.months : 60, isFinite(base.months) ? Math.min(base.months, (isFinite(r.months) ? r.months : 60) * 2.2) : r.line.length > 200 ? 60 : r.months * 1.6)))), st = nice(Math.max(r.line[0], ...base.line.slice(0, n), 1)), X = i => L + i / n * (W - L - R), Y = v => H - B - Math.min(1.04, v / (st * 3)) * (H - B - top);
  const path = a => 'M' + a.slice(0, Math.ceil(n) + 1).map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('L'), m = mk(today()), yr = n > 120 ? 60 : n > 60 ? 24 : n > 18 ? 12 : 3, z = Math.min(Math.floor(n), base.line.length - 1), f = Math.floor(z * .7);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Total owed over time">${[0, 1, 2, 3].map(k => `<path d="M${L} ${Y(k * st)}H${W - R}" stroke="var(--hair)"/><text x="${L - 10}" y="${Y(k * st) + 4}" text-anchor="end">${short(k * st)}</text>`).join('')}<path d="${path(base.line)}" fill="none" stroke="#857b6c" stroke-width="2.5" stroke-linecap="round"/><path d="${path(r.line)}L${X(Math.min(n, r.line.length - 1))} ${Y(0)}L${X(0)} ${Y(0)}Z" fill="var(--bold)" opacity=".16"/><path d="${path(r.line)}" fill="none" stroke="var(--bold)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  ${Array.from({ length: Math.floor(n / yr) + 1 }, (_, i) => i * yr).map(i => `<text x="${X(i)}" y="${H - 8}" text-anchor="${!i ? 'start' : i > n * .93 ? 'end' : 'middle'}">${i === 0 ? 'Now' : yr < 12 ? mname(addM(m, i)) : W < 560 ? mname(addM(m, i)) + ' ’' + addM(m, i).slice(2, 4) : mname(addM(m, i), true)}</text>`).join('')}${r.end ? `<circle cx="${X(r.months)}" cy="${Y(0)}" r="7" fill="var(--bold)" stroke="var(--ground)" stroke-width="2"/>` : ''}<text x="${X(z)}" y="${Y(base.line[f]) - 10}" text-anchor="end">Minimums only</text><path id="hair2" d="" stroke="var(--ink)"/></svg>`;
  hover(el, x => { const i = clamp(Math.round((x - L) / (W - L - R) * n), 0, Math.floor(n)), a = r.line[i] ?? 0, b = base.line[i] ?? 0; $('#hair2').setAttribute('d', `M${X(i)} ${top}V${H - B}`); return [X(i), Math.min(Y(a), Y(b)), `<b>${mname(addM(m, i), true)}</b><br>Your plan ${money(a, { round: 1 })}<br>Minimums ${money(b, { round: 1 })}`]; }, () => $('#hair2')?.setAttribute('d', ''));
}
function hover(el, at, off) {
  const f = e => { const b = el.getBoundingClientRect(), [x, y, h] = at(e.clientX - b.left); tip(h, b.left + x, b.top + y); }; el.onpointermove = f; el.onpointerdown = f; el.onpointerleave = () => { tip(''); off(); };
}
const tipFor = e => { const b = e.getBoundingClientRect(); tip(esc(e.dataset.tip).replace(/\n/g, '<br>'), b.left + b.width / 2, b.top + 6); };
document.addEventListener('pointerover', e => { const t = e.target.closest?.('[data-tip]'); if (t) tipFor(t); }); document.addEventListener('pointerout', e => { if (e.target.closest?.('[data-tip]')) tip(''); });
document.addEventListener('focusin', e => { if (e.target.matches('[data-tip]:focus-visible')) tipFor(e.target); }); addEventListener('scroll', () => tip(''), { passive: true });

/* ---------- Forms ---------- */
const F = {
  bills: { t: 'Bill', name: 'Rent, power, phone…', amt: 'amount', f: () => [['amount', 'Amount', 'money'], ['every', 'How often', 'sel', EVERY], ['start', 'Next due', 'date', today()], ['cat', 'Category', 'cat', 'util'], ['auto', 'Paid how', 'chips', { '': 'We pay it', 1: 'Pays itself' }]] },
  tx: { t: 'Spending', name: 'What was it?', amt: 'a', nk: 'n', f: () => [['io', 'Direction', 'chips', { out: 'Money out', in: 'Money in' }], ['a', 'Amount', 'money'], ['d', 'Date', 'date', today()], ['c', 'Category', 'cat', 'groc']] },
  debts: { t: 'Debt', name: 'Visa card, car loan…', amt: 'bal', f: () => [['bal', 'Still owed', 'money'], ['cur', 'Currency', 'sel', Object.fromEntries([...new Set([set().cur, 'USD', 'JOD', 'EUR', ...CURS])].map(k => [k, `${k}, ${curName(k)}`]))], ['min', 'Minimum a month', 'money'], ['rate', 'Yearly rate, % (optional)', 'num'], ['start', 'Next payment', 'date', today()]] },
  accounts: { t: 'Account', name: 'Family checking…', amt: 'bal', f: () => [['bal', 'Balance', 'money'], ['kind', 'Kind', 'sel', OWN]] },
  goals: { t: 'Goal', name: 'Emergency fund, a trip, a car…', amt: 'target', f: () => [['target', 'How much', 'money'], ['saved', 'Saved already', 'money'], ['monthly', 'Each month', 'money'], ['by', 'Wanted by (optional)', 'date', '']] },
  streams: { t: 'Income', name: 'Salary, shop, rental…', amt: 'amount', f: () => [['type', 'Type', 'sel', Object.fromEntries(Object.keys(TYPES).map(k => [k, k]))], ['amount', 'A month', 'money'], ['status', 'Status', 'chips', { now: 'Coming in now', next: 'Want to build' }], ['hard', 'Difficulty to start', 'score'], ['spread', 'Spreads our risk', 'score'], ['hours', 'Hours a week', 'num', '', 'next'], ['cost', 'Cost to start', 'money', '', 'next'], ['start', 'Start in', 'sel', Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i, mname(addM(mk(today()), i), true)])), 'next']] },
  waits: { t: 'Want', name: 'What do you want?', amt: 'price', f: () => [['price', 'Price', 'money'], ['days', 'Days to wait', 'num', set().waitDays]] },
};
const ADD = ['tx', 'bills', 'streams', 'debts', 'accounts', 'goals', 'waits'], HOMEOF = { home: 'tx', bills: 'bills', spend: 'tx', debts: 'debts', income: 'streams' };
let form = null;
function formHTML(kind, d, isNew, pick) {
  const c = F[kind], nk = c.nk || 'name', fields = c.f().map(([k, l, t, o, only]) => {
    const id = 'f-' + k, v = d[k]; let h;
    if (t === 'money' || t === 'num') h = `<input id="${id}" inputmode="decimal" autocomplete="off" placeholder="${t === 'money' ? esc(money(0)) : o || '0'}" value="${v ? esc(v) : ''}">`;
    if (t === 'date') h = `<input id="${id}" type="date" value="${esc(v ?? o)}">`;
    if (t === 'sel') h = `<select id="${id}">${Object.entries(o).map(([a, b]) => `<option value="${esc(a)}" ${String(v) === a ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
    if (t === 'cat') h = `<select id="${id}">${set().cats.map(x => `<option value="${x.id}" ${(v ?? o) === x.id ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select>`;
    if (t === 'score') h = `<div style="display:flex;gap:14px;align-items:center"><input id="${id}" type="range" min="1" max="10" value="${v ?? 5}" style="--p:${((v ?? 5) - 1) / 9 * 100}%"><b class="num" data-o="${id}" style="font-size:1.2rem;font-weight:500;min-width:1.4em">${v ?? 5}</b></div>`;
    if (t === 'chips') { const on = String(v ?? Object.keys(o).sort((a, b) => a === '' ? -1 : 0)[0]); h = `<div class="chips" role="radiogroup" aria-label="${l}"><input type="hidden" id="${id}" value="${esc(on)}">${Object.entries(o).map(([a, b]) => `<button type="button" class="chip" role="radio" aria-checked="${a === on}" data-act="fchip" data-for="${id}" data-v="${esc(a)}">${b}</button>`).join('')}</div>`; }
    return `<${t === 'chips' ? 'div' : 'label'} class="field" ${only ? `data-only="${only}"` : ''} ${t === 'chips' ? 'style="grid-column:1/-1"' : ''} data-f="${k}"><span>${l}</span>${h}</${t === 'chips' ? 'div' : 'label'}>`;
  }).join('');
  return `<form id="form" novalidate><div class="grab"><h2 id="sheet-title">${isNew ? pick ? 'Add' : 'New ' + c.t.toLowerCase() : c.t}</h2><button type="button" class="icon" data-act="close" aria-label="Close">${cross}</button></div>
  ${pick ? `<div class="chips" style="margin-bottom:12px">${ADD.map(k => `<button type="button" class="chip" data-act="swap" data-kind="${k}" aria-pressed="${k === kind}">${F[k].t}</button>`).join('')}<button type="button" class="chip" data-act="toideas">Idea</button></div>` : ''}
  <label class="vh" for="f-${nk}">Name</label><input class="big" id="f-${nk}" ${isNew ? 'data-first' : ''} dir="auto" autocomplete="off" maxlength="80" placeholder="${esc(c.name)}" value="${esc(d[nk] || '')}">
  ${kind === 'tx' && isNew ? billChips() : ''}<div class="pair">${fields}</div><p class="err" id="err" role="alert"></p>
  <div class="foot">${isNew ? '<span></span>' : kind === 'waits' ? '<button type="button" class="link" data-act="bought">Bought it</button>' : '<button type="button" class="link bad" data-act="del">Delete</button>'}<button class="pill">${isNew ? 'Add' : 'Save'}</button></div></form>`;
}
const billChips = () => { const L = dues(mk(today())).filter(o => !o.pay).slice(0, 6); return L.length ? `<div class="field" data-only="out"><span>Paying a bill? Pick it and it gets ticked off</span><div class="chips"><input type="hidden" id="f-ref">${L.map(o => `<button type="button" class="chip" aria-pressed="false" data-act="paybill" data-ref="${o.ref}" dir="auto">${esc(o.b.name)}</button>`).join('')}</div></div>` : ''; };
function openForm(kind, src, d = {}, pick) {
  const isNew = !d.id; form = { kind, d, isNew, pick }; if (kind === 'streams' && d.hard == null) { [d.hard, d.spread] = TYPES[d.type || 'Salary']; d.start ??= 3; }
  Sheet.open(src, formHTML(kind, d, isNew, pick), { kind: 'form', key: src?.dataset?.key || d.id, mount: only }); only();
}
function only() { const st = $('#f-status')?.value || $('#f-io')?.value; $$('[data-only]', sheetEl).forEach(e => e.hidden = e.dataset.only !== st); const c = $('[data-f=c]', sheetEl); if (c) c.hidden = st === 'in'; Sheet.on && Sheet.fit(); }
function readForm() { const o = {}; for (const [k, , t] of [...F[form.kind].f(), [F[form.kind].nk || 'name', '', 'name']]) { const e = $('#f-' + k); if (e) o[k] = t === 'money' || t === 'num' || t === 'score' ? Math.abs(num(e.value)) : e.value.trim(); } return o; }
function saveForm() {
  const { kind, d, isNew } = form, c = F[kind], o = readForm(), nk = c.nk || 'name', bad = !o[nk] ? ['Give it a name.', nk] : !(o[c.amt] > 0) && !(kind === 'accounts' || (kind === 'debts' && !isNew) || (kind === 'streams' && o.status === 'next')) ? ['Put in an amount.', c.amt] : c.f().some(f => f[2] === 'date' && f[0] !== 'by' && !o[f[0]]) ? ['Pick a date.', c.f().find(f => f[2] === 'date')[0]] : null;
  if (bad) { $('#err').textContent = bad[0]; const e = $('#f-' + bad[1]); e.focus(); if (!calm()) e.animate([0, -7, 6, -4, 2, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 340 }); return; }
  const id = d.id || uid(), doc = { ...strip(d), ...o }; let ops;
  if (kind === 'bills') doc.auto = !!o.auto; if (kind === 'accounts') doc.upd = today(); if (kind === 'debts') doc.orig = d.id && o.cur !== debtCur(d) ? o.bal : Math.max(d.orig || 0, o.bal); if (kind === 'streams') doc.start = +o.start; if (kind === 'waits') { doc.at0 ||= today(); doc.days = Math.min(Math.round(o.days), 999); } if (isNew) doc.at = Date.now();
  let bill = null;
  if (kind === 'tx') {
    const row = { id, d: o.d, n: o.n, a: o.a, io: o.io, c: o.io === 'in' ? 'in' : o.c, ...(d.ref ? { ref: d.ref } : {}), ...(d.dd ? { dd: d.dd } : {}) };
    if (isNew) { const pick = o.io === 'out' && $('#f-ref')?.value; bill = pick ? dues(mk(today())).find(x => x.ref === pick) : billFor(row); if (bill) row.ref = bill.ref; ops = [txOp(row), ...payOps(row)]; }
    else { ops = []; if (d.dd && o.a !== d.a && S.c.debts[d.ref?.split('@')[0]]) { const k = d.ref.split('@')[0], by = conv(o.a - d.a, set().cur, debtCur(S.c.debts[k])), dd = Math.max(0, +(d.dd + by).toFixed(2)); row.dd = dd; ops.push(debtOp(k, d.dd - dd)); } ops.unshift(txEdit(d.doc, id, row)); }
  }
  else ops = [{ col: kind, id, doc }];
  const back = apply(ops); paint(); if (isNew && $(`[data-key="${id}"]`)) Sheet.key = id; Sheet.close(); toast(bill ? `${o[nk]} added, and ${bill.b.name === o[nk] ? 'the bill' : bill.b.name} is ticked off` : isNew ? `${o[nk]} added` : 'Saved', () => apply(back)); form = null;
}

/* ---------- Backups on a plain web page ---------- */
const BK = 'our-money-backup';
function backupDue() { try { const d = localStorage.getItem(BK); if (!d) localStorage.setItem(BK, today()); return !!d && gap(d, today()) >= 30; } catch { return false; } }
async function saveFile() {
  const name = `our-money-${today()}.json`, f = new File([backup()], name, { type: 'application/json' });
  try {
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    if (S.mode === 'local') { try { localStorage.setItem(BK, today()); } catch { } render(); }
    toast('Backup saved');
  } catch (e) { if (e.name !== 'AbortError') toast('The download did not go through'); }
}

/* ---------- Other sheets ---------- */
const head = (t, btn = `<button class="icon" type="button" data-act="close" aria-label="Close">${cross}</button>`) => `<div class="grab"><h2 id="sheet-title">${t}</h2>${btn}</div>`;
function settingsHTML() {
  const s = set();
  return `<form id="setform">${head('Settings', '<button class="pill">Done</button>')}<div class="pair"><label class="field"><span>Name at the top</span><input id="s-house" dir="auto" maxlength="28" value="${esc(s.house)}"></label><label class="field"><span>Currency</span><select id="s-cur">${CURS.map(c => `<option ${c === s.cur ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div><p class="soft small" style="margin-top:8px">Changing the currency changes the symbol, not the amounts. Debts keep the currency they were added in.</p>
  <div class="field"><span>Colour</span>${dabs(s.bold)}</div>
  <div class="field"><span>Categories and monthly budgets</span><div id="cats">${s.cats.map(catRow).join('')}</div><button type="button" class="link" data-act="addcat">Add a category</button></div>
  <label class="field"><span>Weekly review, one step per line</span><textarea id="s-review" dir="auto" rows="6">${esc(s.review.join('\n'))}</textarea></label>
  <label class="field"><span>Steps to lean less on one income, one per line</span><textarea id="s-steps" dir="auto" rows="5">${esc(s.steps.map(x => x.t).join('\n'))}</textarea></label>
  <div class="field"><span>Backup</span><div class="chips"><button type="button" class="chip" data-act="copy">Copy a backup</button><button type="button" class="chip" data-act="save" hidden id="dl">Download it</button><button type="button" class="chip" data-act="restore">Restore one</button></div><div id="rest" hidden style="margin-top:10px"><label class="vh" for="s-rest">Backup text</label><textarea id="s-rest" placeholder="Paste a backup here"></textarea><label class="field"><span>Or choose the file</span><input type="file" id="s-file" accept=".json,application/json"></label><button type="button" class="link" data-act="dorestore">Add what is in it</button></div></div>
  <p class="soft small" style="margin-top:22px">${S.mode === 'db' ? 'Saved with this page. Anyone you share the page with can see these numbers.' : S.mode === 'example' ? 'You are looking at example numbers. Nothing is saved.' : 'Saved in this browser only, on this device. Download a backup now and then.'} Leave out card numbers and passwords.</p></form>`;
}
const catRow = c => `<div class="cat" data-cat="${c.id}"><input dir="auto" value="${esc(c.n)}" aria-label="Category name"><select aria-label="Group">${Object.entries(GROUPS).map(([k, l]) => `<option value="${k}" ${k === c.g ? 'selected' : ''}>${l}</option>`).join('')}</select><input class="b" inputmode="decimal" placeholder="No limit" value="${c.b || ''}" aria-label="Monthly budget"><button type="button" class="icon" style="width:40px" data-act="rmcat" aria-label="Remove ${esc(c.n)}">${cross}</button></div>`;
function saveSettings() {
  const s = set(), steps = $('#s-steps').value.split('\n').map(x => x.trim()).filter(Boolean);
  if ($('#s-cur').value !== s.cur) { const L = list('debts').filter(d => !d.cur); if (L.length) apply(L.map(d => ({ col: 'debts', id: d.id, doc: { ...d, cur: s.cur } }))); }
  saveSet({ house: $('#s-house').value.trim() || 'Our money', cur: $('#s-cur').value, bold: V.dab || s.bold, review: $('#s-review').value.split('\n').map(x => x.trim()).filter(Boolean), steps: steps.map(t => s.steps.find(x => x.t === t) || { t, d: false }), cats: $$('.cat', sheetEl).map(r => { const [n, b] = $$('input', r); return { id: r.dataset.cat, n: n.value.trim(), g: $('select', r).value, b: Math.abs(num(b.value)) }; }).filter(c => c.n) });
  V.dab = null; Sheet.close();
}
function catSheet(id) {
  const c = cat(id), T = inMonth(V.m).filter(t => t.io !== 'in' && t.c === id).sort((a, b) => a.d < b.d ? 1 : -1);
  return `<form id="catform" data-id="${id}">${head(esc(c.n), '<button class="pill">Done</button>')}<label class="field"><span>Budget for each month</span><input id="c-b" inputmode="decimal" placeholder="No limit" value="${c.b || ''}"></label><p style="margin:22px 0 4px">${money(sum(T, t => t.a))} in ${mname(V.m, true)}</p><ul class="rows">${T.map(t => `<li class="row"><span class="t"><b dir="auto">${esc(t.n)}</b><small>${when(t.d)}</small></span><span class="num">${money(t.a)}</span></li>`).join('')}</ul></form>`;
}
const arrangeHTML = () => `${head('Arrange Home', '<button class="pill" data-act="close">Done</button>')}<ul class="rows" id="arr">${set().home.map((h, i, a) => `<li class="with" data-block="${h.k}">${tick(h.on, `data-act="show" data-k="${h.k}"`, 'Show ' + HOME[h.k])}<span class="row"><b class="t" style="font-weight:500">${HOME[h.k]}</b></span><button class="icon" data-act="up" data-k="${h.k}" aria-label="Move ${HOME[h.k]} up" ${i ? '' : 'disabled style="opacity:.25"'}><svg class="ico" viewBox="0 0 24 24"><path d="M6 14l6-6 6 6"/></svg></button></li>`).join('')}</ul>`;

/* ---------- Paste from the bank ---------- */
const GUESS = [['groc', /grocer|market|whole foods|trader joe|kroger|aldi|costco|walmart|lidl|safeway|carrefour|lulu|publix|h-?e-?b/i], ['eat', /restaurant|cafe|coffee|starbucks|dunkin|mcdonald|chipotle|pizza|doordash|uber ?eats|grubhub|burger|grill|bakery|talabat/i], ['tran', /uber|lyft|shell|exxon|chevron|bp\b|gas\b|fuel|parking|toll|transit|metro|auto/i], ['subs', /netflix|spotify|hulu|disney|icloud|apple\.com|youtube|prime|subscription|patreon|openai|claude/i], ['util', /electric|power|water|internet|comcast|xfinity|verizon|at&t|t-?mobile|energy|utility|wifi/i], ['heal', /pharm|cvs|walgreens|doctor|dental|clinic|hospital|medical|gym/i], ['insu', /insur|geico|progressive|state farm|allstate/i], ['home', /rent\b|mortgage|home depot|lowe|ikea|hoa/i], ['fees', FEE], ['shop', /amazon|target|best buy|ebay|etsy|zara|h&m|nike|mall|store/i], ['fam', /mosque|masjid|church|charity|donat|relief|school|toy/i], ['fun', /cinema|movie|theat|game|steam|playstation|ticket|hotel|airline/i]];
function guess(n) { const k = n.toLowerCase().trim(), old = txs().find(t => t.io !== 'in' && t.n.toLowerCase().trim() === k); return old ? old.c : (GUESS.find(g => g[1].test(n)) || ['other'])[0]; }
function cells(line, sep) { const o = []; let c = '', q = false; for (const ch of line) { if (ch === '"') q = !q; else if (ch === sep && !q) { o.push(c.trim()); c = ''; } else c += ch; } o.push(c.trim()); return o; }
function toDate(s, dmy) {
  s = s.trim(); let m; if (m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)) return valid(+m[1], +m[2], +m[3]);
  if (m = s.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?/)) { let y = m[3] ? +m[3] : new Date().getFullYear(); if (y < 100) y += 2000; const r = dmy ? valid(y, +m[2], +m[1]) : valid(y, +m[1], +m[2]); return r && !m[3] && r > addD(today(), 7) ? valid(y - 1, +r.slice(5, 7), +r.slice(8)) : r; }
  if (/[a-z]{3}/i.test(s) && /\d/.test(s)) { const d = new Date(/\d{4}/.test(s) ? s : s + ' ' + new Date().getFullYear()); if (!isNaN(d)) { if (d > new Date(Date.now() + 6e8)) d.setFullYear(d.getFullYear() - 1); return ymd(d); } }
  return null;
}
const valid = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= dim(`${y}-${p2(m)}`) ? `${y}-${p2(m)}-${p2(d)}` : null;
const AMT = /^[^\w(−-]*[(−-]?\s*[^\d\s(−-]{0,3}\s*\d[\d.,]*\s*\)?-?$/;
function parseBank(text, dmy, flip) {
  const lines = text.split(/\r?\n/).filter(l => l.trim()); if (!lines.length) return { rows: [], dmy: false };
  const sep = ['\t', ';', ','].find(s => lines.filter(l => cells(l, s).length >= 3).length >= lines.length * .6), H = sep && cells(lines[0], sep).map(h => h.toLowerCase()), hd = H && !H.some(h => toDate(h)), col = re => hd ? H.findIndex(h => re.test(h)) : -1;
  const cD = col(/date/), cN = col(/desc|merchant|payee|name|detail|memo|narr/), cA = col(/^amount|amount|value/), cO = col(/debit|withdraw|paid out|money out/), cI = col(/credit(?! card)|deposit|paid in|money in/);
  if (dmy == null) dmy = lines.some(l => { const m = l.match(/(?:^|[\t;,"\s])(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/); return m && +m[1] > 12; });
  const rows = []; for (const l of hd ? lines.slice(1) : lines) {
    let d, n, a;
    if (sep) { const c = cells(l, sep), iD = cD >= 0 ? cD : c.findIndex(x => toDate(x, dmy)); d = c[iD] && toDate(c[iD], dmy);
      if (cO >= 0 || cI >= 0) { const o = Math.abs(num(c[cO])), i = Math.abs(num(c[cI])); a = i ? i : -o; } else { const iA = cA >= 0 ? cA : c.findIndex((x, i) => i !== iD && AMT.test(x)); a = num(c[iA]); n = c.filter((x, i) => i !== iD && i !== iA && /[a-z\u0600-\u06ff]/i.test(x)).sort((x, y) => y.length - x.length)[0]; }
      if (cN >= 0) n = c[cN]; else n ??= c.filter((x, i) => i !== iD && /[a-z\u0600-\u06ff]/i.test(x))[0];
    } else { const m = l.trim().match(/^(\S+(?:\s+\d{1,2},?(?:\s+\d{4})?)?)\s+(.+?)\s+([(−+-]?\s*[^\d\s]?\s*[\d.,]+\)?)$/); if (m) { d = toDate(m[1], dmy); n = m[2]; a = num(m[3]); if (/^\+/.test(m[3])) a = Math.abs(a) + 1e-9; } }
    if (d && a) rows.push({ d, n: ((n || '').replace(/\s+/g, ' ').replace(/^[\s,;|]+|[\s,;|]+$/g, '') || 'No description').slice(0, 80), a });
  }
  /* Most lines on a statement are spending. If none are negative, positives are spending. */
  const neg = rows.filter(r => r.a < 0).length, posOut = (cO < 0 && cI < 0) && neg < rows.length / 2; const old = txs();
  return { dmy, bad: lines.length - (hd ? 1 : 0) - rows.length, rows: rows.map(r => { let io = (r.a < 0) !== posOut ? 'out' : 'in'; if (posOut && /payroll|salary|direct dep|deposit/i.test(r.n)) io = 'in'; if (flip) io = io === 'in' ? 'out' : 'in'; const a = +Math.abs(r.a).toFixed(2), dup = old.find(t => t.a === a && (t.io === 'in') === (io === 'in') && Math.abs(gap(t.d, r.d)) <= (t.ref ? 4 : 0)); return { id: uid(), d: r.d, n: r.n, a, io, c: io === 'in' ? 'in' : guess(r.n), dup: dup?.n, on: !dup }; }) };
}
let imp = null;
const importHTML = () => `${head('Paste from the bank')}<p class="soft">Copy the rows from your bank’s website or a downloaded file. A date, a description and an amount on each line is enough.</p><label class="vh" for="imp-t">Transactions</label><textarea id="imp-t" style="margin-top:14px" rows="5" placeholder="12/03  Grocery store  -84.20"></textarea><div class="chips" style="margin-top:10px"><label class="chip" style="display:inline-flex;align-items:center;cursor:pointer">Choose a file<input type="file" id="imp-f" accept=".csv,.tsv,.txt" class="vh"></label></div><div id="imp-o"></div>`;
function drawImport() {
  const h = $('#imp-o'); if (!h || !imp) return; const on = imp.rows.filter(r => r.on);
  h.innerHTML = !imp.rows.length ? (imp.text.trim() ? '<p class="err">No rows found. Each line needs a date and an amount.</p>' : '') : `<div class="chips" style="margin-top:18px"><button class="chip" data-act="impdmy" aria-pressed="${!!imp.dmy}">Day comes first</button><button class="chip" data-act="impflip" aria-pressed="${!!imp.flip}">Swap in and out</button></div>${imp.bad > 0 ? `<p class="soft small" style="margin-top:10px">${imp.bad} line${imp.bad > 1 ? 's' : ''} skipped with no date or amount.</p>` : ''}<ul class="imp">${imp.rows.map((r, i) => `<li class="${r.on ? '' : 'off'}">${tick(r.on, `data-act="impon" data-n="${i}"`, r.n)}<span class="t"><b style="font-weight:500;display:block;overflow-wrap:anywhere" dir="auto">${esc(r.n)}</b><small class="soft">${fd(r.d, { month: 'short', day: 'numeric', year: 'numeric' })}${r.dup ? `. Looks like ${esc(r.dup)}`+ `, already logged` : r.bill ? `. Pays ${esc(r.bill)}, so that bill gets ticked off` : ''}</small></span><span class="num ${r.io === 'in' ? 'good' : ''}">${r.io === 'in' ? '+' : ''}${money(r.a)}</span>${r.io === 'in' || !r.on ? '' : `<select data-imp="${i}" id="imp-${i}" aria-label="Category for ${esc(r.n)}">${set().cats.map(c => `<option value="${c.id}" ${c.id === r.c ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select>`}</li>`).join('')}</ul><div class="foot"><span></span><button class="pill" data-act="impsave" ${on.length ? '' : 'disabled'}>Add ${on.length}</button></div>`;
  Sheet.fit();
}
const reparse = () => { const t = imp.text, r = parseBank(t, imp.force, imp.flip), used = new Set(); r.rows.forEach(x => { const b = !x.dup && billFor(x, used); if (b) { used.add(b.ref); x.ref = b.ref; x.bill = b.b.name; x.c = b.b.cat; } }); imp = { ...imp, ...r }; drawImport(); };

/* ---------- Example household (never saved) ---------- */
function example() {
  const c = Object.fromEntries(COLS.map(k => [k, {}])), m0 = mk(today()), r = rng('home'), T = today(), at = (m, d) => `${m}-${p2(Math.min(d, dim(m)))}`; let n = 0; const add = (k, o) => { const id = 'x' + (++n); c[k][id] = { at: n, ...o }; return id; };
  const last = addM(m0, -6), B = [['Rent', 1450, 1, 'home'], ['Electric', 118, 9, 'util'], ['Internet', 65, 12, 'util', 1], ['Phones', 96, 17, 'util', 1], ['Car insurance', 142, 21, 'insu'], ['Netflix', 17.99, 6, 'subs', 1], ['Music', 11.99, 24, 'subs', 1], ['Gym', 45, 28, 'subs', 1], ['Water', 48, 30, 'util']].map(([name, amount, d, cat, auto]) => ({ id: add('bills', { name, amount, start: at(last, d), every: 'month', cat, auto: !!auto }), name, amount, d, cat }));
  const D = [['Visa card', 1150, 19.9, 45, 15, 2400], ['Car loan', 8600, 6.4, 285, 18, 14500], ['Store card', 3240, 27.5, 110, 26, 5200]].map(([name, bal, rate, min, d, orig]) => ({ id: add('debts', { name, bal, rate, min, start: at(last, d), orig }), name, min, d }));
  add('debts', { name: 'Family loan', bal: 600, rate: 0, min: 50, cur: set().cur === 'JOD' ? 'USD' : 'JOD', start: addD(T, 8), orig: 1000 });
  const I = [['Salary', 'Salary', 4600, 3, 2], ['Weekend catering', 'Side business', 850, 6, 6], ['Dividends', 'Dividends', 60, 3, 7]].map(([name, type, amount, hard, spread]) => ({ id: add('streams', { name, type, amount, status: 'now', hard, spread, start: 0, hours: 0, cost: 0 }), name, amount }));
  add('streams', { name: 'Rent out the spare room', type: 'Rental property', amount: 600, status: 'next', hard: 4, spread: 8, hours: 2, cost: 900, start: 2 }); add('streams', { name: 'Recipe book', type: 'Royalties', amount: 150, status: 'next', hard: 7, spread: 8, hours: 5, cost: 400, start: 7 });
  const tx = o => { const id = 'x' + (++n); c.tx[id] = { rows: [{ id, ...o }] }; };
  const day = +T.slice(8);
  for (let k = 5; k >= 0; k--) { const m = addM(m0, -k), cut = k ? 31 : day, hard = k === 3 ? 1.75 : k === 1 ? 1.1 : 1;
    I.forEach((s, i) => { if (cut >= 1 + i * 4) tx({ d: at(m, 1 + i * 4), n: s.name, a: Math.round(s.amount * (i === 1 ? .7 + r() * .55 : 1)), io: 'in', c: 'in', ref: `in:${s.id}@${m}` }); });
    B.forEach(b => { if (b.d <= cut - (k ? 0 : 1)) tx({ d: at(m, b.d), n: b.name, a: b.amount, io: 'out', c: b.cat, ref: `${b.id}@${at(m, b.d)}` }); });
    D.forEach(b => { if (b.d <= cut - (k ? 0 : 1)) tx({ d: at(m, b.d), n: b.name, a: b.min, io: 'out', c: 'debt', ref: `${b.id}@${at(m, b.d)}`, dd: Math.round(b.min * .6) }); });
    [['Corner market', 'groc', 92, 7], ['Costco', 'groc', 168, 2], ['Fuel', 'tran', 41, 4], ['Coffee stand', 'eat', 6.5, 9], ['Dinner out', 'eat', 58, 3], ['Pharmacy', 'heal', 24, 1], ['Amazon', 'shop', 47, 3], ['Gift for family', 'fam', 70, 1], ['Cinema', 'fun', 32, 1]].forEach(([nm, ca, a, t]) => { for (let i = 0; i < t; i++) { const d = 1 + Math.floor((i + r()) / t * 29); if (d <= cut) tx({ d: at(m, d), n: nm, a: +(a * (.75 + r() * .5) * (ca === 'shop' || ca === 'fun' ? hard * hard : hard)).toFixed(2), io: 'out', c: ca }); } });
    if (k < 3 && 11 <= cut) tx({ d: at(m, 11), n: k === 1 ? 'Late payment fee' : 'ATM fee', a: k === 1 ? 29 : 3.5, io: 'out', c: 'fees' }); }
  [['Family checking', 'checking', 3180], ['Savings', 'savings', 6400], ['401(k)', 'retire', 41200], ['Gold coins', 'gold', 2900], ['Crypto', 'crypto', 640]].forEach(([name, kind, bal]) => add('accounts', { name, kind, bal, upd: addD(T, -3) }));
  add('goals', { name: 'Emergency fund', target: 10000, saved: 6400, monthly: 300, by: '' }); add('goals', { name: 'Family trip', target: 4500, saved: 900, monthly: 250, by: addD(T, 270) });
  add('waits', { name: 'New sofa', price: 890, at0: addD(T, -19) }); add('waits', { name: 'Robot vacuum', price: 340, at0: addD(T, -41), off: true });
  const idea = (name, kind, stage, fill) => { const b = fitFor(name, kind).blocks.map(mkBlock); fill(l => b.find(x => x.l.startsWith(l))); add('ideas', { name, kind, stage, blocks: b, at: Date.now() - n * 1e6 }); };
  idea('Home bakery', 'Business', 'Planning', f => { f('Equipment').v = '2400'; f('Sales').v = '1900'; f('Ingredients').v = '620'; f('Rent').v = '0'; f('Staff').v = '0'; f('Permits').v[2].d = true; f('Where').v = 'From home'; f('How excited').v = 9; f('Best').v = 'Date cookies, cardamom buns, birthday cakes'; });
  idea('Small rental apartment', 'Property', 'Looking into it', f => { f('Down').v = '38000'; f('Closing').v = '6500'; f('Rent we').v = '1650'; f('Mortgage').v = '980'; f('Tax').v = '210'; f('Upkeep').v = '120'; f('Risk').v = 'Medium'; });
  idea('Gold, a little each year', 'Investment', 'Thinking', f => { f('Amount').v = '1500'; f('Form').v = 'Coins'; f('Risk').v = 'Medium'; });
  const b = { groc: 1000, eat: 220, shop: 150, tran: 200, fun: 60, home: 1450, subs: 80 }; c.meta.settings = { ...JSON.parse(JSON.stringify(DEF)), cur: set().cur, bold: set().bold, cats: DEF.cats.map(x => ({ ...x, b: b[x.id] || 0 })), extra: 150, hours: 6, capital: 2000 }; c.meta.settings.steps[0].d = true;
  return c;
}

/* ---------- Events ---------- */
const flash = t => { t.setAttribute('aria-pressed', t.getAttribute('aria-pressed') !== 'true'); hold = Date.now() + (calm() ? 0 : 620); };
const ACT = {
  settings: t => { V.dab = null; Sheet.open(t, settingsHTML(), { kind: 'settings', wide: true, after: () => V.dab = null }); if (!window.claude) $('#dl').hidden = false; window.claude?.use?.('downloads').then(d => { if (d && $('#dl')) $('#dl').hidden = false; }); },
  leave: () => { V.tab = 'home'; V.extra = V.strat = null; leaveExample(); }, example: () => { const o = { cur: $('#w-cur')?.value || 'USD', bold: V.dab || DEF.bold }; S.c.meta.settings = { ...DEF, ...o }; const c = example(); S.mode = 'example'; S.c = c; V.dab = null; V.extra = V.strat = null; go('home'); },
  start: () => { saveSet({ cur: $('#w-cur').value, bold: V.dab || DEF.bold }); V.dab = null; go('home'); },
  dab: t => { V.dab = t.dataset.v; document.documentElement.style.setProperty('--bold', PAINTS[V.dab]); $$('.dab', t.parentNode).forEach(d => d.setAttribute('aria-checked', d === t)); },
  add: t => { const k = t.dataset.kind; k ? openForm(k, t, t.dataset.type ? { type: t.dataset.type, name: t.dataset.type, status: on1() ? 'next' : 'now' } : {}) : openForm(HOMEOF[V.tab] || 'tx', t, {}, true); },
  swap: t => { const o = readForm(), n = o.name || o.n || ''; openForm(t.dataset.kind, null, { [F[t.dataset.kind].nk || 'name']: n }, true); Sheet.key = 'plus'; $('.big', sheetEl).focus({ preventScroll: true }); }, toideas: () => { Sheet.close(); nav('ideas'); setTimeout(() => $('#ask-in')?.focus(), 60); },
  close: () => Sheet.close(),
  edit: t => { const { kind, id } = t.dataset, d = kind === 'tx' ? txs().find(x => x.id === id) : S.c[kind][id] && { ...S.c[kind][id], id }; if (d) openForm(kind, t, d); },
  del: () => { const { kind, d } = form, n = d.name || d.n; const back = apply(kind === 'tx' ? [txEdit(d.doc, d.id, null), ...unpayOps(d)] : [{ col: kind, id: d.id, doc: null }]); paint(); Sheet.close(); toast(`${n} deleted`, () => apply(back)); },
  paybill: t => { const h = $('#f-ref'), was = h.value === t.dataset.ref, o = dues(mk(today())).find(x => x.ref === t.dataset.ref); h.value = was ? '' : o.ref; $$('.chip', t.parentNode).forEach(c => c.setAttribute('aria-pressed', c === t && !was)); if (!was) { $('#f-n').value = o.b.name; $('#f-a').value = o.amount; $('#f-c').value = o.b.cat; } },
  fchip: t => { $('#' + t.dataset.for).value = t.dataset.v; $$('.chip', t.parentNode).forEach(c => c.setAttribute('aria-checked', c === t)); only(); },
  paid: t => { flash(t); togglePaid(t.dataset.ref); },
  got: t => { flash(t); const { ref, id } = t.dataset, hit = txs().find(x => x.ref === ref), s = S.c.streams[id]; act([hit ? txEdit(hit.doc, hit.id, null) : txOp({ id: uid(), d: today(), n: s.name, a: s.amount, io: 'in', c: 'in', ref })], hit ? `${s.name} not received` : `${s.name} received`); },
  review: t => { flash(t); const s = set(), k = weekKey(), r = s.review[t.dataset.n], d = s.done[k] || []; saveSet({ done: { [k]: d.includes(r) ? d.filter(x => x !== r) : [...d, r] } }); },
  step: t => { flash(t); const s = set().steps.map((x, i) => i == t.dataset.n ? { ...x, d: !x.d } : x); saveSet({ steps: s }); },
  month: t => { V.m = addM(V.m, +t.dataset.v); paint(); }, slice: t => pickSlice(t.dataset.v), more: () => { V.more += 100; paint(); },
  arrange: t => Sheet.open(t, arrangeHTML(), { kind: 'arrange' }), show: t => { flash(t); hold = 0; saveSet({ home: set().home.map(h => h.k === t.dataset.k ? { ...h, on: !h.on } : h) }); },
  up: t => { const h = [...set().home], i = h.findIndex(x => x.k === t.dataset.k); if (i < 1) return; [h[i - 1], h[i]] = [h[i], h[i - 1]]; saveSet({ home: h }); const li = t.closest('li'); shift(() => li.previousElementSibling.before(li)); $$('#arr [data-act=up]').forEach((b, j) => { b.disabled = !j; b.style.opacity = j ? '' : .25; }); },
  contrib: t => { const g = { ...S.c.goals[t.dataset.id], id: t.dataset.id }; Sheet.open(t, `<form id="conform" data-id="${g.id}">${head(esc(g.name))}<label class="vh" for="con">Amount</label><input class="big" id="con" data-first inputmode="decimal" placeholder="${esc(money(g.monthly || 0))}" value="${g.monthly || ''}"><p class="soft" style="margin-top:12px">Counts as savings this month.</p><div class="foot"><span></span><button class="pill">Add it</button></div></form>`, { kind: 'con' }); },
  preset: t => { const [a, n] = t.dataset.v.split('|'); openForm('goals', t, { name: n, target: +a || '' }); },
  cat: t => Sheet.open(t, catSheet(t.dataset.id), { kind: 'cat' }), ignore: t => saveSet({ ignored: [...set().ignored, t.dataset.v] }, 'Kept. It won’t be listed again'),
  letgo: t => { const id = t.dataset.id, w = S.c.waits[id]; act([{ col: 'waits', id, doc: { ...w, off: true } }], `${money(w.price)} kept`); }, bought: () => { const { d } = form; const back = apply([{ col: 'waits', id: d.id, doc: null }, txOp({ id: uid(), d: today(), n: d.name, a: d.price, io: 'out', c: 'shop' })]); paint(); Sheet.close(); toast('Moved to spending', () => apply(back)); },
  way: t => { V.strat = t.dataset.v; drawDebt(); clearTimeout(V.t); V.t = setTimeout(() => saveSet({ strat: V.strat, extra: V.extra }), 600); },
  alldue: () => { V.allDue = true; paint(); },
  aimreset: () => { V.aim = null; saveSet({ aim: { ...DEF.aim } }); },
  showcur: t => { const k = t.dataset.v, on = shown(), next = on.includes(k) ? on.filter(x => x !== k) : [...on, k]; if (!next.length) return toast('Keep at least one currency'); saveSet({ show: next }); },
  fxreset: () => { saveSet({ fx: {} }); },
  room: t => { const s = set(); Sheet.open(t, `<form id="roomform">${head('Room to build')}<div class="pair"><label class="field"><span>Free hours a week</span><input id="r-h" inputmode="decimal" value="${s.hours || ''}"></label><label class="field"><span>Money you could use</span><input id="r-c" inputmode="decimal" value="${s.capital || ''}"></label></div><div class="foot"><span></span><button class="pill">Save</button></div></form>`, { kind: 'room' }); },
  ikind: t => { I.kind = t.dataset.v; $$('[data-act=ikind]').forEach(c => c.setAttribute('aria-pressed', c === t)); reIdeas(); }, idea: t => { openIdea(t.dataset.id, t); aiButton(); Sheet.fit(); },
  import: t => { imp = { rows: [], text: '' }; Sheet.open(t, importHTML(), { kind: 'import', wide: true }); }, impon: t => { imp.rows[t.dataset.n].on ^= 1; const y = $('.imp').scrollTop; drawImport(); $('.imp').scrollTop = y; }, impdmy: () => { imp.force = !imp.dmy; reparse(); }, impflip: () => { imp.flip = !imp.flip; reparse(); },
  impsave: () => { const rows = imp.rows.filter(r => r.on).map(({ on, dup, bill, ...r }) => r), ops = [], owes = {}; rows.forEach(r => { const k = r.ref?.split('@')[0], d = S.c.debts[k]; if (!d) return; const bal = owes[k] ?? d.bal; r.dd = +Math.min(bal, Math.max(0, conv(r.a, set().cur, debtCur(d)) - bal * (+d.rate || 0) / 1200)).toFixed(2); owes[k] = +(bal - r.dd).toFixed(2); }); Object.entries(owes).forEach(([k, bal]) => ops.push({ col: 'debts', id: k, doc: { ...S.c.debts[k], bal } })); for (let i = 0; i < rows.length; i += 400) ops.push({ col: 'tx', id: uid() + i, doc: { rows: rows.slice(i, i + 400) } }); const ms = rows.map(r => mk(r.d)).sort(); if (!ms.includes(V.m)) V.m = ms.at(-1); const back = apply(ops); paint(); Sheet.close(); toast(`${rows.length} added`, () => apply(back)); },
  addcat: () => { $('#cats').insertAdjacentHTML('beforeend', catRow({ id: uid(), n: '', g: 'want', b: 0 })); Sheet.fit(); $('#cats').lastElementChild.querySelector('input').focus(); }, rmcat: t => { t.closest('.cat').remove(); Sheet.fit(); },
  copy: () => navigator.clipboard.writeText(backup()).then(() => toast('Backup copied. Paste it somewhere safe'), () => toast('Copying was blocked here')),
  save: async () => { if (!window.claude) return saveFile(); try { const d = await window.claude.use('downloads'); await d.save({ filename: `our-money-${today()}.json`, data: backup() }); } catch { toast('The download did not go through'); } },
  restore: () => { $('#rest').hidden = false; Sheet.fit(); $('#s-rest').focus(); },
  dorestore: () => { try { const j = JSON.parse($('#s-rest').value), ops = COLS.flatMap(k => Object.entries(j[k] || {}).filter(([id, d]) => /^[\w.~:@+-]+$/.test(id) && d && typeof d === 'object').map(([id, doc]) => ({ col: k, id, doc }))); if (!ops.length) throw 0; const back = apply(ops); Sheet.close(); toast(`${ops.length} things restored`, () => apply(back)); } catch { toast('That doesn’t look like a backup from here'); } },
};
const on1 = () => list('streams').some(s => s.status === 'now');
const backup = () => JSON.stringify(S.c);
const reIdeas = () => { const all = list('ideas'); $('#ilist').innerHTML = ideaRows(all); };
document.addEventListener('click', e => { const tab = e.target.closest('[data-tab]'); if (tab) return nav(tab.dataset.tab); const t = e.target.closest('[data-act]'); if (t && !t.disabled) ACT[t.dataset.act]?.(t, e); });
document.addEventListener('submit', e => {
  e.preventDefault(); const id = e.target.id;
  if (id === 'form') saveForm(); if (id === 'setform') saveSettings();
  if (id === 'catform') { const b = Math.abs(num($('#c-b').value)), c = e.target.dataset.id; if (b !== cat(c).b) saveSet({ cats: set().cats.map(x => x.id === c ? { ...x, b } : x) }); Sheet.close(); }
  if (id === 'roomform') { saveSet({ hours: num($('#r-h').value), capital: num($('#r-c').value) }); Sheet.close(); }
  if (id === 'conform') { const a = Math.abs(num($('#con').value)), g = S.c.goals[e.target.dataset.id]; if (!a) return; const back = apply([{ col: 'goals', id: e.target.dataset.id, doc: { ...g, saved: +(num(g.saved) + a).toFixed(2) } }, txOp({ id: uid(), d: today(), n: g.name, a, io: 'out', c: 'save' })]); paint(); Sheet.close(); toast(`${money(a)} towards ${g.name}`, () => apply(back)); }
  if (id === 'ask') { const n = I.draft.trim(); if (!n) return; const f = fitFor(n), nid = uid(), go = $('.go', e.target); act([{ col: 'ideas', id: nid, doc: { name: n[0].toUpperCase() + n.slice(1), kind: f.kind, stage: STAGES[0], blocks: f.blocks.map(mkBlock), at: Date.now() } }]); I.draft = ''; I.kind = 'All'; I.stage = ''; I.extra = {}; openIdea(nid, go); aiButton(); $('#ask-in').value = ''; $('#fits').innerHTML = fitsHTML(); paint(); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'extra') { V.extra = +t.value; drawDebt(); clearTimeout(V.t); V.t = setTimeout(() => saveSet({ extra: V.extra, strat: V.strat }), 700); }
  if (t.dataset.aim) moveAim(t.dataset.aim, +t.value);
  if (t.id === 'waitd') moveWait(t);
  if (t.id === 'q') { V.q = t.value; $('#txl').innerHTML = txRows(inMonth(V.m)); }
  if (t.id === 'ask-in') { const a = fitsHTML(); I.draft = t.value; $('.go').disabled = !t.value.trim(); const b = fitsHTML(); if (a !== b) $('#fits').innerHTML = b; }
  if (t.id === 'imp-t') { imp.text = t.value; imp.force = undefined; clearTimeout(V.p); V.p = setTimeout(reparse, 250); }
  if (t.type === 'range' && $(`[data-o="${t.id}"]`)) { t.style.setProperty('--p', (t.value - 1) / 9 * 100 + '%'); $(`[data-o="${t.id}"]`).textContent = t.value; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.aim && V.aim) { const aim = V.aim; V.aim = V.grab = null; saveSet({ aim }); }
  if (t.id === 'waitd') saveSet({ waitDays: +t.value });
  if (t.id === 'morecur' && t.value) { const k = t.value; t.blur(); saveSet({ show: [...shown(), k] }); }
  if (t.dataset.fx) { const k = t.dataset.fx, main = set().cur, x = Math.abs(num(t.value)); if (x > 0) saveSet({ fx: { ...set().fx, ...(k === 'USD' ? { [main]: x } : { [k]: perUSD(main) / x }) } }); else t.value = +(perUSD(main) / perUSD(k)).toPrecision(5); }
  if (t.dataset.imp) imp.rows[t.dataset.imp].c = t.value;
  if (t.id === 'imp-f' && t.files[0]) t.files[0].text().then(x => { imp.text = x; $('#imp-t').value = x.slice(0, 4000); reparse(); });
  if (t.id === 's-file' && t.files[0]) t.files[0].text().then(x => { $('#s-rest').value = x; });
  if (t.id === 'f-type' && form?.isNew) [['hard', 0], ['spread', 1]].forEach(([k, i]) => { const e = $('#f-' + k); e.value = TYPES[t.value][i]; e.dispatchEvent(new Event('input', { bubbles: true })); });
  if (t.id === 'f-stage' && t.dataset.f) { I.stage = t.value; reIdeas(); } else if (t.id === 'f-sort') { I.sort = t.value; reIdeas(); } else if (/^f-x\d/.test(t.id)) { I.extra[t.dataset.f] = t.value; reIdeas(); }
});

/* A new version of the page reloads it: bring back the section, the example and a half-filled form */
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ tab: V.tab, m: V.m, ex: S.mode === 'example' ? S.c : null, draft: I.draft, form: Sheet.on && form && Sheet.kind === 'form' ? { kind: form.kind, d: { ...form.d, ...readForm() }, pick: form.pick } : null }));
function start(d = {}) {
  V.tab = d.tab || (TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home'); if (d.m) V.m = d.m; I.draft = d.draft || '';
  boot(d).then(() => { if (d.form) { const t = setInterval(() => { if (S.ready) { clearInterval(t); openForm(d.form.kind, null, d.form.d, d.form.pick); } }, 100); } });
}
hot?.ready ? hot.ready(start) : start(hot?.data || {});
document.fonts?.ready.then(() => { stroke(); });

/* On phones the + steps aside while reading down, and springs back on the way up */
let lastY = 0; addEventListener('scroll', () => { const y = scrollY, d = y - lastY; if (Math.abs(d) < 8) return; lastY = y; const away = d > 0 && y > 120 && y < document.documentElement.scrollHeight - innerHeight - 40; $('#plus').classList.toggle('away', away); $('#help').classList.toggle('away', away); }, { passive: true });
/* First use of a date picker is slow to draw, so draw one early, out of sight */
setTimeout(() => { const w = document.createElement('div'); w.className = 'warm'; w.inert = true; w.innerHTML = '<div class="field"><input type="date"><select><option>x</option></select></div>'; document.body.append(w); setTimeout(() => w.remove(), 1500); }, 1200);

if (!window.claude) navigator.storage?.persist?.().catch(() => { });
