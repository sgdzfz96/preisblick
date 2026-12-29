'use strict';
const LAEDEN = { billa: 'Billa', hofer: 'Hofer', lidl: 'Lidl', spar: 'Spar' }, { ABTEILUNGEN, PRODUKTE } = Produkte;
/* Der tägliche Abruf legt die Preise in einen eigenen Zweig; daten.json hier ist die Reserve. */
const QUELLEN = ['https://raw.githubusercontent.com/sgdzfz96/preisblick/preise/daten.json', 'daten.json'];
const ALLTAG = ['Milch', 'Butter', 'Eier', 'Brot', 'Faschiertes', 'Hühnerfleisch', 'Käse', 'Erdäpfel', 'Nudeln', 'Kaffee', 'Bier', 'Toilettenpapier'];
const HEUTE = new Date().toLocaleDateString('sv'), SEITE = 40;
const $ = id => document.getElementById(id);
const el = (t, k, ...kinder) => { const e = document.createElement(t); if (k) e.className = k; e.append(...kinder.flat().filter(x => x != null && x !== false && x !== '')); return e; };
const knopf = (k, tun, ...kinder) => { const b = el('button', k, ...kinder); b.type = 'button'; b.onclick = tun; return b; };
const euro = n => '€ ' + n.toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const zahl = n => n.toLocaleString('de-AT', { maximumFractionDigits: 2 });
const tag = (s, jahr) => new Date(s + 'T12:00').toLocaleDateString('de-AT', { day: 'numeric', month: jahr ? 'long' : 'short', ...(jahr ? { year: 'numeric' } : {}) });
const pfeil = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'pfeil'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'm9 5 7 7-7 7'); s.append(p); return s; };

let alle = [], meta = {}, beste = [], zeige = SEITE, filter = null;
let aus = new Set(); try { aus = new Set(JSON.parse(localStorage.getItem('pb-aus') || '[]')); } catch { }
const frisch = () => ({ nur: false, bio: false, variante: '', sort: '', produkt: '' });
const heute = a => !a.vom && !(a.ab > HEUTE);

/* Der Reihe nach: die Reserve wird nur geladen, wenn der aktuelle Stand nicht erreichbar oder zu alt für diese App ist. */
async function lade() {
  for (const u of QUELLEN) {
    try {
      const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) continue;
      const d = await r.json(); if (!(d.version >= 2)) continue;
      const nr = d.produkte.map(n => PRODUKTE.findIndex(p => p.name === n));
      alle = d.artikel.map(([l, name, preis, vorher, einheit, menge, bio, angebot, bis, url, ab, hinweis, vom, abt, p]) =>
        ({ laden: d.reihenfolge[l], name, preis, vorher, einheit, menge, bio: !!bio, angebot, bis, url, ab, hinweis, vom, abt, produkt: p < 0 ? -1 : nr[p] })).filter(a => !a.bis || a.bis >= HEUTE);
      meta = d.laeden; return;
    } catch { }
  }
  throw new Error('Keine Preise erreichbar');
}
/* Günstigster heutiger Preis je Alltagsprodukt, nur in den gewählten Geschäften. */
function rechne() {
  const g = PRODUKTE.map(() => []); for (const a of alle) if (a.produkt >= 0 && heute(a) && !aus.has(a.laden)) g[a.produkt].push(a);
  beste = g.map(l => Suche.jeLaden(l));
}

