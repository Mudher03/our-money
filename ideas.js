/* Ideas: every idea is a stack of blocks. The starting blocks depend on what was typed. */
'use strict';
const STAGES = ['Thinking', 'Looking into it', 'Planning', 'Doing it', 'Parked'];
const AS = { start: 'One-time cost', in: 'Money in, each month', out: 'Money out, each month', note: 'Just a note' };
/* Block shorthand: [type, label, extra]. money extra = what it counts as; pick/check extra = its options */
const COMMON = {
  biz: [['score', 'How excited are we?'], ['score', 'How hard is it to start?'], ['num', 'Hours a week it needs'], ['text', 'Who would buy this, and why from us?']],
  inv: [['pick', 'Risk', ['Low', 'Medium', 'High']], ['date', 'Decide by'], ['text', 'What would make us say no?']],
};
const TPL = [
  { k: 'Business', n: 'food', re: /bak|caf[eé]|coffee|restaurant|food|cater|kitchen|sweet|dessert|juice|tea\b|cake|meal|مطعم|قهوة|حلويات|مخبز/i, b: [['money', 'Equipment and fit-out', 'start'], ['money', 'Sales', 'in'], ['money', 'Ingredients', 'out'], ['money', 'Rent', 'out'], ['money', 'Staff', 'out'], ['check', 'Permits', ['Food licence', 'Health inspection', 'Business registration']], ['pick', 'Where we sell', ['From home', 'Shop', 'Market stall', 'Delivery only']], ['text', 'Best sellers']] },
  { k: 'Property', n: 'property', re: /rental|rent out|airbnb|apartment|house|flat\b|villa|land\b|duplex|property|real estate|condo|building|عقار|شقة|بيت|أرض/i, b: [['money', 'Down payment', 'start'], ['money', 'Closing costs and repairs', 'start'], ['money', 'Rent we could charge', 'in'], ['money', 'Mortgage payment', 'out'], ['money', 'Tax and insurance', 'out'], ['money', 'Upkeep', 'out'], ['pct', 'Months empty each year'], ['text', 'Area and why there'], ['check', 'Before we buy', ['See it twice', 'Inspection', 'Check local rents', 'Ask about shared fees']]] },
  { k: 'Business', n: 'online shop', re: /online|shop|store|etsy|amazon|sell|boutique|cloth|abaya|jewel|candle|perfume|print|متجر|ملابس|عطور/i, b: [['money', 'First stock', 'start'], ['money', 'Website and photos', 'start'], ['money', 'Sales', 'in'], ['money', 'Restocking', 'out'], ['money', 'Shipping and packaging', 'out'], ['money', 'Ads', 'out'], ['pick', 'Where we sell', ['Own website', 'Instagram', 'Etsy', 'Amazon']], ['link', 'A shop like this'], ['text', 'What makes ours different']] },
  { k: 'Business', n: 'lessons and care', re: /tutor|teach|lesson|course|school|daycare|childcare|nursery|coach|training|class|تعليم|دروس|حضانة/i, b: [['money', 'Setup and materials', 'start'], ['num', 'Students'], ['money', 'Fees collected', 'in'], ['money', 'Space and supplies', 'out'], ['check', 'Before we open', ['Licence or certificate', 'Background checks', 'Insurance']], ['pick', 'Where', ['Online', 'Our home', 'Their home', 'Rented space']], ['text', 'What we teach best']] },
  { k: 'Business', n: 'beauty', re: /salon|beauty|hair|nail|spa\b|makeup|barber|henna|صالون|حلاق|تجميل/i, b: [['money', 'Chairs and tools', 'start'], ['num', 'Clients a week'], ['money', 'Sales', 'in'], ['money', 'Products', 'out'], ['money', 'Rent', 'out'], ['check', 'Permits', ['Cosmetology licence', 'Business registration', 'Insurance']], ['text', 'Services and prices']] },
  { k: 'Business', n: 'vehicles', re: /car\b|cars|truck|driv|uber|taxi|delivery|logistic|transport|car wash|turo|سيارة|نقل/i, b: [['money', 'Vehicle', 'start'], ['money', 'Earnings', 'in'], ['money', 'Fuel', 'out'], ['money', 'Insurance', 'out'], ['money', 'Repairs', 'out'], ['check', 'Before the road', ['Commercial insurance', 'Licence class', 'Registration']], ['text', 'Routes or regular customers']] },
  { k: 'Business', n: 'content', re: /youtube|podcast|instagram|content|blog|channel|video|book|write|design|photo|app\b|software|كتاب|قناة/i, b: [['money', 'Gear and software', 'start'], ['money', 'Income', 'in'], ['money', 'Tools and editing', 'out'], ['pick', 'Earns from', ['Ads', 'Sponsors', 'Products', 'Royalties']], ['link', 'Something like it'], ['text', 'First ten pieces']] },
  { k: 'Business', n: 'franchise', re: /franchis/i, b: [['money', 'Franchise fee', 'start'], ['money', 'Fit-out', 'start'], ['money', 'Sales', 'in'], ['money', 'Royalties to the brand', 'out'], ['money', 'Rent', 'out'], ['money', 'Staff', 'out'], ['check', 'Ask the brand', ['Read the disclosure document', 'Call three owners', 'Lawyer reads the contract']], ['link', 'Franchise page']] },
  { k: 'Investment', n: 'gold', re: /gold|silver|ذهب|فضة/i, b: [['money', 'Amount to put in', 'start'], ['num', 'Grams'], ['money', 'Price per gram today', 'note'], ['pick', 'Form', ['Coins', 'Bars', 'Jewellery', 'Fund']], ['text', 'Where it is kept safe'], ['pct', 'Seller’s markup']] },
  { k: 'Investment', n: 'crypto', re: /crypto|bitcoin|btc|ethereum|coin/i, b: [['money', 'Amount to put in', 'start'], ['pct', 'Most we are willing to lose'], ['pick', 'Held in', ['Exchange', 'Own wallet', 'Fund']], ['text', 'Why this one'], ['check', 'Safety', ['Two-step login on', 'Recovery words written down', 'Know the tax rules']]] },
  { k: 'Investment', n: 'markets', re: /stock|share|fund|etf|index|bond|sukuk|401|ira\b|dividend|invest|s&p|سهم|أسهم|استثمار/i, b: [['money', 'Amount to put in', 'start'], ['money', 'Added each month', 'out'], ['money', 'Dividends', 'in'], ['pct', 'Yearly fee'], ['num', 'Years we can leave it alone'], ['text', 'What it holds'], ['link', 'Fact sheet']] },
  { k: 'Business', n: 'services', re: /clean|repair|service|consult|agency|landscap|plumb|electric|account|event|wedding|travel|تنظيف|خدمات|سفر/i, b: [['money', 'Tools and setup', 'start'], ['num', 'Jobs a month'], ['money', 'Sales', 'in'], ['money', 'Supplies and help', 'out'], ['money', 'Insurance', 'out'], ['check', 'To begin', ['Register the business', 'Get insured', 'Find three first customers']], ['text', 'What we charge']] },
];
const PLAIN = { Investment: [['money', 'Amount to put in', 'start'], ['money', 'Expected back each month', 'in'], ['money', 'Costs each month', 'out'], ['num', 'Years we can leave it alone'], ['link', 'Where we found it']], Business: [['money', 'Cost to start', 'start'], ['money', 'Money in', 'in'], ['money', 'Money out', 'out'], ['check', 'First steps', ['Talk to someone who does it', 'Price it', 'Try it small']]] };
const PALETTE = [['money', 'Money'], ['num', 'Number'], ['pct', 'Percent'], ['text', 'Notes'], ['check', 'Checklist'], ['pick', 'Choice'], ['score', 'Score 1 to 10'], ['date', 'Date'], ['link', 'Link'], ['tie', 'Connect to…']];

