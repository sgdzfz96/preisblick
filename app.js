'use strict';
const LAEDEN = { billa: 'Billa', spar: 'Spar', hofer: 'Hofer', lidl: 'Lidl' };
/* Der tägliche Abruf legt die Preise in einen eigenen Zweig; daten.json hier ist der mitgelieferte Stand. */
const QUELLEN = ['https://raw.githubusercontent.com/sgdzfz96/preisblick/preise/daten.json', 'daten.json'];
const $ = id => document.getElementById(id), SEITE = 60;
const euro = n => n.toLocaleString('de-AT', { style: 'currency', currency: 'EUR' });
const datum = s => new Date(s + 'T12:00').toLocaleDateString('de-AT', { day: 'numeric', month: 'long' });
const el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x != null) e.textContent = x; return e; };
const HEUTE = new Date().toLocaleDateString('sv');
let alle = [], meta = {}, zeige = SEITE, sortWahl = { suche: 'grund', stoebern: 'rabatt' };
let aus = new Set(); try { aus = new Set(JSON.parse(localStorage.getItem('pb-aus') || '[]')); } catch { }

function entpacke(d) {
  meta = d.laeden;
  return d.artikel.map(([l, name, preis, vorher, einheit, menge, bio, angebot, bis, url, ab, hinweis, vom]) =>
    ({ laden: d.reihenfolge[l], name, preis, vorher, einheit, menge, bio: !!bio, angebot, bis, url, ab, hinweis, vom })).filter(a => !a.bis || a.bis >= HEUTE);
}
async function lade() {
  const da = (await Promise.allSettled(QUELLEN.map(u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }))))
    .filter(r => r.status === 'fulfilled').map(r => r.value).sort((a, b) => b.stand.localeCompare(a.stand));
  if (!da.length) throw 0;
  alle = entpacke(da[0]);
}
function menge(a) {
  if (!(a.menge > 0)) return '';
  const z = n => n.toLocaleString('de-AT', { maximumFractionDigits: 2 });
  if (a.einheit === 'g') return a.menge >= 1000 ? z(a.menge / 1000) + ' kg' : z(a.menge) + ' g';
  if (a.einheit === 'ml') return a.menge >= 1000 ? z(a.menge / 1000) + ' l' : z(a.menge) + ' ml';
  if (a.einheit === 'stk') return z(a.menge) + ' Stück';
  return a.einheit === 'wg' ? z(a.menge) + ' Waschgänge' : '';
}
const datumJahr = s => new Date(s + 'T12:00').toLocaleDateString('de-AT', { day: 'numeric', month: 'long', year: 'numeric' });
const zeitraum = a => [a.ab > HEUTE && 'ab ' + datum(a.ab), a.bis && 'bis ' + datum(a.bis)].filter(Boolean).join(' ');
const schild = l => el('span', 'schild ' + l, LAEDEN[l]);
const jeText = a => { const g = Suche.grund(a); return g ? `${euro(g.wert)} je ${g.je}` : ''; };

