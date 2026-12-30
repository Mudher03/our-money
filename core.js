/* Core: helpers, dates, money maths, storage, paint, motion. No DOM building for views here. */
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const sum = (a, f = x => x) => a.reduce((t, x) => t + (+f(x) || 0), 0);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/* Reads "1,250.50", "$40", "(12.00)" and Arabic digits */
function num(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  let s = String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').trim();
  const neg = /^\(.*\)$/.test(s) || /^[^\d]*[-−]/.test(s) || /\d\s*-$/.test(s);
  s = s.replace(/[^\d.,]/g, '');
  if (/,\d{1,2}$/.test(s) && !/\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s.replace(/,/g, '')) || 0;
  return neg ? -n : n;
}

/* ---------- Dates (always local) ---------- */
const p2 = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const pd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d || 1); };
const today = () => ymd(new Date());
const mk = s => String(s).slice(0, 7);
const addM = (m, n) => { const d = pd(m + '-01'); d.setMonth(d.getMonth() + n); return mk(ymd(d)); };
const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const dim = m => { const d = pd(m + '-01'); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
const gap = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const fd = (s, o) => pd(s).toLocaleDateString('en', o || { month: 'short', day: 'numeric' });
const mname = (m, long) => fd(m + '-01', long ? { month: 'long', year: 'numeric' } : { month: 'short' });
const when = s => { const g = gap(today(), s); return g === 0 ? 'Today' : g === 1 ? 'Tomorrow' : g === -1 ? 'Yesterday' : g > 1 && g < 7 ? fd(s, { weekday: 'long' }) : fd(s); };
const weekKey = () => { const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); };

/* ---------- Defaults ---------- */
const PAINTS = { Persimmon: '#ec5a1b', Marigold: '#f0a81c', Rose: '#ec6f91', Sky: '#4fa2dc', Jade: '#36ad84' };
const CURS = ['USD', 'AED', 'AUD', 'CAD', 'EGP', 'EUR', 'GBP', 'INR', 'IQD', 'JOD', 'KWD', 'QAR', 'SAR', 'TRY'];
const GROUPS = { need: 'Needs', want: 'Wants', save: 'Savings and debt' };
const HOME = { next: 'Coming up', trend: 'In and out', where: 'Where it went', accounts: 'Accounts', goals: 'Goals', review: 'Weekly review' };
const DEF = {
  house: 'Our money', cur: 'USD', bold: 'Persimmon',
  aim: { need: 50, want: 30, save: 20 }, waitDays: 30, show: null, fx: {},
  cats: [['home', 'Home', 'need'], ['groc', 'Groceries', 'need'], ['util', 'Utilities', 'need'], ['tran', 'Transport', 'need'], ['heal', 'Health', 'need'], ['insu', 'Insurance', 'need'], ['fam', 'Family and giving', 'need'], ['eat', 'Eating out', 'want'], ['shop', 'Shopping', 'want'], ['subs', 'Subscriptions', 'want'], ['fun', 'Fun', 'want'], ['fees', 'Fees', 'want'], ['debt', 'Debt payments', 'save'], ['save', 'Savings', 'save'], ['other', 'Other', 'want']].map(([id, n, g]) => ({ id, n, g, b: 0 })),
  home: Object.keys(HOME).map(k => ({ k, on: true })),
  review: ['Log or paste this week’s spending (4 min)', 'Tick off the bills you paid (2 min)', 'Look at what is due next (2 min)', 'Update account balances (3 min)', 'Check “Worth a look” in Spend (2 min)', 'Move something towards a goal (2 min)'],
  done: {}, kinds: ['Business', 'Investment', 'Property'], ignored: [], extra: 0, strat: 'aval', hours: 0, capital: 0,
  steps: [{ t: 'List every place money comes from', d: false }, { t: 'Know how many months you could cover without the biggest one', d: false }, { t: 'Pick one new stream to start', d: false }, { t: 'Set aside weekly hours for it', d: false }, { t: 'Save its first income instead of spending it', d: false }],
};
const COLS = ['bills', 'tx', 'debts', 'accounts', 'goals', 'streams', 'ideas', 'waits', 'meta'];

/* ---------- Store ----------
   mode: 'db' (shared, saved with the page), 'local' (this browser), 'example' (nothing saved) */