const mkBlock = ([t, l, x]) => ({ id: uid(), t, l, ...(t === 'money' ? { as: x || 'note', v: '' } : t === 'pick' ? { o: x || ['Yes', 'Maybe', 'No'], v: '' } : t === 'check' ? { v: (x || []).map(t => ({ t, d: false })) } : t === 'score' ? { v: 5 } : { v: '' }) });
function fitFor(text, kind) {
  const t = TPL.find(t => t.re.test(text) && (!kind || t.k === kind || !['Business', 'Investment', 'Property'].includes(kind))), k = kind || t?.k || 'Business', inv = k === 'Investment' || k === 'Property';
  return { kind: k, name: t?.n, blocks: [...(t ? t.b : inv ? PLAIN.Investment : PLAIN.Business), ...(inv ? COMMON.inv : COMMON.biz)] };
}
/* The money blocks add themselves up, whatever they are called */
function tally(i) {
  const by = as => sum((i.blocks || []).filter(b => b.t === 'money' && b.as === as), b => num(b.v)), start = by('start'), inn = by('in'), out = by('out'), net = inn - out;
  const any = (i.blocks || []).some(b => b.t === 'money' && b.as !== 'note' && b.v !== '');
  return { start, net, any, flow: inn || out, back: start > 0 && net > 0 ? Math.ceil(start / net) : null };
}
const span = n => n == null ? 'Not yet' : n < 24 ? `${n} month${n === 1 ? '' : 's'}` : `${(n / 12).toFixed(1).replace('.0', '')} years`;

