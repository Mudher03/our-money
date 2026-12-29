// Works out a written sum exactly: + - * / ^ ( ) and %. Returns null for anything else.
export function sum(text) {
  const s = String(text).toLowerCase().replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/[$€£\s]/g, ' ')
    .replace(/%\s*of\b/g, '/100*').replace(/×|(?<=[\d)%]\s*)x(?=\s*[\d(.])/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/\*\*/g, '^').replace(/[=?]\s*$/, '').trim();
  const T = s.match(/\d+\.?\d*|\.\d+|[-+*/^()%]/g);
  if (!T || s.length > 300 || s.replace(/\d+\.?\d*|\.\d+|[-+*/^()%\s]/g, '')) return null;
  let i = 0;
  const atom = () => {
    if (T[i] === '(') { i++; const v = add(); if (T[i++] !== ')') throw 0; return v; }
    if (!/^[\d.]/.test(T[i] ?? '')) throw 0;
    return Number(T[i++]);
  };
  const post = () => { let v = atom(); while (T[i] === '%') { i++; v /= 100; } return v; };
  const unary = () => T[i] === '-' ? (i++, -unary()) : T[i] === '+' ? (i++, unary()) : power();
  const power = () => { const b = post(); if (T[i] === '^') { i++; return b ** unary(); } return b; };
  const mul = () => { let v = unary(); while (T[i] === '*' || T[i] === '/') v = T[i++] === '*' ? v * unary() : v / unary(); return v; };
  // "200 - 18%" takes off 18 percent of the 200, the way a phone calculator does.
  const lone = () => /^[\d.]/.test(T[i] ?? '') && T[i + 1] === '%' && !/^[*/^%]$/.test(T[i + 2] ?? '');
  const add = () => { let pct = lone(), v = mul(); while (T[i] === '+' || T[i] === '-') { const up = T[i++] === '+' ? 1 : -1, p = lone(), w = mul(); v += up * (p && !pct ? v * w : w); if (!p) pct = false; } return v; };
  try { const v = add(); return i === T.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
export const say = v => (Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) : v).toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) < 1 && v ? 4 : 2 });