const S = { mode: 'boot', c: Object.fromEntries(COLS.map(k => [k, {}])), db: null, ready: false };
const LS = 'our-money-v1';
const set = () => ({ ...DEF, ...(S.c.meta.settings || {}) });
const list = k => Object.entries(S.c[k]).map(([id, d]) => ({ ...d, id }));
const txs = () => { const o = []; for (const [doc, d] of Object.entries(S.c.tx)) (d.rows || []).forEach(r => o.push({ ...r, doc })); return o; };
const started = () => !!S.c.meta.settings || COLS.some(k => Object.keys(S.c[k]).length);
const strip = o => { const d = JSON.parse(JSON.stringify(o)); delete d.id; delete d.doc; return d; };

const chain = {};
function persist(ops) {
  if (S.mode === 'local') { try { localStorage.setItem(LS, JSON.stringify(S.c)); } catch { toast('This browser would not save that. Copy a backup from Settings.'); } }
  if (S.mode === 'db') for (const { col, id, doc } of ops) {
    const key = col + '/' + id, ref = S.db.doc(key);
    const run = () => doc ? ref.set(doc) : ref.delete();
    chain[key] = (chain[key] || Promise.resolve()).then(run)
      .catch(e => e?.code === 'unavailable' ? new Promise(r => setTimeout(r, 700 + Math.random() * 600)).then(run) : Promise.reject(e))
      .catch(e => toast(e?.code === 'invalid_argument' ? 'Not saved. You may only have viewing access here.' : e?.code === 'quota_exceeded' ? 'Not saved. Storage is full.' : 'Not saved. Check the connection and try again.'));
  }
}
/* One user action = one list of ops. Returns the ops that undo it. */
function apply(ops) {
  const back = ops.map(({ col, id }) => ({ col, id, doc: S.c[col][id] ? JSON.parse(JSON.stringify(S.c[col][id])) : null })).reverse();
  for (const { col, id, doc } of ops) doc ? S.c[col][id] = strip(doc) : delete S.c[col][id];
  persist(ops.map(o => ({ ...o, doc: o.doc && strip(o.doc) })));
  render();
  return back;
}
function act(ops, msg) { const back = apply(ops); if (msg) toast(msg, () => apply(back)); }
const saveSet = (patch, msg) => act([{ col: 'meta', id: 'settings', doc: { ...set(), ...patch } }], msg);
const txOp = r => ({ col: 'tx', id: r.id, doc: { rows: [r] } });
/* Remove or replace one row, whichever document holds it */
function txEdit(docId, rowId, next) {
  const rows = S.c.tx[docId].rows.flatMap(r => r.id === rowId ? (next ? [next] : []) : [r]);
  return { col: 'tx', id: docId, doc: rows.length ? { rows } : null };
}

async function boot(hot) {
  paintSetup();
  if (hot?.ex) { S.mode = 'example'; S.c = hot.ex; S.ready = true; return render(true); }
  if (!window.claude?.use) return local();
  const slow = setTimeout(() => { if (!S.ready) $('.loading') && ($('.loading').textContent = 'Still connecting. Your numbers will appear here as soon as they load.'); }, 10000);
  const db = await window.claude.use('db').catch(() => null);
  if (!db) { clearTimeout(slow); return local(true); }
  S.db = db; const wait = new Set(COLS); let live = {};
  const done = k => { wait.delete(k); if (!wait.size && !S.ready) { clearTimeout(slow); S.ready = true; if (S.mode === 'boot') { S.mode = 'db'; S.c = live; render(true); } } };
  for (const k of COLS) { live[k] = {};
    db.collection(k).onSnapshot(s => {
      live[k] = Object.fromEntries(s.docs.map(d => [d.id, d.data()]));
      if (S.mode === 'db') { S.c[k] = { ...live[k] }; render(); }
      if (!s.metadata.fromCache || s.size) done(k);
    }, () => { done(k); note('Live updates stopped. Reload to see the latest.'); });
  }
  S.live = () => live;
}
function local(signedOut) {
  try { const j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j) for (const k of COLS) S.c[k] = j[k] || {}; } catch { }
  S.mode = 'local'; S.signedOut = signedOut; S.ready = true; render(true);
}
function leaveExample() { S.c = Object.fromEntries(COLS.map(k => [k, {}])); if (S.db) { S.mode = 'db'; S.c = { ...S.live() }; render(true); } else local(S.signedOut); }