function zeile(a) {
  const li = el('li', a.angebot ? 'an' : ''), m = el('div', 'was'), p = el('div', 'preis');
  let n = el('span', 'name', a.name);
  if (a.url && /^https:\/\//.test(a.url)) { n = el('a', 'name', a.name); n.href = a.url; n.target = '_blank'; n.rel = 'noopener'; }
  m.append(n, el('span', 'neben', [menge(a), a.bio && 'Bio', a.angebot === 2 && 'Preis gesenkt', a.hinweis, zeitraum(a), a.vom && 'Preis vom ' + datumJahr(a.vom)].filter(Boolean).join(', ')));
  const r = Suche.rabatt(a);
  p.append(el('b', '', euro(a.preis)));
  if (r > 0) { const s = el('span', 'alt'); s.append(el('s', '', euro(a.vorher)), ` −${Math.round(r * 100)} %`); p.append(s); }
  p.append(el('span', 'je', jeText(a)));
  li.append(schild(a.laden), m, p); return li;
}
/* Verglichen wird nur, was heute gilt. Alte Preise stehen darunter, können aber nie gewinnen. */
function vergleich(l, alt) {
  const v = $('vergleich'), b = Suche.jeLaden(l.filter(a => !(a.ab > HEUTE))); v.replaceChildren(); v.hidden = !b.length; if (!b.length) return;
  const g0 = Suche.grund(b[0]);
  v.append(el('h2', '', b.length > 1 ? `Am billigsten bei ${LAEDEN[b[0].laden]}` : `Nur bei ${LAEDEN[b[0].laden]} gefunden`));
  const reihe = a => {
    const li = el('li'), g = Suche.grund(a), t = el('div', 'was'), p = el('div', 'preis');
    t.append(el('span', 'name', a.name), el('span', 'neben', [[euro(a.preis), menge(a)].filter(Boolean).join(' für '), a.hinweis, zeitraum(a), a.vom && 'alter Preis vom ' + datumJahr(a.vom)].filter(Boolean).join(', ')));
    p.append(el('b', '', euro(g.wert)), el('span', 'je', `je ${g.je}` + (a === b[0] || a.vom ? '' : `, +${Math.round((g.wert / g0.wert - 1) * 100)} %`)));
    li.append(schild(a.laden), t, p); if (a.vom) li.className = 'veraltet'; return li;
  };
  const ol = el('ol'), frueher = Suche.jeLaden(alt.filter(a => Suche.grund(a)?.je === g0.je)); ol.append(...b.map(reihe), ...frueher.map(reihe)); v.append(ol);
  const fehlt = Object.keys(LAEDEN).filter(x => !aus.has(x) && ![...b, ...frueher].some(a => a.laden === x));
  if (fehlt.length) v.append(el('p', 'neben', 'Heute kein vergleichbarer Treffer bei ' + fehlt.map(x => LAEDEN[x]).join(' und ') + '.'));
}
function block(titel, l, max) {
  const s = el('section'), ul = el('ul', 'artikel'); if (titel) s.append(el('h2', '', titel));
  ul.append(...l.slice(0, max).map(zeile)); s.append(ul); return s;
}
function zeichne() {
  const q = $('q').value.trim(), nur = $('nur').checked || !q, modus = q ? 'suche' : 'stoebern';
  $('nur').disabled = !q; $('nur').parentElement.hidden = !q;
  const wahl = q ? [['grund', 'Grundpreis'], ['preis', 'Packungspreis'], ['rabatt', 'Ersparnis']] : [['rabatt', 'Ersparnis'], ['grund', 'Grundpreis'], ['preis', 'Packungspreis']];
  $('sort').replaceChildren(...wahl.map(([v, t]) => new Option(t, v, false, v === sortWahl[modus])));
  const passt = alle.filter(a => !aus.has(a.laden) && (!nur || a.angebot) && (!$('bio').checked || a.bio));
  const e = q ? Suche.suche(passt, q) : { genau: passt, weitere: [] };
  const genau = Suche.sortiere(e.genau.filter(a => !a.vom), sortWahl[modus]), alt = Suche.sortiere([...e.genau, ...e.weitere].filter(a => a.vom), sortWahl[modus]), weitere = Suche.sortiere(e.weitere.filter(a => !a.vom), sortWahl[modus]);
  const n = genau.length + weitere.length + alt.length, zahl = n.toLocaleString('de-AT');
  $('status').textContent = n ? (q ? `${zahl} Treffer` : Object.keys(LAEDEN).filter(l => !aus.has(l)).map(l => { const k = genau.filter(a => a.laden === l).length; return `${LAEDEN[l]} ${k ? k.toLocaleString('de-AT') : meta[l]?.alt ? 'derzeit nicht abrufbar' : 'keine'}`; }).join(', ')) :
    aus.size === 4 ? 'Alle Geschäfte sind ausgeblendet. Tippe oben auf ein Geschäft.' :
      q ? `Nichts gefunden für „${q}“. Versuch ein kürzeres Wort oder lass die Packungsgröße weg.` : 'Für diese Auswahl gibt es gerade keine Angebote.';
  if (q) vergleich(genau, e.genau.filter(a => a.vom)); else $('vergleich').hidden = true;
  const li = $('liste'); li.replaceChildren();
  if (genau.length) li.append(block(q ? 'Alle Treffer' : '', genau, zeige));
  if (weitere.length && zeige > genau.length) li.append(block(genau.length ? 'Enthält den Begriff' : '', weitere, zeige - genau.length));
  if (alt.length && zeige > n - alt.length) li.append(block([...new Set(alt.map(a => LAEDEN[a.laden]))].join(' und ') + ': alte Preise, nur zur Orientierung', alt, zeige - n + alt.length));
  $('mehr').hidden = n <= zeige;
}
function neu() { zeige = SEITE; zeichne(); const u = new URL(location); $('q').value.trim() ? u.searchParams.set('q', $('q').value.trim()) : u.searchParams.delete('q'); history.replaceState(null, '', u); }
function fuss() {
  const f = $('stand'), tage = s => (Date.now() - new Date(s + 'T12:00')) / 864e5; f.replaceChildren(el('h2', '', 'Stand der Preise'));
  const ul = el('ul');
  for (const l in LAEDEN) { const m = meta[l], li = el('li'); li.append(schild(l), el('span', '', m ? `${datumJahr(m.stand)}, ${m.artikel.toLocaleString('de-AT')} Artikel. ${m.hinweis || ''}${m.alt || tage(m.stand) > 4 ? ' Die Quelle liefert seither keine neuen Preise.' : ''}` : 'Keine Daten verfügbar.'));  ul.append(li); }
  f.append(ul, el('p', '', '„Preis gesenkt“ heißt: Der Preis ist kürzlich gefallen, eine beworbene Aktion muss es nicht sein. Billa und Spar kommen von heisse-preise.io, Hofer und Lidl von ihren Webseiten. Preise ohne Gewähr, in der Filiale können sie abweichen.'));
}
for (const l in LAEDEN) {
  const b = el('button', 'schild ' + l, LAEDEN[l]); b.type = 'button'; b.setAttribute('aria-pressed', !aus.has(l));
  b.onclick = () => { aus.has(l) ? aus.delete(l) : aus.add(l); b.setAttribute('aria-pressed', !aus.has(l)); try { localStorage.setItem('pb-aus', JSON.stringify([...aus])); } catch { } neu(); };
  $('laeden').append(b);
}
let uhr; $('q').oninput = () => { clearTimeout(uhr); uhr = setTimeout(neu, 180); };
$('form').onsubmit = e => { e.preventDefault(); clearTimeout(uhr); neu(); $('q').blur(); };
$('nur').onchange = $('bio').onchange = neu;
$('sort').onchange = () => { sortWahl[$('q').value.trim() ? 'suche' : 'stoebern'] = $('sort').value; neu(); };
$('mehr').onclick = () => { zeige += SEITE; zeichne(); };
$('q').value = new URL(location).searchParams.get('q') || '';
lade().then(() => { zeichne(); fuss(); }, () => { $('status').textContent = 'Die Preise konnten nicht geladen werden. Prüfe die Internetverbindung und lade die Seite neu.'; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