/* ---------- Bausteine ---------- */
const schild = l => el('span', 'schild ' + l, LAEDEN[l]);
const menge = a => !(a.menge > 0) ? '' : a.einheit === 'g' ? (a.menge >= 1000 ? zahl(a.menge / 1000) + ' kg' : zahl(a.menge) + ' g') : a.einheit === 'ml' ? (a.menge >= 1000 ? zahl(a.menge / 1000) + ' l' : zahl(a.menge) + ' ml') : a.einheit === 'stk' ? zahl(a.menge) + ' Stück' : a.einheit === 'wg' ? zahl(a.menge) + ' Waschgänge' : '';
const zeitraum = a => a.ab > HEUTE ? `ab ${tag(a.ab)}` + (a.bis && a.bis !== a.ab ? ` bis ${tag(a.bis)}` : '') : a.bis ? (a.bis === HEUTE ? 'nur noch heute' : `bis ${tag(a.bis)}`) : '';
const grundtext = a => { const g = Suche.grund(a); return g ? `${euro(g.wert)} je ${g.je}` : ''; };
function name(a) {
  if (!/^https:\/\//.test(a.url || '')) return el('span', 'name', a.name);
  const n = el('a', 'name', a.name); n.href = a.url; n.target = '_blank'; n.rel = 'noopener'; return n;
}
function zeile(a) {
  const r = Suche.rabatt(a), z = zeitraum(a);
  const li = el('li', a.vom ? 'alt' : '',
    el('div', 'was', name(a),
      el('span', 'neben', schild(a.laden), [menge(a), a.bio && 'Bio'].filter(Boolean).join(', ')),
      (z || a.hinweis || a.vom) && el('span', 'neben info', [a.hinweis, z, a.vom && 'Preis vom ' + tag(a.vom, true)].filter(Boolean).join(', '))),
    el('div', 'preis', el('b', a.angebot && !a.vom ? 'rot' : '', euro(a.preis)),
      r > 0 && el('span', 'vorher', el('s', '', euro(a.vorher)), el('i', '', `−${Math.round(r * 100)} %`)),
      el('span', 'je', grundtext(a))));
  return li;
}
const liste = (l, max = 1e9) => el('ul', 'liste', l.slice(0, max).map(zeile));
const titel = (t, k) => el('h2', '', t, k && el('small', '', k));
const chip = (text, an, tun) => { const b = knopf('chip', tun, text); b.setAttribute('aria-pressed', !!an); return b; };

function ladenwahl() {
  return el('div', 'chips laeden', Object.keys(LAEDEN).map(l => {
    const b = chip(LAEDEN[l], !aus.has(l), () => { aus.has(l) ? aus.delete(l) : aus.add(l); try { localStorage.setItem('pb-aus', JSON.stringify([...aus])); } catch { } rechne(); zeichne(); });
    b.classList.add(l); return b;
  }));
}
/* Vergleich der Geschäfte. Nur heutige Preise können gewinnen, alte stehen abgesetzt darunter. */
function vergleich(l) {
  const b = Suche.jeLaden(l.filter(heute)); if (!b.length) return null;
  const g0 = Suche.grund(b[0]), frueher = Suche.jeLaden(l.filter(a => a.vom), g0.je).filter(a => !b.some(x => x.laden === a.laden));
  const reihe = (a, i) => {
    const g = Suche.grund(a), mehr = Math.round((g.wert / g0.wert - 1) * 100);
    return el('li', a.vom ? 'alt' : i ? '' : 'sieger', schild(a.laden),
      el('div', 'was', name(a), el('span', 'neben', [`${euro(a.preis)}${menge(a) ? ' für ' + menge(a) : ''}`, a.hinweis, !a.vom && zeitraum(a), a.vom && 'alter Preis, ' + tag(a.vom, true)].filter(Boolean).join(', '))),
      el('div', 'preis', el('b', '', euro(g.wert)), el('span', 'je', 'je ' + g.je), !a.vom && i > 0 && el('span', 'mehr', mehr ? `+${mehr} %` : 'gleich teuer')));
  };
  const bald = Suche.jeLaden(l.filter(a => a.ab > HEUTE), g0.je).find(a => Suche.grund(a).wert < g0.wert);
  const fehlt = Object.keys(LAEDEN).filter(x => !aus.has(x) && ![...b, ...frueher].some(a => a.laden === x));
  return el('section', 'vergleich', el('h2', '', b.length > 1 ? `Am billigsten bei ${LAEDEN[b[0].laden]}` : `Heute nur bei ${LAEDEN[b[0].laden]}`),
    el('ol', '', b.map(reihe), frueher.map(reihe)),
    bald && el('p', 'bald', el('b', '', `Bald billiger: ${euro(Suche.grund(bald).wert)} je ${g0.je}`), ` bei ${LAEDEN[bald.laden]}, ${zeitraum(bald)}${bald.hinweis ? ', ' + bald.hinweis : ''} (${bald.name})`),
    fehlt.length > 0 && el('p', 'neben', `Heute kein vergleichbarer Artikel: ${fehlt.map(x => LAEDEN[x]).join(', ')}`));
}
function werkzeug(sorten) {
  const s = el('select', ''); s.setAttribute('aria-label', 'Sortieren');
  sorten.forEach(([v, t]) => s.append(new Option(t, v, false, v === filter.sort))); s.onchange = () => { filter.sort = s.value; zeige = SEITE; zeichne(); };
  return el('div', 'werkzeug', chip('Nur Angebote', filter.nur, () => { filter.nur = !filter.nur; zeichne(); }), chip('Bio', filter.bio, () => { filter.bio = !filter.bio; zeichne(); }), s);
}
const SORT = [['grund', 'Grundpreis'], ['preis', 'Packungspreis'], ['rabatt', 'Ersparnis']];
function mehr(n) { return n > zeige && knopf('mehr-knopf', () => { zeige += SEITE; zeichne(); }, `Weitere anzeigen (${zahl(n - zeige)})`); }

/* ---------- Ansichten ---------- */
function start() {
  const offen = alle.filter(a => a.angebot && !a.vom && !aus.has(a.laden)), n = {}; offen.forEach(a => n[a.abt] = (n[a.abt] || 0) + 1);
  const kacheln = ALLTAG.map(x => PRODUKTE.findIndex(p => p.name === x)).filter(i => beste[i]?.length).map(i => {
    const a = beste[i][0], g = Suche.grund(a);
    return knopf('kachel', () => gehe({ q: PRODUKTE[i].name }), el('span', 'k-name', PRODUKTE[i].name), el('span', 'k-preis', el('b', '', euro(g.wert)), ` je ${g.je}`), schild(a.laden));
  });
  const essen = Suche.sortiere(offen.filter(a => heute(a) && !/alkohol|drogerie|haushalt|tier|sonst/.test(a.abt) && Suche.rabatt(a) > 0), 'rabatt').slice(0, 8);
  return [ladenwahl(),
    el('section', '', titel('Alltag heute', 'billigster Grundpreis'), el('div', 'kacheln', kacheln)),
    essen.length > 0 && el('section', '', titel('Größte Ersparnis bei Lebensmitteln'), liste(essen)),
    el('section', '', titel('Angebote nach Abteilung'), el('ul', 'abteilungen', Object.keys(ABTEILUNGEN).filter(k => n[k]).map(k => el('li', '', knopf('', () => gehe({ a: k }), el('span', '', ABTEILUNGEN[k]), el('small', '', zahl(n[k])), pfeil())))))];
}
function abteilung(k) {
  if (!filter.sort) { filter.sort = 'rabatt'; filter.nur = true; }
  let l = alle.filter(a => a.abt === k && !a.vom && !aus.has(a.laden));
  const n = new Map(); l.forEach(a => a.produkt >= 0 && n.set(a.produkt, (n.get(a.produkt) || 0) + 1));
  const top = [...n].filter(x => x[1] > 2).sort((a, b) => b[1] - a[1]).slice(0, 9);
  l = Suche.sortiere(l.filter(a => (!filter.nur || a.angebot) && (!filter.bio || a.bio)), filter.sort);
  return [el('h1', '', ABTEILUNGEN[k]), ladenwahl(),
    top.length > 0 && el('div', 'chips', top.map(([i]) => knopf('chip leise', () => gehe({ q: PRODUKTE[i].name }), PRODUKTE[i].name))),
    werkzeug(SORT), el('p', 'anzahl', `${zahl(l.length)} ${filter.nur ? 'Angebote' : 'Artikel'}`), l.length ? liste(l, zeige) : leer('Hier gibt es mit diesen Filtern gerade nichts.'), mehr(l.length)];
}
function ergebnis(q) {
  const e = Suche.suche(alle, q); if (!filter.sort) { filter.sort = 'grund'; filter.nur = e.filter.angebot; filter.bio = e.filter.bio; }
  const laden = e.filter.laden, passt = a => (laden ? a.laden === laden : !aus.has(a.laden)) && (!filter.nur || a.angebot) && (!filter.bio || a.bio);
  let genau = e.genau.filter(passt), weitere = e.weitere.filter(passt);
  const sorten = (e.produkt && !e.enger ? e.produkt.varianten : []).map(v => ({ ...v, re: new RegExp(v.muster) })).filter(v => genau.some(a => !a.vom && v.re.test(Suche.norm(a.name))));
  const v = sorten.find(v => v.name === filter.variante); if (v) { genau = genau.filter(a => v.re.test(Suche.norm(a.name))); weitere = []; }
  const jetzt = Suche.sortiere(genau.filter(a => !a.vom), filter.sort), dazu = Suche.sortiere(weitere.filter(a => !a.vom), filter.sort), alt = Suche.sortiere([...genau, ...weitere].filter(a => a.vom), 'grund');
  const n = jetzt.length + dazu.length + alt.length, kopf = e.produkt && !e.enger ? e.produkt.name : q.charAt(0).toUpperCase() + q.slice(1);
  const verwandt = !n || e.produkt ? [] : Suche.vorschlaege(alle, q).filter(x => x.produkt >= 0);
  return [el('h1', '', kopf), laden ? el('p', 'hinweis', `Nur bei ${LAEDEN[laden]}`) : ladenwahl(), e.hinweise.map(h => el('p', 'hinweis', h)),
    verwandt.length > 0 && el('div', 'chips', verwandt.map(x => knopf('chip leise', () => gehe({ q: x.name }), x.name))),
    sorten.length > 1 && el('div', 'chips', [chip('Alle', !v, () => { filter.variante = ''; zeige = SEITE; zeichne(); }), ...sorten.map(s => chip(s.name, s === v, () => { filter.variante = s === v ? '' : s.name; zeige = SEITE; zeichne(); }))]),
    vergleich(genau.length ? genau : weitere),
    (n > 0 || filter.nur || filter.bio) && werkzeug(SORT),
    !n && leer(aus.size === 4 ? 'Du hast alle Geschäfte ausgeblendet. Tippe oben auf ein Geschäft.' : filter.nur || filter.bio ? 'Mit diesen Filtern gibt es nichts. Schalte „Nur Angebote“ oder „Bio“ aus.' : `Zu „${q}“ gibt es keinen Artikel. Versuch einen allgemeineren Begriff, zum Beispiel „Käse“ statt der Sorte.`),
    jetzt.length > 0 && el('section', '', titel('Alle Artikel', zahl(jetzt.length)), liste(jetzt, zeige)),
    dazu.length > 0 && zeige > jetzt.length && el('section', '', titel(jetzt.length ? 'Kommt auch vor in' : 'Ähnliche Artikel', zahl(dazu.length)), liste(dazu, zeige - jetzt.length)),
    alt.length > 0 && zeige > jetzt.length + dazu.length && el('section', '', titel(`${LAEDEN[alt[0].laden]}: alte Preise`, 'nur zur Orientierung'), liste(alt, zeige - jetzt.length - dazu.length)), mehr(n)];
}
const leer = t => el('p', 'leer', t);

/* ---------- Navigation: jede Ansicht hat eine Adresse, die Zurück-Taste funktioniert ---------- */
const ort = () => { const u = new URL(location).searchParams; return { q: u.get('q') || '', a: ABTEILUNGEN[u.get('a')] ? u.get('a') : '' }; };
function gehe(z, ersetze) {
  const u = new URL(location); u.search = ''; if (z.q) u.searchParams.set('q', z.q); if (z.a) u.searchParams.set('a', z.a);
  if (u.href !== location.href) history[ersetze ? 'replaceState' : 'pushState'](null, '', u); zeigeOrt();
}
function zeigeOrt() { filter = frisch(); zeige = SEITE; zu(); $('q').value = ort().q; $('leer').hidden = !$('q').value; zeichne(); scrollTo(0, 0); }
function zeichne() {
  if (!alle.length) return; const o = ort();
  $('main').replaceChildren(...[(o.q || o.a) && knopf('zurueck', () => gehe({}), pfeil(), 'Übersicht'), ...(o.q ? ergebnis(o.q) : o.a ? abteilung(o.a) : start())].flat().filter(Boolean));
  document.title = (o.q || ABTEILUNGEN[o.a] ? (o.q || ABTEILUNGEN[o.a]) + ' – ' : '') + 'Preisblick';
}
addEventListener('popstate', zeigeOrt);
$('start').onclick = e => { e.preventDefault(); gehe({}); };

/* ---------- Vorschläge ---------- */
let wahl = -1, uhr;
function zu() { $('vor').hidden = true; $('q').setAttribute('aria-expanded', 'false'); $('q').removeAttribute('aria-activedescendant'); wahl = -1; }
function schlageVor() {
  const l = alle.length ? Suche.vorschlaege(alle, $('q').value) : []; if (!l.length) return zu();
  $('vor').replaceChildren(...l.map((v, i) => {
    const b = v.produkt >= 0 && beste[v.produkt][0], g = b && Suche.grund(b);
    const li = el('li', '', el('span', '', v.name || v.wort.charAt(0).toUpperCase() + v.wort.slice(1)), el('small', '', g ? [`ab ${euro(g.wert)} je ${g.je} `, schild(b.laden)] : v.anzahl ? `${v.anzahl} Artikel` : ''));
    li.id = 'v' + i; li.setAttribute('role', 'option'); li.onpointerdown = e => e.preventDefault(); li.onclick = () => { gehe({ q: v.name || v.wort }); $('q').blur(); }; return li;
  }));
  wahl = -1; $('vor').hidden = false; $('q').setAttribute('aria-expanded', 'true');
}
$('q').oninput = () => { $('leer').hidden = !$('q').value; clearTimeout(uhr); uhr = setTimeout(schlageVor, 90); };
$('q').onfocus = () => { if ($('q').value && $('q').value !== ort().q) schlageVor(); };
$('q').onblur = () => { clearTimeout(uhr); zu(); };
$('q').onkeydown = e => {
  const l = [...$('vor').children]; if (e.key === 'Escape') return zu(); if ($('vor').hidden || !/^Arrow(Up|Down)$/.test(e.key)) return;
  e.preventDefault(); wahl = (wahl + (e.key === 'ArrowDown' ? 1 : -1) + l.length + (wahl < 0 && e.key === 'ArrowUp' ? 1 : 0)) % l.length;
  l.forEach((x, i) => x.setAttribute('aria-selected', i === wahl)); $('q').setAttribute('aria-activedescendant', 'v' + wahl);
};
$('leer').onclick = () => { $('q').value = ''; $('leer').hidden = true; zu(); $('q').focus(); };
$('form').onsubmit = e => { e.preventDefault(); clearTimeout(uhr); const x = $('vor').children[wahl]; if (x) return x.click(); const q = $('q').value.trim(); gehe({ q }); $('q').blur(); };

function fuss() {
  $('stand').replaceChildren(el('details', '', el('summary', '', `Preise vom ${tag(Object.values(meta).reduce((m, x) => x.stand > m ? x.stand : m, ''), true)}`),
    el('ul', '', Object.keys(LAEDEN).map(l => { const m = meta[l], spaet = m && (m.alt || (Date.now() - new Date(m.stand + 'T12:00')) / 864e5 > 4); return el('li', '', schild(l), el('span', '', m ? `${tag(m.stand, true)}, ${zahl(m.artikel)} Artikel. ${m.hinweis || ''}${spaet ? ' Die Quelle liefert seither keine neuen Preise.' : ''}` : 'Keine Daten verfügbar.')); })),
    el('p', '', 'Billa zählt als Angebot, was in den letzten 14 Tagen billiger wurde. Billa und Spar kommen von heisse-preise.io, Hofer und Lidl von ihren Webseiten. Preise ohne Gewähr, in der Filiale können sie abweichen.')));
}
$('q').value = ort().q; $('leer').hidden = !$('q').value; filter = frisch();
lade().then(() => { rechne(); zeichne(); fuss(); }, () => { $('main').replaceChildren(leer('Die Preise konnten nicht geladen werden. Prüfe die Internetverbindung und lade die Seite neu.')); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