/* ---------- Money ---------- */
function money(n, o = {}) {
  n = +n || 0; const cur = o.cur || set().cur, big = Math.abs(n) >= 1000 || Number.isInteger(+n.toFixed(2)) || o.round;
  const f = new Intl.NumberFormat('en', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', minimumFractionDigits: big ? 0 : 2, maximumFractionDigits: big ? 0 : 2, notation: o.short && Math.abs(n) >= 10000 ? 'compact' : 'standard' });
  return (o.sign && n > 0 ? '+' : '') + f.format(n).replace('-', '−');
}
/* Currencies. Every rate is "units for one US dollar": today's from the web, or the one typed in, which wins. */
const FX = { USD: 1, AED: 3.6725, AUD: 1.53, CAD: 1.39, EGP: 47.6, EUR: .938888, GBP: .783694, INR: 88, IQD: 1513.2, JOD: .709, KWD: .307, QAR: 3.64, SAR: 3.75, TRY: 42 }, FXK = 'our-money-rates';
let fxDay = null; try { const j = JSON.parse(localStorage.getItem(FXK)); if (j?.r) { Object.assign(FX, j.r); fxDay = j.d; } } catch { }
const perUSD = k => k === 'USD' ? 1 : +set().fx[k] || FX[k] || 1;
const conv = (n, from, to = set().cur) => from === to ? +n || 0 : (+n || 0) / perUSD(from) * perUSD(to);
const curName = k => { try { return new Intl.DisplayNames('en', { type: 'currency' }).of(k); } catch { return k; } };
let fxAsked = false;
async function freshRates() {
  if (fxAsked || fxDay === today()) return; fxAsked = true;
  try {
    const j = await (await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(9000), credentials: 'omit', referrerPolicy: 'no-referrer' })).json(); if (j.result !== 'success') return;
    const r = Object.fromEntries(CURS.filter(k => j.rates[k] > 0).map(k => [k, j.rates[k]])); Object.assign(FX, r); fxDay = today();
    try { localStorage.setItem(FXK, JSON.stringify({ d: fxDay, r })); } catch { } render();
  } catch { }
}
/* Debts keep the currency they were written in (own). bal, min and orig here are in the main currency, so they can be added up. */
const debtCur = d => d.cur || set().cur;
const inMain = d => { const k = debtCur(d), to = n => k === set().cur ? +n || 0 : +conv(n, k).toFixed(2); return { ...d, cur: k, rate: +d.rate || 0, own: { bal: +d.bal || 0, min: +d.min || 0 }, bal: to(d.bal), min: to(d.min), orig: to(d.orig) }; };
const owed = () => list('debts').map(inMain);
const EVERY = { month: 'Every month', week: 'Every week', two: 'Every two weeks', quarter: 'Every 3 months', year: 'Every year', once: 'Just once' };
const PERMONTH = { month: 1, week: 52 / 12, two: 26 / 12, quarter: 1 / 3, year: 1 / 12, once: 0 };
const cat = id => set().cats.find(c => c.id === id) || { id, n: 'Other', g: 'want', b: 0 };

