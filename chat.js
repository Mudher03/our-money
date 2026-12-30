/* Quick questions. Plain sums are worked out here; anything else goes to the free AI, which cannot see the tracker. */
import { sum, say } from './sums.js';

const TRY = ['18% of 240', 'What does APR mean?', 'How do I save a backup?'];
let talk = [], busy = false;

const row = (m, i, all) => m.me ? `<p class="said" dir="auto">${esc(m.text)}</p>`
  : `<div class="told${m.sum ? ' sum' : ''}${i === all.length - 1 && m.fresh ? ' fresh' : ''}"><span class="dot">${blot('told' + i)}</span><p dir="auto">${esc(m.text)}</p></div>`;
const body = () => talk.map(row).join('') + (busy ? '<div class="told thinking"><span class="dot"></span><p><i></i><i></i><i></i><span class="vh">Thinking</span></p></div>' : '');
const html = () => `<div class="grab"><h2 id="sheet-title">Quick question</h2><button class="icon" type="button" data-act="close" aria-label="Close">${cross}</button></div>
  <div id="talk" role="log" aria-live="polite">${body()}</div>
  <div class="chips" id="try"${talk.length ? ' hidden' : ''}>${TRY.map((t, i) => `<button type="button" class="chip pop" style="--i:${i}" data-try="${esc(t)}">${esc(t)}</button>`).join('')}</div>
  <form id="helpform" class="ask"><label class="vh" for="h-in">Your question</label><input id="h-in" data-first autocomplete="off" dir="auto" maxlength="400" enterkeyhint="send" placeholder="A sum, a word, how to…"><button class="go" aria-label="Ask"><svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></form>
  <p class="soft small helpnote">Questions go to a free AI, which can be wrong. It can’t see your numbers.</p>`;

function draw() {
  const el = $('#talk'); if (!el) return;
  el.innerHTML = body(); $('#try').hidden = !!talk.length; Sheet.fit();
  const s = $('#sheet'), end = () => s.scrollTo({ top: s.scrollHeight }); end(); setTimeout(end, 380);
  talk.forEach(m => { m.fresh = false; });
}
async function send(q) {
  q = q.trim(); if (!q || busy) return;
  talk.push({ me: true, text: q });
  const v = /[-+*/^×÷x%]/i.test(q) ? sum(q.replace(/^\s*(what('|’)?s|what is|how much is)\s+/i, '')) : null;
  if (v !== null) { talk.push({ text: say(v), sum: true, fresh: true }); return draw(); }
  busy = true; draw();
  let m; try { m = { text: (await helper('/ask', { talk: talk.filter(x => !x.oops).slice(-7).map(({ me, text }) => ({ me, text })) })).answer }; } catch (e) { m = { text: sorry(e), oops: true }; }
  busy = false; talk.push({ ...m, fresh: true }); draw();
}

$('#help').addEventListener('click', e => { Sheet.open(e.currentTarget, html(), { kind: 'help' }); draw(); });
document.addEventListener('click', e => { const t = e.target.closest('[data-try]'); if (t) send(t.dataset.try); });
document.addEventListener('submit', e => { if (e.target.id !== 'helpform') return; const i = $('#h-in'); if (busy) return; send(i.value); i.value = ''; });