const I = { kind: 'All', stage: '', extra: {}, sort: 'new', draft: '' };
function ideasView() {
  const all = list('ideas'), kinds = [...new Set([...set().kinds, ...all.map(i => i.kind)])];
  return `<h1>What could we build next?</h1>
  <form class="ask" id="ask"><label class="vh" for="ask-in">Your idea</label><input id="ask-in" autocomplete="off" dir="auto" maxlength="90" placeholder="A bakery, a rental, gold…" value="${esc(I.draft)}"><button class="go" data-key="ask-go" aria-label="Shape this idea" ${I.draft.trim() ? '' : 'disabled'}><svg class="ico" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>
  <div class="fits" id="fits" aria-live="polite">${fitsHTML()}</div>
  ${all.length ? `<section><div class="head"><h2>${all.length === 1 ? 'One idea' : all.length + ' ideas'}</h2></div><div id="ifilter">${filterHTML(all, kinds)}</div><ul class="rows" id="ilist" style="margin-top:12px">${ideaRows(all)}</ul></section>` : `<section><p class="lede">Nothing here yet. Type any idea above, even half of one. It arrives with the right blocks already in place, and you can change every one of them.</p></section>`}`;
}
function fitsHTML() {
  if (I.draft.trim().length < 3) return `<p class="soft">Type it and the blocks that fit will appear.</p>`;
  const f = fitFor(I.draft); return `<div class="chips"><span class="soft" style="align-self:center">${f.name ? `Fits ${f.name}:` : 'We’ll start with:'}</span>${f.blocks.slice(0, 7).map((b, i) => `<span class="chip pop" style="--i:${i}">${esc(b[1])}</span>`).join('')}</div>`;
}
/* Filters come from the blocks people actually use: any choice block shared by ideas becomes one */
function filterHTML(all, kinds) {
  const picks = {}; all.forEach(i => (i.blocks || []).forEach(b => { if (b.t === 'pick' && b.v) (picks[b.l] ||= new Set()).add(b.v); }));
  const sel = (id, label, opts, v) => `<label><span class="vh">${esc(label)}</span><select id="${id}" data-f="${esc(label)}" style="width:auto;max-width:100%">${opts.map(o => `<option value="${esc(o[0])}" ${o[0] === v ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`;
  return `<div class="chips" role="group" aria-label="Kind">${['All', ...kinds.filter(k => all.some(i => i.kind === k))].map(k => `<button class="chip" data-act="ikind" data-v="${esc(k)}" aria-pressed="${I.kind === k}">${esc(k)}</button>`).join('')}</div>
  <div class="chips filt" style="margin-top:10px">${sel('f-stage', 'Stage', [['', 'Any stage'], ...STAGES.map(s => [s, s])], I.stage)}${Object.entries(picks).slice(0, 4).map(([l, s], n) => sel('f-x' + n, l, [['', `${l}: any`], ...[...s].map(v => [v, v])], I.extra[l] || '')).join('')}${sel('f-sort', 'Sort', [['new', 'Newest first'], ['start', 'Cheapest to start'], ['net', 'Most left each month'], ['back', 'Pays back soonest']], I.sort)}</div>`;
}
function ideaRows(all) {
  let L = all.filter(i => (I.kind === 'All' || i.kind === I.kind) && (!I.stage || i.stage === I.stage) && Object.entries(I.extra).every(([l, v]) => !v || (i.blocks || []).some(b => b.l === l && b.v === v))).map(i => ({ ...i, y: tally(i) }));
  L.sort({ new: (a, b) => b.at - a.at, start: (a, b) => (a.y.start || 1e15) - (b.y.start || 1e15), net: (a, b) => b.y.net - a.y.net, back: (a, b) => (a.y.back ?? 1e9) - (b.y.back ?? 1e9) }[I.sort]);
  return L.map(i => { const y = i.y; return `<li data-flip="${i.id}"><button class="idea press" data-act="idea" data-id="${i.id}" data-key="${i.id}"><span class="well"><span class="blot" style="width:${i.stage === 'Doing it' ? 100 : 40 + STAGES.indexOf(i.stage) * 20}%;opacity:${i.stage === 'Parked' ? .35 : 1}">${blot(i.id, i.stage === 'Parked' ? { color: 'var(--stone)' } : { grain: 1 })}</span></span>
    <span><b dir="auto">${esc(i.name)}</b><span class="soft">${esc(i.kind)}, ${esc((i.stage || STAGES[0]).toLowerCase())}</span></span>
    <span class="facts">${y.any ? `<strong class="num ${y.net < 0 && y.flow ? 'bad' : ''}">${y.flow ? money(y.net, { sign: 1 }) + ' a month' : money(y.start)}</strong><span class="soft small">${y.back ? `Pays back in ${span(y.back)}` : y.start && y.flow ? money(y.start) + ' to start' : y.start ? 'to start' : ''}</span>` : `<span class="soft small">${(i.blocks || []).length} blocks to fill</span>`}</span></button></li>`; }).join('') || '<li><p class="soft" style="padding:18px 0">No ideas match these filters.</p></li>';
}

/* ---------- One idea ---------- */
let cur = null, saveT;
const saveIdea = now => { clearTimeout(saveT); const c = cur; const go = () => { if (c && S.c.ideas[c.id]) apply([{ col: 'ideas', id: c.id, doc: c }]); }; now ? go() : saveT = setTimeout(go, 450); };
function openIdea(id, src) {
  cur = JSON.parse(JSON.stringify({ ...S.c.ideas[id], id })); cur.blocks ||= [];
  Sheet.open(src, ideaHTML(), { kind: 'idea', key: id, wide: true, after: () => { if (cur) saveIdea(true); cur = null; } }); Sheet.id = id;
}
function ideaHTML() {
  return `<div class="grab"><h2 id="sheet-title" class="vh">${esc(cur.name)}</h2><button class="link" data-i="del">Delete</button><button class="pill" data-act="close">Done</button></div>
  <label class="vh" for="i-name">Name of the idea</label><input class="big" id="i-name" data-i="name" dir="auto" value="${esc(cur.name)}">
  <div class="pair"><label class="field"><span>Kind</span><input id="i-kind" data-i="kind" list="kinds" dir="auto" value="${esc(cur.kind)}"><datalist id="kinds">${set().kinds.map(k => `<option value="${esc(k)}">`).join('')}</datalist></label>
  <label class="field"><span>Stage</span><select id="i-stage" data-i="stage">${STAGES.map(s => `<option ${s === cur.stage ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
  <div class="sum" id="i-sum">${sumHTML()}</div>
  <div id="i-blocks" style="margin-top:20px">${cur.blocks.map(b => blockHTML(b)).join('')}</div>
  <div class="palette"><h3>Add a block</h3><div class="chips" style="margin-top:10px">${PALETTE.map(([t, l]) => `<button class="chip" data-i="add" data-t="${t}">${l}</button>`).join('')}</div>
  <div id="i-ai" style="margin-top:14px"></div></div>
  <div class="foot"><button class="pill quiet" data-i="stream">Make this an income stream</button></div>`;
}
const sumHTML = () => { const y = tally(cur); return `<div><small>To start</small><strong class="num">${money(y.start, { short: 1 })}</strong></div><div><small>Left each month</small><strong class="num ${y.net < 0 ? 'bad' : ''}">${money(y.net, { short: 1 })}</strong></div><div><small>Pays itself back in</small><strong>${span(y.back)}</strong></div>`; };
const ties = () => [['goals', 'Goal'], ['debts', 'Debt'], ['accounts', 'Account'], ['streams', 'Income'], ['ideas', 'Idea']].flatMap(([c, n]) => list(c).filter(x => x.id !== cur?.id).map(x => [c + '/' + x.id, `${n}: ${x.name}`]));
const dots = '<svg class="ico" viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/></svg>', cross = '<svg class="ico" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg>', grip = '<svg class="ico" viewBox="0 0 24 24"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="2.8"/></svg>';
function blockHTML(b, fresh) {
  const id = 'b-' + b.id, v = esc(b.v); let f = '';
  if (b.t === 'money') f = `<input id="${id}" data-b="v" inputmode="decimal" placeholder="${esc(money(0))}" value="${v}"><span class="soft small" data-as>${AS[b.as]}</span>`;
  if (b.t === 'num' || b.t === 'pct') f = `<input id="${id}" data-b="v" inputmode="decimal" placeholder="${b.t === 'pct' ? '0%' : '0'}" value="${v}">`;
  if (b.t === 'text') f = `<textarea id="${id}" data-b="v" dir="auto">${v}</textarea>`;
  if (b.t === 'date') f = `<input id="${id}" data-b="v" type="date" value="${v}">`;
  if (b.t === 'link') f = `<input id="${id}" data-b="v" type="url" inputmode="url" placeholder="https://" value="${v}">${/^https:\/\//.test(b.v) ? `<a class="small" style="color:inherit;display:inline-block;padding:10px 0" href="${v}" target="_blank" rel="noopener">Open link</a>` : ''}`;
  if (b.t === 'tie') f = `<select id="${id}" data-b="v"><option value="">Choose something you already track</option>${ties().map(([k, n]) => `<option value="${esc(k)}" ${k === b.v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><span class="soft small" data-tie>${tieLine(b.v)}</span>`;
  if (b.t === 'score') f = `<div style="display:flex;gap:16px;align-items:center"><input id="${id}" data-b="v" type="range" min="1" max="10" value="${v}" style="--p:${(b.v - 1) / 9 * 100}%"><b class="num" data-out style="min-width:1.6em;font-size:1.3rem;font-weight:500;text-align:end">${v}</b></div>`;
  if (b.t === 'pick') f = `<div class="chips" role="radiogroup" aria-label="${esc(b.l)}">${b.o.map(o => `<button class="chip" role="radio" aria-checked="${o === b.v}" data-i="pick" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
  if (b.t === 'check') f = `${b.v.map((x, n) => `<div class="todo ${x.d ? 'done' : ''}">${tick(x.d, `data-i="todo" data-n="${n}"`, x.t)}<input data-b="todo" data-n="${n}" dir="auto" value="${esc(x.t)}" aria-label="Step"></div>`).join('')}<div class="todo"><span style="width:38px"></span><input data-b="newtodo" dir="auto" placeholder="Add a step, then press return" aria-label="New step"></div>`;
  return `<div class="block ${fresh ? 'new' : ''}" data-block="${b.id}"><div class="cap"><button class="dragh" data-i="grip" aria-label="Move ${esc(b.l)}. Use the up and down arrow keys">${grip}</button><input data-b="l" dir="auto" value="${esc(b.l)}" aria-label="Block name"><button data-i="more" aria-expanded="false" aria-label="Options for ${esc(b.l)}">${dots}</button></div>${f}<div class="more" hidden></div></div>`;
}
function tieLine(v) { const [c, id] = String(v).split('/'), x = S.c[c]?.[id]; if (!x) return ''; return c === 'goals' ? `${money(x.saved)} of ${money(x.target)} saved` : c === 'debts' ? `${money(x.bal, { cur: debtCur(x) })} still owed` : c === 'accounts' ? `${money(x.bal)} there now` : c === 'streams' ? `${money(x.amount)} a month` : `${money(tally(x).start)} to start`; }
const moreHTML = b => `${b.t === 'money' ? `<p class="soft small" style="margin-bottom:8px">Counts as</p><div class="chips">${Object.entries(AS).map(([k, l]) => `<button class="chip" data-i="as" data-v="${k}" aria-pressed="${b.as === k}">${l}</button>`).join('')}</div>` : ''}${b.t === 'pick' ? `<label class="field" style="margin-top:0"><span>Options, separated by commas</span><input data-b="opts" dir="auto" value="${esc(b.o.join(', '))}"></label>` : ''}<button class="link bad" data-i="rm">Remove this block</button>`;

const sheetEl = $('#sheet');
const blockOf = e => { const el = e.closest('[data-block]'); return el && [cur.blocks.find(b => b.id === el.dataset.block), el]; };
const redo = (b, el) => { const t = document.createElement('div'); t.innerHTML = blockHTML(b); const n = t.firstElementChild; el.replaceWith(n); return n; };
const resum = () => $('#i-sum').innerHTML = sumHTML();
sheetEl.addEventListener('input', e => {
  if (!cur) return; const t = e.target, k = t.dataset.i;
  if (k && 'name kind stage'.includes(k)) { cur[k] = t.value; return saveIdea(); }
  const [b, el] = blockOf(t) || []; if (!b) return; const w = t.dataset.b;
  if (w === 'v') { b.v = b.t === 'score' ? +t.value : t.value; if (b.t === 'score') { t.style.setProperty('--p', (b.v - 1) / 9 * 100 + '%'); $('[data-out]', el).textContent = b.v; } if (b.t === 'money') resum(); if (b.t === 'tie') $('[data-tie]', el).textContent = tieLine(b.v); }
  if (w === 'l') b.l = t.value; if (w === 'todo') b.v[t.dataset.n].t = t.value;
  if (w === 'opts') b.o = t.value.split(',').map(s => s.trim()).filter(Boolean);
  if (w) saveIdea();
});
sheetEl.addEventListener('change', e => { if (!cur) return; const [b, el] = blockOf(e.target) || []; if (b && (e.target.dataset.b === 'opts' || b.t === 'link' && e.target.dataset.b === 'v')) redo(b, el); if (b?.t === 'check' && e.target.dataset.b === 'todo' && !e.target.value.trim()) { b.v.splice(+e.target.dataset.n, 1); redo(b, el); saveIdea(); } });
sheetEl.addEventListener('keydown', e => {
  if (!cur) return; const [b, el] = blockOf(e.target) || []; if (!b) return;
  if (e.key === 'Enter' && e.target.dataset.b === 'newtodo' && e.target.value.trim()) { e.preventDefault(); b.v.push({ t: e.target.value.trim(), d: false }); $('[data-b=newtodo]', redo(b, el)).focus(); Sheet.fit(); saveIdea(); }
  if (e.target.closest('[data-i=grip]') && /Arrow(Up|Down)/.test(e.key)) { e.preventDefault(); const i = cur.blocks.indexOf(b), j = i + (e.key === 'ArrowUp' ? -1 : 1); if (j < 0 || j >= cur.blocks.length) return; cur.blocks.splice(i, 1); cur.blocks.splice(j, 0, b); const sib = $$('[data-block]')[j]; shift(() => e.key === 'ArrowUp' ? sib.before(el) : sib.after(el), el); $('[data-i=grip]', el).focus(); saveIdea(); }
});
/* Move neighbours smoothly when the order changes */
function shift(change, skip) {
  const els = $$('[data-block]'), a = new Map(els.map(x => [x, x.offsetTop])); change();
  els.forEach(x => { const d = a.get(x) - x.offsetTop; if (d && x !== skip && !calm()) x.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' }); });
}
sheetEl.addEventListener('pointerdown', e => {
  const h = e.target.closest('[data-i=grip]'); if (!h || !cur) return; const [b, el] = blockOf(h); h.setPointerCapture(e.pointerId);
  let y0 = e.clientY + sheetEl.scrollTop, moved = false; const s0 = el.offsetTop; let last = e.clientY;
  const place = () => {
    let off = last + sheetEl.scrollTop - y0 + s0 - el.offsetTop; el.style.transform = `translateY(${off}px) scale(1.015)`;
    const mid = el.offsetTop + off + el.offsetHeight / 2, prev = el.previousElementSibling, next = el.nextElementSibling;
    if (prev && mid < prev.offsetTop + prev.offsetHeight / 2) { shift(() => prev.before(el), el); place(); } else if (next && mid > next.offsetTop + next.offsetHeight / 2) { shift(() => next.after(el), el); place(); }
  };
  const move = ev => { last = ev.clientY; if (!moved && Math.abs(last + sheetEl.scrollTop - y0) < 5) return; moved = true; el.classList.add('drag'); const r = sheetEl.getBoundingClientRect(); if (last > r.bottom - 60) sheetEl.scrollTop += 9; if (last < r.top + 70) sheetEl.scrollTop -= 9; place(); };
  const up = () => { h.removeEventListener('pointermove', move); if (!moved) return; const from = el.style.transform; el.style.transform = ''; el.classList.remove('drag'); calm() || el.animate([{ transform: from }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' }); const order = $$('[data-block]').map(x => x.dataset.block); cur.blocks.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)); saveIdea(); };
  h.addEventListener('pointermove', move); h.addEventListener('pointerup', up, { once: true }); h.addEventListener('pointercancel', up, { once: true });
});
sheetEl.addEventListener('click', e => {
  const t = e.target.closest('[data-i]'); if (!t || !cur) return; const k = t.dataset.i, [b, el] = blockOf(t) || [];
  if (k === 'add') { const n = mkBlock([t.dataset.t, PALETTE.find(p => p[0] === t.dataset.t)[1].replace('…', '').replace(' 1 to 10', '')]); cur.blocks.push(n); addBlock(n); $('[data-b=l]', $(`[data-block="${n.id}"]`)).select(); saveIdea(); }
  if (k === 'pick') { b.v = b.v === t.dataset.v ? '' : t.dataset.v; $$('[data-i=pick]', el).forEach(c => c.setAttribute('aria-checked', c.dataset.v === b.v)); saveIdea(); }
  if (k === 'todo') { const x = b.v[t.dataset.n]; x.d = !x.d; t.setAttribute('aria-pressed', x.d); t.parentNode.classList.toggle('done', x.d); saveIdea(); }
  if (k === 'more') { const m = $('.more', el), open = m.hidden; m.innerHTML = open ? moreHTML(b) : ''; m.hidden = !open; t.setAttribute('aria-expanded', open); Sheet.fit(); }
  if (k === 'as') { b.as = t.dataset.v; $$('[data-i=as]', el).forEach(c => c.setAttribute('aria-pressed', c.dataset.v === b.as)); $('[data-as]', el).textContent = AS[b.as]; resum(); saveIdea(); }
  if (k === 'rm') { const i = cur.blocks.indexOf(b); cur.blocks.splice(i, 1); shift(() => el.remove()); resum(); Sheet.fit(); saveIdea(true); const c = cur; toast(`${b.l} removed`, () => { if (cur !== c) return; cur.blocks.splice(i, 0, b); $('#i-blocks').innerHTML = cur.blocks.map(x => blockHTML(x)).join(''); resum(); Sheet.fit(); saveIdea(true); }); }
  if (k === 'del') { clearTimeout(saveT); const { id, name } = cur; cur = null; act([{ col: 'ideas', id, doc: null }], `${name} deleted`); Sheet.close(); }
  if (k === 'stream') { saveIdea(true); const y = tally(cur), id = uid(); act([{ col: 'streams', id, doc: { name: cur.name, type: cur.kind === 'Property' ? 'Rental property' : cur.kind === 'Investment' ? 'Investments' : 'Side business', amount: Math.max(0, y.net), status: 'next', hard: (cur.blocks.find(b => /hard/i.test(b.l) && b.t === 'score') || { v: 5 }).v, spread: 7, start: 3, hours: num(cur.blocks.find(b => /hours/i.test(b.l))?.v), cost: y.start } }], `${cur.name} added to Income`); }
  if (k === 'ai') askBlocks(t);
});
function addBlock(b) { $('#i-blocks').insertAdjacentHTML('beforeend', blockHTML(b, true)); Sheet.fit(); $(`[data-block="${b.id}"]`).scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); }

/* Optional: ask an AI for blocks that fit this exact idea. Inside Claude it is Claude; on the web it is the small service in worker/. */
const HELPER = 'https://our-money-blocks.mudher-nour-app.workers.dev';
async function helper(path, body) {
  const r = await fetch(HELPER + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw { code: j.error }; return j;
}
const sorry = e => e?.code === 'daily' ? 'The free AI has done all it can today. It is back tomorrow.' : e?.code === 'slow_down' ? 'That was a lot at once. Try again in a minute.' : !navigator.onLine ? 'You are offline. Try again when you are connected.' : 'No answer came back. Try again.';
let ask = null; window.claude?.use?.('sample').then(s => { ask = s; }).catch(() => { });
function aiButton() { const h = $('#i-ai'); if (h && (ask || !window.claude)) h.innerHTML = `<button class="pill quiet" data-i="ai">${ask ? 'Ask Claude' : 'Ask AI'} for blocks that fit</button><p class="soft small" style="margin-top:8px">Sends this idea’s name, kind and block names${ask ? '' : ' to a free AI'}. No amounts.</p>`; }
async function askBlocks(btn) {
  const c = cur; btn.disabled = true; btn.textContent = 'Thinking it through…';
  try {
    const r = !ask ? await helper('/', { name: c.name, kind: c.kind, have: c.blocks.map(b => b.l) }) : await ask.json(`A family is planning this ${c.kind} idea: ${JSON.stringify(c.name)}. They already have these blocks: ${JSON.stringify(c.blocks.map(b => b.l))}.
Suggest 4 to 6 more blocks specific to this idea that help them plan it. Do not give advice on whether to do it, and do not invent figures.
Return only a JSON array. Each item: {"t": one of "money","num","pct","text","check","pick","date", "label": plain words, at most 6, "as": for money only, one of "start" (one-time cost), "in" (monthly income), "out" (monthly cost), "note", "items": for check or pick only, 2 to 5 short strings}.`);
    const T = ['money', 'num', 'pct', 'text', 'check', 'pick', 'date'], got = (Array.isArray(r) ? r : r?.blocks || []).filter(x => T.includes(x?.t) && x.label).slice(0, 6);
    if (!got.length) throw 0; if (cur !== c) return;
    got.forEach((x, i) => setTimeout(() => { if (cur !== c) return; const b = mkBlock([x.t, String(x.label).slice(0, 60), x.t === 'money' ? (AS[x.as] ? x.as : 'note') : Array.isArray(x.items) ? x.items.map(s => String(s).slice(0, 80)).slice(0, 6) : undefined]); c.blocks.push(b); addBlock(b); if (i === got.length - 1) saveIdea(); }, i * 160));
    aiButton();
  } catch (e) { if (cur === c) { aiButton(); toast(!ask ? sorry(e) : e?.code === 'rate_limited' ? 'Claude is busy. Try again in a minute.' : e?.code === 'not_granted' ? 'Claude is not available here.' : 'No suggestions came back. Try again.'); } }
}