function dates(b, m) {
  const out = [], first = m + '-01', last = m + '-' + p2(dim(m));
  if (!b.start || mk(b.start) > m) return out;
  if (b.every === 'once') return mk(b.start) === m ? [b.start] : [];
  if (b.every === 'week' || b.every === 'two') {
    const n = b.every === 'week' ? 7 : 14; let d = b.start; const g = gap(d, first);
    if (g > 0) d = addD(d, Math.ceil(g / n) * n);
    for (; d <= last; d = addD(d, n)) out.push(d);
    return out;
  }
  const step = { month: 1, quarter: 3, year: 12 }[b.every] || 1, a = pd(b.start), t = pd(first);
  if (((t.getFullYear() - a.getFullYear()) * 12 + t.getMonth() - a.getMonth()) % step === 0) out.push(m + '-' + p2(Math.min(a.getDate(), dim(m))));
  return out;
}
/* Bills plus debt minimums, each with its payment if there is one */
function dues(m) {
  const paid = Object.fromEntries(txs().filter(t => t.ref).map(t => [t.ref, t]));
  const src = [...list('bills'), ...owed().filter(d => d.start).map(d => ({ ...d, amount: d.min, every: 'month', cat: 'debt', debt: true }))];
  return src.flatMap(b => dates(b, m).map(d => { const ref = b.id + '@' + d; return { b, d, ref, pay: paid[ref], amount: paid[ref] ? paid[ref].a : b.debt ? Math.min(b.amount, b.bal) : b.amount }; }))
    .filter(o => o.pay || !(o.b.debt && o.b.bal <= 0)).sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0);
}
const inMonth = m => txs().filter(t => mk(t.d) === m);
function month(m) {
  const t = inMonth(m), out = t.filter(x => x.io !== 'in'), spent = sum(out, x => x.a), got = sum(t.filter(x => x.io === 'in'), x => x.a);
  const now = mk(today()), plan = sum(list('streams').filter(s => s.status === 'now'), s => s.amount);
  const income = m >= now ? Math.max(plan, got) : got, due = m >= now ? sum(dues(m).filter(o => !o.pay), o => o.amount) : 0;
  const by = {}; out.forEach(x => by[x.c] = (by[x.c] || 0) + x.a);
  return { income, got, spent, due, by, saved: by.save || 0, left: income - spent - due };
}
/* A debt payment lowers the balance by whatever is left after this month's interest. dd is that part, in the debt's own currency. */
const debtOp = (id, by) => { const d = S.c.debts[id]; return { col: 'debts', id, doc: { ...d, bal: +Math.max(0, d.bal + by).toFixed(2) } }; };
function payOps(row) {
  const id = row.ref?.split('@')[0], d = S.c.debts[id]; if (!d) return [];
  row.dd = +Math.min(d.bal, Math.max(0, conv(row.a, set().cur, debtCur(d)) - d.bal * (+d.rate || 0) / 1200)).toFixed(2);
  return [debtOp(id, -row.dd)];
}
const unpayOps = row => row?.dd && S.c.debts[row.ref?.split('@')[0]] ? [debtOp(row.ref.split('@')[0], row.dd)] : [];
function togglePaid(ref) {
  const [id, d] = ref.split('@'), hit = txs().find(t => t.ref === ref), debt = S.c.debts[id], b = S.c.bills[id] || debt;
  if (hit) return act([txEdit(hit.doc, hit.id, null), ...unpayOps(hit)], `${b?.name || 'Bill'} marked unpaid`);
  if (!b) return;
  const m = debt && inMain(debt), row = { id: uid(), d: d > today() ? today() : d, n: b.name, a: +(debt ? Math.min(m.min, m.bal) : b.amount), io: 'out', c: debt ? 'debt' : b.cat, ref }, more = payOps(row);
  act([txOp(row), ...more], debt ? `Paid. ${b.name} is now about ${money(debt.bal - row.dd, { cur: debtCur(debt) })}` : `${b.name} paid and added to spending`);
}
/* Spending that is really a bill: same name, about the same amount, near the day it was due */
const plain = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function billFor(row, used = new Set()) {
  if (row.io === 'in' || row.ref) return null; const n = plain(row.n), m = mk(row.d);
  return [addM(m, -1), m, addM(m, 1)].flatMap(dues).filter(o => {
    if (o.pay || used.has(o.ref)) return false; const k = plain(o.b.name), same = n === k, inside = k.length > 3 && ` ${n} `.includes(` ${k} `) || n.length > 3 && ` ${k} `.includes(` ${n} `);
    return (same || inside) && Math.abs(row.a - o.amount) <= Math.max(1, o.amount * (same ? .4 : .15)) && Math.abs(gap(o.d, row.d)) <= ({ week: 3, two: 6 }[o.b.every] || 14);
  }).sort((x, y) => Math.abs(gap(x.d, row.d)) - Math.abs(gap(y.d, row.d)))[0] || null;
}

/* Debt payoff. strat: snow (smallest first), aval (highest rate first), hyb (one quick win, then highest rate), min (minimums only) */
function payoff(debts, extra, strat) {
  const L = debts.filter(d => d.bal > 0).map(d => ({ id: d.id, name: d.name, b: +d.bal, r: (+d.rate || 0) / 1200, m: +d.min || 0 }));
  const budget = sum(L, x => x.m) + (strat === 'min' ? 0 : extra), line = [sum(L, x => x.b)], cleared = [];
  const quick = [...L].sort((a, b) => a.b - b.b)[0]; let interest = 0, first = {}, t = 0;
  while (sum(L, x => x.b) > .005 && t < 600) {
    t++; let pot = budget;
    for (const x of L) { const i = x.b * x.r; x.b += i; interest += i; }
    const give = (x, a) => { a = Math.min(a, x.b, pot); x.b -= a; pot -= a; if (t === 1) first[x.id] = (first[x.id] || 0) + a; };
    for (const x of L) give(x, x.m);
    if (strat !== 'min') {
      const o = L.filter(x => x.b > .005).sort(strat === 'snow' ? (a, b) => a.b - b.b : (a, b) => b.r - a.r || a.b - b.b);
      if (strat === 'hyb' && quick.b > .005) o.sort((a, b) => (b === quick) - (a === quick));
      for (const x of o) give(x, pot);
    }
    for (const x of L) if (x.b <= .005 && !cleared.some(c => c.id === x.id)) cleared.push({ id: x.id, name: x.name, t });
    line.push(sum(L, x => x.b));
  }
  const never = sum(L, x => x.b) > .005;
  return { months: never ? Infinity : t, interest: never ? Infinity : interest, line, cleared, first, end: never ? null : addM(mk(today()), t) };
}

