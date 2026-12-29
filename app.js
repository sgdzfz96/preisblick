'use strict';
const LAEDEN = { billa: 'Billa', hofer: 'Hofer', lidl: 'Lidl', bipa: 'Bipa', spar: 'Spar' }, ORTE = { ...LAEDEN, dm: 'dm' }, { ABTEILUNGEN, PRODUKTE } = Produkte;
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
const zeichen = (d, k = '') => { const n = x => document.createElementNS('http://www.w3.org/2000/svg', x), s = n('svg'), p = n('path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', k); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
const pfeil = () => zeichen('m9 5 7 7-7 7', 'pfeil');
let meldeUhr; const melde = t => { $('meldung').textContent = t; $('meldung').className = 'an'; clearTimeout(meldeUhr); meldeUhr = setTimeout(() => $('meldung').className = '', 2200); };

let alle = [], meta = {}, beste = [], zeige = SEITE, filter = null;
let aus = new Set(); try { aus = new Set(JSON.parse(localStorage.getItem('pb-aus') || '[]')); } catch { }
const frisch = () => ({ nur: false, bio: false, variante: '', sort: '', produkt: '' });
const heute = a => !a.vom && !(a.ab > HEUTE) && !a.hinweis.includes('ausverkauft');

/* Der Reihe nach: die Reserve wird nur geladen, wenn der aktuelle Stand nicht erreichbar oder zu alt für diese App ist. */
async function lade() {
  for (const u of QUELLEN) {
    try {
      const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) continue;
      const d = await r.json(); if (!(d.version >= 2)) continue;
      const nr = d.produkte.map(n => PRODUKTE.findIndex(p => p.name === n));
      alle = d.artikel.map(([l, name, preis, vorher, einheit, menge, bio, angebot, bis, url, ab, hinweis, vom, abt, p]) =>
        ({ laden: d.reihenfolge[l], name, preis, vorher, einheit, menge, bio: !!bio, angebot, bis, url: url.startsWith('b:') ? 'https://www.bipa.at/p/x/B3-' + url.slice(2) : url, ab, hinweis, vom, abt, produkt: p < 0 ? -1 : nr[p] })).filter(a => !a.bis || a.bis >= HEUTE);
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
const schild = l => el('span', 'schild ' + l, ORTE[l]);
const menge = a => !(a.menge > 0) ? '' : a.einheit === 'g' ? (a.menge >= 1000 ? zahl(a.menge / 1000) + ' kg' : zahl(a.menge) + ' g') : a.einheit === 'ml' ? (a.menge >= 1000 ? zahl(a.menge / 1000) + ' l' : zahl(a.menge) + ' ml') : a.einheit === 'stk' ? zahl(a.menge) + ' Stück' : a.einheit === 'wg' ? zahl(a.menge) + ' Waschgänge' : '';
const zeitraum = a => a.ab > HEUTE ? `ab ${tag(a.ab)}` + (a.bis && a.bis !== a.ab ? ` bis ${tag(a.bis)}` : '') : a.bis ? (a.bis === HEUTE ? 'nur noch heute' : `bis ${tag(a.bis)}`) : '';
const grundtext = a => { const g = Suche.grund(a); return g ? `${euro(g.wert)} je ${g.je}` : ''; };
function name(a) {
  if (!/^https:\/\//.test(a.url || '')) return el('span', 'name', a.name);
  const n = el('a', 'name', a.name); n.href = a.url; n.target = '_blank'; n.rel = 'noopener'; return n;
}
function zeile(a) {
  const r = Suche.rabatt(a), z = zeitraum(a), k = { name: a.name, laden: a.laden };
  const plus = knopf('plus', () => { const da = Liste.hat(k); da ? Liste.weg(da.id) : Liste.dazu(k); stelle(); melde(da ? 'Von der Einkaufsliste genommen' : 'Steht auf der Einkaufsliste'); });
  const stelle = () => { const da = !!Liste.hat(k); plus.setAttribute('aria-pressed', da); plus.setAttribute('aria-label', a.name + (da ? ' von der Einkaufsliste nehmen' : ' auf die Einkaufsliste setzen')); plus.replaceChildren(zeichen(da ? 'm5 12.5 4.5 4.5L19 7.5' : 'M12 5v14M5 12h14')); };
  stelle();
  const li = el('li', a.vom ? 'alt' : '',
    el('div', 'was', name(a),
      el('span', 'neben', schild(a.laden), [menge(a), a.bio && 'Bio'].filter(Boolean).join(', ')),
      (z || a.hinweis || a.vom) && el('span', 'neben info', [a.hinweis, z, a.vom && 'Preis vom ' + tag(a.vom, true)].filter(Boolean).join(', '))),
    el('div', 'preis', el('b', a.angebot && !a.vom ? 'rot' : '', euro(a.preis)),
      r > 0 && el('span', 'vorher', el('s', '', euro(a.vorher)), el('i', '', `−${Math.round(r * 100)} %`)),
      el('span', 'je', grundtext(a))), plus);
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
const aussen = (t, u) => { const a = el('a', 'aussen', t); a.href = u; a.target = '_blank'; a.rel = 'noopener'; return a; };
const dmSuche = q => 'https://www.dm.at/search?query=' + encodeURIComponent(q);
function vergleich(l, suchwort) {
  const b = Suche.jeLaden(l.filter(heute)); if (!b.length) return null;
  const g0 = Suche.grund(b[0]), frueher = Suche.jeLaden(l.filter(a => a.vom), g0.je).filter(a => !b.some(x => x.laden === a.laden));
  const reihe = (a, i) => {
    const g = Suche.grund(a), mehr = Math.round((g.wert / g0.wert - 1) * 100);
    return el('li', a.vom ? 'alt' : i ? '' : 'sieger', schild(a.laden),
      el('div', 'was', name(a), el('span', 'neben', [`${euro(a.preis)}${menge(a) ? ' für ' + menge(a) : ''}`, a.hinweis, !a.vom && zeitraum(a), a.vom && 'alter Preis, ' + tag(a.vom, true)].filter(Boolean).join(', '))),
      el('div', 'preis', el('b', '', euro(g.wert)), el('span', 'je', 'je ' + g.je), !a.vom && i > 0 && el('span', 'mehr', mehr ? `+${mehr} %` : 'gleich teuer')));
  };
  const bald = Suche.jeLaden(l.filter(a => a.ab > HEUTE), g0.je).find(a => Suche.grund(a).wert < g0.wert);
  const drogerie = /drogerie|kosmetik|haushalt|tier/.test(b[0].abt);
  const fehlt = Object.keys(LAEDEN).filter(x => !aus.has(x) && (x !== 'bipa' || drogerie) && ![...b, ...frueher].some(a => a.laden === x));
  return el('section', 'vergleich', el('h2', '', b.length > 1 ? `Am billigsten bei ${LAEDEN[b[0].laden]}` : `Heute nur bei ${LAEDEN[b[0].laden]}`),
    el('ol', '', b.map(reihe), frueher.map(reihe)),
    bald && el('p', 'bald', el('b', '', `Bald billiger: ${euro(Suche.grund(bald).wert)} je ${g0.je}`), ` bei ${LAEDEN[bald.laden]}, ${zeitraum(bald)}${bald.hinweis ? ', ' + bald.hinweis : ''} (${bald.name})`),
    fehlt.length > 0 && el('p', 'neben', `Heute kein vergleichbarer Artikel: ${fehlt.map(x => LAEDEN[x]).join(', ')}`), drogerie && el('p', 'neben', aussen('Preis bei dm nachsehen', dmSuche(suchwort))));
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
  const essen = Suche.sortiere(offen.filter(a => heute(a) && !/alkohol|drogerie|kosmetik|haushalt|tier|sonst/.test(a.abt) && Suche.rabatt(a) > 0), 'rabatt').slice(0, 8);
  return [ladenwahl(),
    el('section', '', titel('Aktionen je Geschäft'), el('ul', 'abteilungen', Object.keys(LAEDEN).filter(l => aktionenVon(l).length).map(l => el('li', '', knopf('', () => gehe({ s: 'aktionen', l }), schild(l), el('span', '', 'Alle Aktionen'), el('small', '', zahl(aktionenVon(l).length)), pfeil()))))),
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
    werkzeug(SORT), el('p', 'anzahl', `${zahl(l.length)} ${filter.nur ? 'Angebote' : 'Artikel'}`), l.length ? strom(l) : leer('Hier gibt es mit diesen Filtern gerade nichts.')];
}
/* Lange Listen wachsen beim Scrollen von selbst weiter. */
function strom(l) {
  const u = el('ul', 'liste'), k = knopf('mehr-knopf', () => weiter(), ''), d = el('div', 'strom', u, k); let n = 0;
  const w = new IntersectionObserver(e => e[0].isIntersecting && weiter(), { rootMargin: '600px' });
  function weiter() { u.append(...l.slice(n, n += SEITE).map(zeile)); const rest = l.length - n; k.textContent = `Weitere anzeigen (${zahl(Math.max(rest, 0))})`; if (rest <= 0) { w.disconnect(); k.remove(); } else { w.unobserve(k); w.observe(k); } }
  weiter(); return d;
}

/* ---------- Aktionen je Geschäft ---------- */
let aktionen = {};
const aktionenVon = l => aktionen[l] || (aktionen[l] = alle.filter(a => a.laden === l && a.angebot && !a.vom));
const ERKLAERT = {
  billa: 'Hier steht alles, was bei Billa in den letzten 14 Tagen billiger wurde. Mengenaktionen wie „1+1 gratis“ nennt unsere Quelle nicht.',
  hofer: 'Alle Aktionen von hofer.at. Einen alten Preis nennt Hofer nicht.',
  lidl: 'Alle Aktionen von lidl.at.',
  bipa: 'Alle Aktionen aus dem Bipa-Onlineshop. Wie lange sie gelten, steht dort nicht.',
};
const GESPERRT = {
  spar: ['Spar sperrt automatische Abrufe. Seine Aktionen kann ich hier deshalb nicht auflisten.', 'Aktionen auf spar.at ansehen', 'https://www.spar.at/'],
  dm: ['dm sperrt automatische Abrufe. Preise und Aktionen kann ich hier deshalb nicht auflisten. Auf der Einkaufsliste kannst du dm trotzdem als Geschäft wählen.', 'dm.at öffnen', 'https://www.dm.at/'],
};
function aktionsseite(l) {
  const reiter = el('div', 'reiter', Object.keys(ORTE).map(x => { const n = x === 'dm' ? 0 : aktionenVon(x).length, b = knopf(x, () => gehe({ s: 'aktionen', l: x }, true), el('b', '', ORTE[x]), el('small', '', n ? zahl(n) : '–')); b.setAttribute('aria-pressed', x === l); return b; }));
  const kopf = [el('h1', '', `Aktionen bei ${ORTE[l]}`), reiter];
  if (GESPERRT[l]) return [...kopf, el('div', 'leer', el('p', '', GESPERRT[l][0]), aussen(GESPERRT[l][1], GESPERRT[l][2]))];
  const ganz = aktionenVon(l), bald = ganz.filter(a => a.ab > HEUTE), jetzt = ganz.filter(a => !(a.ab > HEUTE)), f = filter;
  if (!f.sort) f.sort = ganz.some(a => a.vorher) ? 'rabatt' : 'preis'; if (!f.wann) f.wann = jetzt.length ? 'jetzt' : 'bald';
  const ort = el('div'), abt = el('select'), feld = el('input', 'feld'); feld.type = 'search'; feld.placeholder = `In ${zahl(ganz.length)} Aktionen suchen`; feld.setAttribute('aria-label', 'In diesen Aktionen suchen'); feld.value = f.text || '';
  const fuelle = () => {
    const w = Suche.norm(f.text || '').split(/\s+/).filter(Boolean), basis = (f.wann === 'bald' ? bald : jetzt).filter(a => w.every(x => Suche.norm(a.name).includes(x)));
    const n = {}; basis.forEach(a => n[a.abt] = (n[a.abt] || 0) + 1); const wahl = n[f.abt] ? f.abt : '';
    abt.replaceChildren(...[['', 'Alle Abteilungen', basis.length], ...Object.keys(ABTEILUNGEN).filter(k => n[k]).map(k => [k, ABTEILUNGEN[k], n[k]])].map(([k, t, z]) => new Option(`${t} (${zahl(z)})`, k, false, k === wahl)));
    const treffer = Suche.sortiere(basis.filter(a => !wahl || a.abt === wahl), f.sort); ort.replaceChildren(treffer.length ? strom(treffer) : leer('Dazu gibt es hier keine Aktion.'));
  };
  abt.setAttribute('aria-label', 'Abteilung'); abt.onchange = () => { f.abt = abt.value; fuelle(); };
  feld.oninput = () => { f.text = feld.value; fuelle(); };
  const s = el('select'); s.setAttribute('aria-label', 'Sortieren'); [['rabatt', 'Ersparnis'], ['preis', 'Preis'], ['grund', 'Grundpreis']].forEach(([v, t]) => s.append(new Option(t, v, false, v === f.sort))); s.onchange = () => { f.sort = s.value; fuelle(); };
  const zeit = bald.length && jetzt.length ? [['jetzt', `Gilt heute ${zahl(jetzt.length)}`], ['bald', `Demnächst ${zahl(bald.length)}`]].map(([k, t]) => { const b = chip(t, f.wann === k, () => { f.wann = k; zeichne(); }); return b; }) : [];
  fuelle();
  return [...kopf, el('p', 'anzahl', ERKLAERT[l]), zeit.length > 0 && el('div', 'zeit', zeit), feld, el('div', 'auswahl', abt, s), ort];
}

/* ---------- Einkaufsliste: bleibt nur auf diesem Gerät ---------- */
const Liste = {
  l: (() => { try { const x = JSON.parse(localStorage.getItem('pb-liste') || '[]'); return Array.isArray(x) ? x.filter(e => e && typeof e.name === 'string') : []; } catch { return []; } })(),
  merke() { try { localStorage.setItem('pb-liste', JSON.stringify(this.l)); } catch { melde('Die Liste kann hier nicht gespeichert werden'); } zaehler(); },
  /* Mit "laden" ist ein bestimmter Artikel gemeint, ohne sucht die App das billigste Geschäft. "bei" ist ein selbst gewähltes Geschäft. */
  hat(k) { return this.l.find(e => (e.laden || '') === (k.laden || '') && Suche.norm(e.name) === Suche.norm(k.name)); },
  dazu(k) { const da = this.hat(k); if (da) { if (da.ok) da.ok = false; else da.n++; } else this.l.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: k.name, laden: k.laden || '', bei: '', n: 1, ok: false }); this.merke(); },
  weg(id) { this.l = this.l.filter(e => e.id !== id); this.merke(); },
};
function zaehler() { const n = Liste.l.filter(e => !e.ok).length; $('zahl').textContent = n; $('zahl').hidden = !n; }
/* Billigster heutiger Artikel je Geschäft zu einem Listeneintrag. */
const gemerkt = new Map();
function preise(name) {
  if (!gemerkt.has(name)) { const e = Suche.suche(alle, name), g = Suche.haushalt(e.genau.filter(heute)), l = Suche.jeLaden(g); gemerkt.set(name, l.length ? l : Suche.sortiere(g, 'preis').filter((a, i, x) => x.findIndex(b => b.laden === a.laden) === i)); }
  return gemerkt.get(name);
}
function loese(e) {
  if (e.laden) { const a = alle.filter(a => a.laden === e.laden && a.name === e.name && !a.vom).sort((a, b) => (a.ab > HEUTE) - (b.ab > HEUTE) || a.preis - b.preis)[0]; return { ort: e.laden, a: a || null }; }
  if (e.bei) return { ort: e.bei, a: preise(e.name).find(a => a.laden === e.bei) || null };
  const a = preise(e.name).find(a => !aus.has(a.laden)); return { ort: a ? a.laden : '', a: a || null };
}
function eintrag(e, { ort, a }) {
  const aendere = f => { f(); Liste.merke(); zeichne(); };
  const hak = knopf('hak', () => aendere(() => { e.ok = !e.ok; }), zeichen('m5 12.5 4.5 4.5L19 7.5')); hak.setAttribute('role', 'checkbox'); hak.setAttribute('aria-checked', e.ok); hak.setAttribute('aria-label', e.name + ' erledigt');
  const z = (t, l, f) => { const b = knopf('', () => aendere(f), t); b.setAttribute('aria-label', l); return b; };
  let wo = null;
  if (!e.laden && !e.ok) {
    wo = el('select', 'wo'); wo.setAttribute('aria-label', `Geschäft für ${e.name}`); wo.append(new Option('Billigstes Geschäft', '', false, !e.bei));
    for (const l of Object.keys(ORTE)) { const p = preise(e.name).find(x => x.laden === l); wo.append(new Option(ORTE[l] + (p ? `, ${euro(p.preis)}` : ''), l, false, e.bei === l)); }
    wo.onchange = () => aendere(() => { e.bei = wo.value; });
  }
  const info = a ? [e.laden ? '' : a.name, menge(a), a.hinweis, zeitraum(a)].filter(Boolean).join(', ') : e.laden ? 'Diese Aktion ist vorbei, gerade kein Preis' : ort && ort !== 'dm' ? `Kein aktueller Preis von ${ORTE[ort]}` : '';
  return el('li', e.ok ? 'fertig' : '', hak, el('div', 'was', el('span', 'name', e.name), !e.ok && info && el('span', 'neben', info), !e.ok && ort === 'dm' && el('span', 'neben', aussen('Preis bei dm nachsehen', dmSuche(e.name))), wo),
    el('div', 'rechts', a && !e.ok && el('b', '', euro(Suche.kosten(a, e.n))), !e.ok && el('div', 'anz', z(e.n > 1 ? '−' : zeichen('M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7'), e.n > 1 ? `${e.name}: eins weniger` : `${e.name} löschen`, () => e.n > 1 ? e.n-- : Liste.l = Liste.l.filter(x => x !== e)), el('span', '', e.n), z('+', `${e.name}: eins mehr`, () => e.n++))));
}
function listenseite() {
  const feld = el('input', 'feld'); feld.placeholder = 'Milch, Brot, Zahnpasta'; feld.setAttribute('aria-label', 'Was brauchst du?'); feld.autocomplete = 'off'; feld.enterKeyHint = 'done';
  const los = el('button', 'haupt', 'Hinzufügen'); los.type = 'submit';
  const form = el('form', 'neu', feld, los); form.onsubmit = ev => { ev.preventDefault(); const n = feld.value.split(/[,;\n]/).map(x => x.trim().slice(0, 80)).filter(Boolean); if (!n.length) return feld.focus(); n.forEach(x => Liste.dazu({ name: x.charAt(0).toUpperCase() + x.slice(1) })); zeichne(); document.querySelector('.neu input').focus(); };
  const offen = Liste.l.filter(e => !e.ok).map(e => [e, loese(e)]), fertig = Liste.l.filter(e => e.ok), summe = l => l.reduce((s, [e, x]) => s + (x.a ? Suche.kosten(x.a, e.n) : 0), 0);
  const gruppen = [...Object.keys(ORTE), ''].map(o => [o, offen.filter(x => x[1].ort === o)]).filter(x => x[1].length), ohne = offen.filter(x => !x[1].a).length;
  const teile = async () => {
    const t = gruppen.map(([o, l]) => (o ? ORTE[o] : 'Ohne Preis') + ':\n' + l.map(([e, x]) => `- ${e.n > 1 ? e.n + '× ' : ''}${e.name}${x.a && !e.laden ? ` (${x.a.name})` : ''}${x.a ? ' ' + euro(Suche.kosten(x.a, e.n)) : ''}`).join('\n')).join('\n\n');
    try { if (navigator.share) await navigator.share({ title: 'Einkaufsliste', text: t }); else { await navigator.clipboard.writeText(t); melde('Liste kopiert'); } } catch (f) { if (f.name !== 'AbortError') melde('Teilen hat nicht geklappt'); }
  };
  return [el('h1', '', 'Einkaufsliste'), form,
    !Liste.l.length && el('p', 'leer', 'Deine Liste ist leer. Schreib oben hinein, was du brauchst. Die App teilt alles auf die billigsten Geschäfte auf. Bei jedem Artikel gibt es außerdem ein Plus.'),
    offen.length > 0 && el('div', 'summe', el('span', '', el('b', '', `Zusammen etwa ${euro(summe(offen))}`), ohne > 0 && el('small', '', `${ohne} ohne Preis`)), knopf('chip', teile, 'Teilen')),
    gruppen.map(([o, l]) => el('section', 'gruppe', el('h2', '', o ? schild(o) : 'Ohne Preis', o && summe(l) > 0 && el('small', '', euro(summe(l)))), el('ul', 'einkauf', l.map(x => eintrag(...x))))),
    fertig.length > 0 && el('section', 'gruppe', titel('Erledigt', zahl(fertig.length)), el('ul', 'einkauf', fertig.map(e => eintrag(e, { ort: '', a: null }))), knopf('mehr-knopf', () => { Liste.l = Liste.l.filter(e => !e.ok); Liste.merke(); zeichne(); }, 'Erledigte entfernen'))];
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
  return [el('h1', '', kopf), laden ? el('p', 'hinweis', `Nur bei ${ORTE[laden]}`) : ladenwahl(), e.hinweise.map(h => el('p', 'hinweis', h)),
    verwandt.length > 0 && el('div', 'chips', verwandt.map(x => knopf('chip leise', () => gehe({ q: x.name }), x.name))),
    sorten.length > 1 && el('div', 'chips', [chip('Alle', !v, () => { filter.variante = ''; zeige = SEITE; zeichne(); }), ...sorten.map(s => chip(s.name, s === v, () => { filter.variante = s === v ? '' : s.name; zeige = SEITE; zeichne(); }))]),
    vergleich(genau.length ? genau : weitere, kopf),
    q && knopf('haupt', () => { const da = Liste.hat({ name: kopf }); da ? gehe({ s: 'liste' }) : Liste.dazu({ name: kopf }); if (!da) { melde('Steht auf der Einkaufsliste'); zeichne(); } }, Liste.hat({ name: kopf }) ? 'Zur Einkaufsliste' : `${kopf} auf die Einkaufsliste`),
    (n > 0 || filter.nur || filter.bio) && werkzeug(SORT),
    !n && leer(laden === 'dm' ? 'Von dm gibt es hier keine Preise, dm sperrt automatische Abrufe.' : aus.size === Object.keys(LAEDEN).length ? 'Du hast alle Geschäfte ausgeblendet. Tippe oben auf ein Geschäft.' : filter.nur || filter.bio ? 'Mit diesen Filtern gibt es nichts. Schalte „Nur Angebote“ oder „Bio“ aus.' : `Zu „${q}“ gibt es keinen Artikel. Versuch einen allgemeineren Begriff, zum Beispiel „Käse“ statt der Sorte.`),
    jetzt.length > 0 && el('section', '', titel('Alle Artikel', zahl(jetzt.length)), liste(jetzt, zeige)),
    dazu.length > 0 && zeige > jetzt.length && el('section', '', titel(jetzt.length ? 'Kommt auch vor in' : 'Ähnliche Artikel', zahl(dazu.length)), liste(dazu, zeige - jetzt.length)),
    alt.length > 0 && zeige > jetzt.length + dazu.length && el('section', '', titel(`${LAEDEN[alt[0].laden]}: alte Preise`, 'nur zur Orientierung'), liste(alt, zeige - jetzt.length - dazu.length)), mehr(n)];
}
const leer = t => el('p', 'leer', t);

/* ---------- Navigation: jede Ansicht hat eine Adresse, die Zurück-Taste funktioniert ---------- */
const ort = () => { const u = new URL(location).searchParams; return { q: u.get('q') || '', a: ABTEILUNGEN[u.get('a')] ? u.get('a') : '', s: /^(aktionen|liste)$/.test(u.get('s')) ? u.get('s') : '', l: ORTE[u.get('l')] ? u.get('l') : 'billa' }; };
function gehe(z, ersetze) {
  const u = new URL(location); u.search = ''; if (z.q) u.searchParams.set('q', z.q); for (const k of ['a', 's', 'l']) if (z[k]) u.searchParams.set(k, z[k]);
  if (u.href !== location.href) history[ersetze ? 'replaceState' : 'pushState'](null, '', u); zeigeOrt();
}
function zeigeOrt() { filter = frisch(); zeige = SEITE; zu(); $('q').value = ort().q; $('leer').hidden = !$('q').value; zeichne(); scrollTo(0, 0); }
function zeichne() {
  if (!alle.length) return; const o = ort();
  $('main').replaceChildren(...[(o.q || o.a) && knopf('zurueck', () => gehe({}), pfeil(), 'Übersicht'), ...(o.q ? ergebnis(o.q) : o.a ? abteilung(o.a) : o.s === 'liste' ? listenseite() : o.s ? aktionsseite(o.l) : start())].flat().filter(Boolean));
  document.title = [o.q || ABTEILUNGEN[o.a] || { liste: 'Einkaufsliste', aktionen: `Aktionen bei ${ORTE[o.l]}` }[o.s], 'Preisblick'].filter(Boolean).join(' – ');
  document.querySelectorAll('nav a').forEach(a => a.dataset.s === o.s ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}
addEventListener('popstate', zeigeOrt);
$('start').onclick = e => { e.preventDefault(); gehe({}); };
document.querySelectorAll('nav a').forEach(a => a.onclick = e => { e.preventDefault(); gehe({ s: a.dataset.s }); });
addEventListener('storage', e => { if (e.key === 'pb-liste') location.reload(); });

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
    el('p', '', 'Billa zählt als Angebot, was in den letzten 14 Tagen billiger wurde. Billa und Spar kommen von heisse-preise.io, Hofer, Lidl und Bipa von ihren Webseiten. Preise ohne Gewähr, in der Filiale können sie abweichen.')));
}
$('q').value = ort().q; $('leer').hidden = !$('q').value; filter = frisch(); zaehler();
lade().then(() => { rechne(); zeichne(); fuss(); }, () => { $('main').replaceChildren(leer('Die Preise konnten nicht geladen werden. Prüfe die Internetverbindung und lade die Seite neu.')); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
