/* Ordnet Artikel einer Abteilung zu. Billa, Spar und Lidl liefern Warengruppen mit, für den Rest lernt ein kleines
   Wortmodell (Naive Bayes) täglich aus den rund 40.000 schon eingeordneten Artikeln. */
import P from '../produkte.js';
const B = { 0: 'obst', 1: 'brot', 2: 'getraenke', 3: 'milch', 4: 'tk', 5: 'vorrat', 6: 'suess', 7: 'drogerie', 8: 'haushalt', 9: 'tier', A: 'fleisch', B: 'drogerie', C: 'fleisch', D: 'vorrat', F: 'fleisch' };
const BILLA = { '05': 'suess', '100': 'fertig', '101': 'fertig', '102': 'fertig', '103': 'fertig', '104': 'fertig', '105': 'fertig', 23: 'alkohol', 24: 'alkohol', 25: 'alkohol', 26: 'alkohol', 27: 'alkohol', 31: 'fertig', 36: 'fertig', 37: 'fertig', '5D': 'suess', '5F': 'suess', 73: 'haushalt', D2: 'fertig', D3: 'fertig' };
const SPAR = { '03': 'suess', 21: 'alkohol', 23: 'alkohol', 24: 'alkohol', 25: 'alkohol', 30: 'fertig', 32: 'fleisch', 37: 'fleisch', 39: 'fleisch', '3B': 'fertig', 51: 'drogerie', 60: 'drogerie' };
export const ausCode = (laden, code) => !code ? '' : (laden === 'billa' ? BILLA : SPAR)[code] || B[code[0]] || '';
const LIDL = [[/obst & gem/i, 'obst'], [/k.se, milch/i, 'milch'], [/fleisch-? & fisch|fleisch & gefl|wurst|fisch/i, 'fleisch'], [/b.c?kerei|brot/i, 'brot'], [/tiefk/i, 'tk'], [/wein|bier|spirit|alkohol/i, 'alkohol'], [/getr.nk|kaffee|tee/i, 'getraenke'], [/s..igkeit|snack|s..waren|knabber/i, 'suess'], [/vorrat|gew.rz|.le|fr.hst.ck|back/i, 'vorrat'], [/drogerie|pflege|baby/i, 'drogerie'], [/haushalt|reinig|wasch/i, 'haushalt'], [/tier/i, 'tier'], [/k.hl|fertig|feinkost|vegan/i, 'fertig']];
export function ausLidlPfad(pfad) {
  if (!pfad) return '';
  const t = pfad.split('/').filter(x => x !== 'Bedürfniswelten');
  if (/bier|wein|spirituosen/i.test(t[0])) return 'alkohol';
  if (!/food/i.test(t[0])) return /tier/i.test(pfad) ? 'tier' : 'sonst';
  return (LIDL.find(([m]) => m.test(t[1] || '')) || [])[1] || '';
}
export function ausBipa(k) {
  const [a, b = ''] = (k || '').split('-');
  if (/^(make|parfum)/.test(a)) return 'kosmetik';
  if (a === 'babykind' && /spielzeug|kleidung|unterwegs/.test(b)) return 'sonst';
  if (/^(pflege|haar|mund|gesundheit|babykind|babywell|love)$/.test(a)) return 'drogerie';
  if (a === 'ernaehrung') return /snack/.test(b) ? 'suess' : /getraenk/.test(b) ? 'getraenke' : 'vorrat';
  return a === 'haushalt' || a === 'tier' ? a : 'sonst';
}
const merkmale = n => { const o = new Set(); for (const w of P.norm(n).match(/[a-z]{2,}/g) || []) { o.add(w); if (w.length > 5) o.add('$' + w.slice(-5)).add('^' + w.slice(0, 5)); if (w.length > 8) o.add('$' + w.slice(-7)); } return o; };
export function lerne(paare) {
  const n = {}, w = {}, v = new Set(), ges = {};
  for (const [name, a] of paare) { if (!a) continue; n[a] = (n[a] || 0) + 1; const m = w[a] = w[a] || new Map(); for (const t of merkmale(name)) { m.set(t, (m.get(t) || 0) + 1); v.add(t); ges[a] = (ges[a] || 0) + 1; } }
  const alle = Object.values(n).reduce((a, b) => a + b, 0), kl = Object.keys(n);
  return (name, ohne = '') => {
    const f = [...merkmale(name)].filter(t => v.has(t)); if (!f.length) return '';
    let best = '', top = -Infinity;
    for (const a of kl) { if (a === ohne) continue; let s = Math.log(n[a] / alle) * .5; for (const t of f) s += Math.log(((w[a].get(t) || 0) + .1) / (n[a] + 1)); if (s > top) { top = s; best = a; } }
    return best;
  };
}