/* Where money leaks: fees, subscriptions, small repeat buys, budgets gone over */
const FEE = /\b(fee|fees|overdraft|late charge|atm|interest charge|service charge|maintenance charge|foreign transaction|nsf)\b/i;
function leaks() {
  const s = set(), since = addD(today(), -90), recent = txs().filter(t => t.io !== 'in' && t.d > since), out = [];
  const span = clamp(Math.ceil((gap(recent.reduce((a, t) => t.d < a ? t.d : a, today()), today()) + 1) / 30), 1, 3);
  const isFee = t => t.c === 'fees' || FEE.test(t.n), fees = recent.filter(isFee);
  if (fees.length) out.push({ k: 'fees', n: `${fees.length} bank or late ${fees.length > 1 ? 'fees' : 'fee'}`, why: [...new Set(fees.map(f => f.n))].slice(0, 3).join(', '), save: sum(fees, f => f.a) / span, how: 'Easy: call and ask for them back' });
  list('bills').filter(b => b.cat === 'subs' && b.every !== 'once').forEach(b => out.push({ k: 'sub-' + b.id, n: b.name, why: 'Subscription. Still used?', save: b.amount * PERMONTH[b.every], how: 'Easy: cancel or pause' }));
  const reps = {}; recent.filter(t => t.d > addD(today(), -30) && t.a < 20 && !t.ref && !isFee(t)).forEach(t => (reps[t.n.toLowerCase().trim()] ||= []).push(t));
  Object.values(reps).filter(r => r.length >= 4).forEach(r => out.push({ k: 'rep-' + r[0].n.toLowerCase(), n: r[0].n, why: `${r.length} small buys in 30 days`, save: sum(r, t => t.a) / 2, how: 'Medium: halve it' }));
  const by = month(mk(today())).by;
  s.cats.filter(c => c.b > 0 && (by[c.id] || 0) > c.b).forEach(c => out.push({ k: 'over-' + c.id, n: c.n + ' is over budget', why: `${money(by[c.id])} of ${money(c.b)}`, save: by[c.id] - c.b, how: 'Medium: bring it back to budget' }));
  return { fees, all: out.filter(l => !s.ignored.includes(l.k) && l.save >= 1).sort((a, b) => b.save - a.save) };
}
function goalForecast(g) {
  const need = g.target - g.saved; if (need <= 0) return { txt: 'Reached', n: 0 };
  if (!(g.monthly > 0)) return { txt: 'Set a monthly amount to see a date', n: null };
  const n = Math.ceil(need / g.monthly), end = addM(mk(today()), n), late = g.by && end > mk(g.by);
  return { n, late, txt: `${money(g.monthly)} a month gets there in ${mname(end, true)}` + (late ? `. For ${mname(mk(g.by), true)}, save ${money(Math.ceil(need / Math.max(1, monthsTo(g.by))))} a month` : '') };
}
const monthsTo = d => { const a = new Date(), b = pd(d); return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); };

/* ---------- Paint: blots are drawn from a seed, so each one keeps its shape ---------- */
function rng(seed) { let h = 1779033703; for (const c of String(seed)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; } return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function curve(P) { let d = `M${P[0].map(n => n.toFixed(1))}`; const n = P.length; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], e = P[(i + 2) % n]; d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(v => v.toFixed(1))}`; } return d + 'Z'; }
function wob(r, R, amp, n = 30) { const a = r() * 7, b = r() * 7, c = r() * 7; return curve(Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, k = R * (1 + amp * (Math.sin(2 * t + a) * .5 + Math.sin(3 * t + b) * .4 + Math.sin(5 * t + c) * .22) + (r() - .5) * amp * .55); return [Math.cos(t) * k, Math.sin(t) * k]; })); }
function blot(seed, o = {}) {
  const r = rng(seed), c = o.color || 'var(--bold)'; let s = '';
  if (o.big) for (let i = 0; i < 9; i++) { const t = r() * 6.3, d = 88 + r() * 26, z = 1 + r() * r() * 6; s += `<path d="${wob(r, z, .3, 9)}" transform="translate(${Math.cos(t) * d} ${Math.sin(t) * d})" fill="${c}"/>`; }
  s += `<path d="${wob(r, 84, .16)}" fill="${c}" opacity=".45"/><path d="${wob(r, 79, .15)}" fill="${c}" opacity=".8"/><path d="${wob(r, 73, .12)}" fill="${c}"/>`;
  if (o.big || o.grain) s += `<path d="${wob(rng(seed + 'g'), 80, .12)}" fill="url(#grain)"/>`;
  return `<svg viewBox="-100 -100 200 200" aria-hidden="true">${s}</svg>`;
}
function hoop(seed) { const r = rng(seed); return `<path d="${wob(r, 74, .06, 18)}" fill="none" stroke="var(--stone)" stroke-width="2.4"/>`; }
const tick = (on, attrs, label) => `<button class="tick" aria-pressed="${!!on}" ${attrs} aria-label="${esc(label)}"><svg viewBox="0 0 32 32" aria-hidden="true"><circle class="ring" cx="16" cy="16" r="12.5"/><path class="fill" d="M16 1.6c5.6-.6 10.4 2.400 12.700 6.700 2.300 4.200 2.300 10-.6 14.200-2.800 4.300-7.300 7.200-12.300 6.900C10 29.200 5 26.300 3 21.700 1 17 1.600 11 4.700 7.200 7.500 3.700 11.400 2 16 1.600Z"/><path class="ck" d="M10 16.600l4.200 4.200L22.400 12"/></svg></button>`;
function paintSetup() {
  const mkc = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); return c.toDataURL('image/png'); };
  /* Plaster: soft mottling plus fine grain, tiles seamlessly */
  const wall = mkc(512, (g, n) => {
    /* Slow waves that repeat exactly at the tile's edge, with grain on top so no banding shows */
    const r = rng('wall'), im = g.createImageData(n, n), D = im.data, T = 2 * Math.PI / n;
    const W = Array.from({ length: 12 }, () => { const a = Math.round(r() * 10 - 5), b = Math.round(r() * 10 - 5); return [a, b, r() * 6.3, 1 / (1 + Math.hypot(a, b) * .45)]; });
    for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
      let v = 0; for (const w of W) v += Math.sin((w[0] * x + w[1] * y) * T + w[2]) * w[3];
      const q = r(), d = v * 1.5 + (r() + r() - 1) * 7 + (q > .992 ? -13 * r() : q < .006 ? 11 * r() : 0);
      D[o] = 228 + d; D[o + 1] = 224 + d; D[o + 2] = 216 + d * .96; D[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(80,66,48,${.03 + r() * .06})`; g.lineWidth = .6; const x = 20 + r() * (n - 40), y = 20 + r() * (n - 40); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + r() * 16 - 8, y + r() * 16 - 8, x + r() * 26 - 13, y + r() * 26 - 13); g.stroke(); }
  });
  document.documentElement.style.setProperty('--plaster', `url(${wall})`);
  /* Dry pigment for the blots */
  $('#grainimg').setAttribute('href', mkc(240, (g, n) => { const r = rng('pigment'); for (let i = 0; i < 9000; i++) { const a = r(); g.fillStyle = a > .42 ? `rgba(255,240,222,${r() * .3})` : `rgba(90,24,0,${r() * .17})`; const z = r() > .96 ? 2.4 : 1.1; g.fillRect(r() * n, r() * n, z, z); } }));
}

/* ---------- Motion ---------- */
/* A spring you can redirect mid-flight: .to(x) keeps the current position and speed */
function spring({ x = 0, v = 0, to = 1, damp = 1, resp = .38, on, done }) {
  const s = { x, v, target: to, live: true }; let last = 0;
  const end = () => { s.live = false; s.x = s.target; s.v = 0; on(s.x); s.done?.(); };
  s.done = done;
  const step = now => {
    if (!s.live) return; const dt = Math.min(.5, (now - (last || now - 16)) / 1000); last = now;
    const w = 2 * Math.PI / s.resp, n = Math.max(4, Math.ceil(dt / .004)), h = dt / n;
    for (let i = 0; i < n; i++) { s.v += (-w * w * (s.x - s.target) - 2 * s.damp * w * s.v) * h; s.x += s.v * h; }
    if (Math.abs(s.x - s.target) < .0012 && Math.abs(s.v) < .012) return end();
    on(s.x); requestAnimationFrame(step);
  };
  s.damp = damp; s.resp = resp;
  s.to = (t, o = {}) => { s.target = t; if ('v' in o) s.v = o.v; if (o.resp) s.resp = o.resp; if (o.damp) s.damp = o.damp; if ('done' in o) s.done = o.done; if (calm() || document.hidden) return end(); if (!s.live) { s.live = true; last = 0; requestAnimationFrame(step); } };
  s.stop = () => s.live = false;
  if (calm() || document.hidden) setTimeout(end); else requestAnimationFrame(step);
  return s;
}

/* Sheet: one element whose box springs from the pressed control to its resting place, and back */
const Sheet = {
  on: false, p: null, drag: 0,
  open(src, html, o = {}) {
    this.kind = o.kind || null; this.key = src?.dataset?.key || o.key || null; this.after = o.after; this.back = src;
    const shell = $('#shell'), sheet = $('#sheet'), s = src?.getBoundingClientRect?.();
    if (this.on && !this.closing) { sheet.innerHTML = html; sheet.scrollTop = 0; this.wide = o.wide; this.fit(); o.mount?.(sheet); return; }
    if (this.closing && this.src) this.src.style.opacity = '';
    this.from = s && s.width ? { x: s.left, y: s.top, w: s.width, h: s.height, r: Math.min(s.height / 2, 32) } : { x: innerWidth / 2 - 60, y: innerHeight - 90, w: 120, h: 60, r: 30 };
    const bg = src && getComputedStyle(src).backgroundColor; $('#tint').style.background = bg && !/, 0\)|transparent/.test(bg) ? bg : 'var(--ground)';
    this.fade = false; this.wide = o.wide; this.on = true; this.closing = false; this.drag = 0; shell.hidden = false; sheet.innerHTML = html; sheet.scrollTop = 0;
    this.to = this.rest(); $('#app').inert = true; $('#plus').style.visibility = src?.id === 'plus' ? 'hidden' : '';
    if (src && src.id !== 'plus') src.style.opacity = 0;
    this.src = src; this.p?.stop();
    this.p = spring({ x: 0, to: 1, resp: .42, damp: .86, on: x => this.draw(x), done: () => this.settle() }); this.draw(0);
    o.mount?.(sheet);
    const f = $('[data-first]', sheet); if (f && matchMedia('(hover:hover)').matches) f.focus({ preventScroll: true }); else { shell.tabIndex = -1; shell.focus({ preventScroll: true }); }
  },
  rest() {
    const phone = innerWidth < 720, w = phone ? innerWidth : Math.min(innerWidth - 48, this.wide ? 720 : 520), sheet = $('#sheet');
    sheet.style.width = w + 'px'; sheet.style.maxHeight = 'none';
    const max = innerHeight * (phone ? .93 : .88), h = Math.min(sheet.scrollHeight, max); sheet.style.maxHeight = '';
    return { x: (innerWidth - w) / 2, y: phone ? innerHeight - h : (innerHeight - h) / 2, w, h, r: 30, phone };
  },
  draw(p) {
    const a = this.from, b = this.to, q = clamp(p, 0, 1.2), L = (m, n) => m + (n - m) * q, e = $('#shell');
    if (this.closing) this.drag = this.d0 * clamp(p / this.p0, 0, 1);
    const y = L(a.y, b.y) + this.drag;
    e.style.width = Math.max(1, L(a.w, b.w)) + 'px'; e.style.height = Math.max(1, L(a.h, b.h)) + (b.phone && q > .9 ? 40 : 0) + 'px';
    e.style.transform = `translate(${L(a.x, b.x)}px,${y}px)`; e.style.borderRadius = L(a.r, b.r) + 'px';
    e.style.opacity = this.fade ? clamp(p * 3, 0, 1) : 1;
    $('#tint').style.opacity = clamp(1 - p * 2.6, 0, 1); $('#sheet').style.opacity = clamp((p - .22) * 1.9, 0, 1);
    $('#sheet').style.height = b.h + 'px';
    $('#scrim').style.opacity = clamp(p, 0, 1) * clamp(1 - this.drag / 600, 0, 1);
  },
  settle() { if (this.closing) return this.gone(); $('#scrim').style.pointerEvents = 'auto'; },
  /* Content changed size while open: glide to the new height */
  fit() {
    if (!this.on || this.closing) return; const cur = $('#shell').getBoundingClientRect(), old = this.to; this.to = this.rest(); if (Math.abs(old.h - this.to.h) < 1 && old.w === this.to.w) return this.draw(this.p.x);
    const src = { x: cur.left, y: cur.top, w: cur.width, h: old.h, r: 30 }, end = this.to; this.fitS?.stop();
    this.fitS = spring({ x: 0, to: 1, resp: .34, on: x => { if (this.closing) return; const l = k => src[k] + (end[k] - src[k]) * x; this.to = { ...end, x: l('x'), y: l('y'), w: l('w'), h: l('h') }; this.draw(this.p.x); if (x === 1) this.to = end; } });
  },
  close(v = 0) {
    if (!this.on || this.closing) return; this.closing = true; this.fitS?.stop(); $('#scrim').style.pointerEvents = 'none';
    const home = this.key && $(`[data-key="${CSS.escape(this.key)}"]`) || (this.src?.isConnected ? this.src : null), s = home?.getBoundingClientRect();
    if (this.src && this.src !== home) this.src.style.opacity = '';
    this.fade = !(s && s.width && s.bottom > 0 && s.top < innerHeight); this.src = home;
    if (!this.fade) { this.from = { x: s.left, y: s.top, w: s.width, h: s.height, r: Math.min(s.height / 2, 32) }; if (home.id !== 'plus') home.style.opacity = 0; }
    else this.from = { ...this.to, y: innerHeight, r: 30 };
    this.d0 = this.drag; this.p0 = this.p.x || 1;
    $('#app').inert = false;
    this.p.to(0, { resp: .36, damp: 1, v: -v, done: () => this.gone() });
  },
  gone() {
    if (!this.on) return; this.on = false; this.closing = false; this.fade = false; this.drag = 0; $('#shell').hidden = true; $('#sheet').innerHTML = ''; $('#scrim').style.opacity = 0;
    $('#plus').style.visibility = ''; const s = this.src; if (s) { s.style.opacity = ''; s.isConnected && s.focus({ preventScroll: true }); }
    this.after?.(); this.after = null; this.kind = null; render();
  },
};
addEventListener('resize', () => { if (Sheet.on && !Sheet.closing) { Sheet.to = Sheet.rest(); Sheet.draw(1); } });
document.addEventListener('keydown', e => {
  if (!Sheet.on) return;
  if (e.key === 'Escape') { e.preventDefault(); Sheet.close(); }
  if (e.key === 'Tab') { const f = $$('button,input,select,textarea,a[href]', $('#shell')).filter(x => !x.disabled && x.offsetParent); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
});
$('#scrim').addEventListener('click', () => Sheet.close());
/* Phone: pull the sheet down by its top edge. It follows the finger and a flick throws it. */
$('#shell').addEventListener('pointerdown', e => {
  if (innerWidth >= 720 || !e.target.closest('.grab') || e.target.closest('button')) return;
  const y0 = e.clientY, hist = [[e.timeStamp, y0]], g = e.target.closest('.grab'); g.setPointerCapture(e.pointerId);
  const move = ev => { const dy = ev.clientY - y0; hist.push([ev.timeStamp, ev.clientY]); if (hist.length > 6) hist.shift(); Sheet.drag = dy > 0 ? dy : -(-dy * innerHeight * .55) / (innerHeight + .55 * -dy); Sheet.draw(1); };
  const up = () => {
    g.removeEventListener('pointermove', move); const [t0, a] = hist[0], [t1, b] = hist.at(-1), v = t1 > t0 ? (b - a) / (t1 - t0) * 1000 : 0;
    if (Sheet.drag + v / 1000 * .998 / .002 > Sheet.to.h * .5 && Sheet.drag > 0) return Sheet.close(v / Sheet.to.h);
    const d = Sheet.drag; if (d) spring({ x: 1, to: 0, v: v / d, resp: .34, on: x => { if (!Sheet.closing) { Sheet.drag = d * x; Sheet.draw(1); } } });
  };
  g.addEventListener('pointermove', move); g.addEventListener('pointerup', up, { once: true }); g.addEventListener('pointercancel', up, { once: true });
});

let toastT;
function toast(msg, undo) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`; t.classList.add('on'); clearTimeout(toastT);
  if (undo) $('button', t).onclick = () => { t.classList.remove('on'); undo(); };
  toastT = setTimeout(() => t.classList.remove('on'), undo ? 6000 : 4000);
}
function note(html) { const n = $('#note'); n.hidden = !html; n.innerHTML = html || ''; }
const tip = (html, x, y) => { const t = $('#tip'); t.hidden = !html; if (html) { t.innerHTML = html; const w = t.offsetWidth / 2 + 8; t.style.left = clamp(x, w, innerWidth - w) + 'px'; t.style.top = Math.max(y, t.offsetHeight + 20) + 'px'; } };

/* Numbers roll and bars grow from where they last were */
const was = {};
function liven(root) {
  $$('[data-num]', root).forEach(e => { const k = e.dataset.k, n = +e.dataset.num, a = was[k] ?? 0; was[k] = n; if (a === n) return; e.textContent = money(a, { round: 1 }); spring({ x: 0, to: 1, resp: .7, on: x => { if (e.isConnected) e.textContent = x === 1 ? money(n, { round: Math.abs(n) >= 100 }) : money(Math.round(a + (n - a) * x), { round: 1 }); } }); });
  $$('[data-w]', root).forEach(e => { const k = 'w' + e.dataset.k, w = +e.dataset.w; e.style.setProperty('--w', (was[k] ?? 0) + '%'); was[k] = w; e.offsetWidth; e.style.setProperty('--w', w + '%'); });
}
