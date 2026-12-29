const t = require('node:test'), A = require('node:assert'), S = require('../suche.js'), P = require('../produkte.js');
const a = (laden, name, preis, einheit, menge, abt, mehr) => ({ laden, name, preis, einheit, menge, abt, produkt: P.ordne(name, abt), ...mehr });
const L = [a('billa', 'Clever Vollmilch 3,5%', 1.2, 'ml', 1000, 'milch'), a('spar', 'S-BUDGET Milch', .7, 'ml', 500, 'milch'), a('spar', 'Milka Milchschokolade', 1.5, 'g', 100, 'suess'), a('hofer', 'Milsani Teebutter', 2, 'g', 250, 'milch'),
  a('lidl', 'Butterkekse', 1, 'g', 200, 'suess'), a('lidl', 'Käse Gouda', 2, 'g', 400, 'milch'), a('billa', 'Clever Toilettenpapier', 3, 'stk', 10, 'haushalt'), a('billa', 'Wunderlinge Erdäpfel', 1.2, 'g', 1500, 'obst'),
  a('billa', 'Clever Joghurt Kaffee', .5, 'g', 180, 'milch'), a('billa', 'Jacobs Kaffee gemahlen', 6, 'g', 500, 'getraenke'), a('billa', 'Barilla Spaghetti', 1.9, 'g', 500, 'vorrat'), a('billa', 'Clever Fusilli', .6, 'g', 500, 'vorrat'), a('billa', 'Vegane Extrawurst', 2, 'g', 100, 'fertig'), a('billa', 'Extrawurst', 1, 'g', 100, 'fleisch')];
const n = q => S.suche(L, q).genau.map(x => x.name);
t('Produkt statt Buchstaben', () => { A.deepEqual(n('milch'), ['Clever Vollmilch 3,5%', 'S-BUDGET Milch']); A.deepEqual(n('kaffee'), ['Jacobs Kaffee gemahlen']); A.deepEqual(n('butter'), ['Milsani Teebutter']); });
t('Synonyme', () => { for (const [q, w] of [['klopapier', 'Clever Toilettenpapier'], ['kartoffeln', 'Wunderlinge Erdäpfel'], ['WC-Papier', 'Clever Toilettenpapier']]) A.deepEqual(n(q), [w], q); });
t('Tippfehler', () => { for (const [q, w] of [['mlich', 'S-BUDGET Milch'], ['kartofel', 'Wunderlinge Erdäpfel'], ['toilettenpapir', 'Clever Toilettenpapier'], ['buter', 'Milsani Teebutter'], ['spagetti', 'Barilla Spaghetti']]) A.ok(n(q).includes(w), q); });
t('Ganze Sätze und Wünsche', () => { A.equal(S.suche(L, 'wo gibt es die billigste Butter?').produkt.name, 'Butter'); const f = S.lies('bio milch im angebot bei hofer'); A.ok(f.bio && f.angebot && f.laden === 'hofer'); A.deepEqual(f.mit, ['milch']); });
t('Sorten grenzen ein, Gleichbedeutendes nicht', () => { A.deepEqual(n('spaghetti'), ['Barilla Spaghetti']); A.equal(n('nudeln').length, 2); });
t('Zusatz außerhalb des Produkts', () => A.deepEqual(n('vegane wurst'), ['Vegane Extrawurst']));
t('Menge', () => { A.deepEqual(n('butter 250g'), ['Milsani Teebutter']); A.deepEqual(n('milch 0,5 l'), ['S-BUDGET Milch']); const e = S.suche(L, 'butter 5 kg'); A.equal(e.genau.length, 1); A.equal(e.hinweise.length, 1); });
t('Grundpreis entscheidet, je Laden in gleicher Einheit', () => A.deepEqual(S.jeLaden(S.suche(L, 'milch').genau).map(x => x.laden), ['billa', 'spar']));
t('Vorschläge', () => { A.equal(S.vorschlaege(L, 'but')[0].name, 'Butter'); A.equal(S.vorschlaege(L, 'kartof')[0].name, 'Erdäpfel'); A.equal(S.vorschlaege(L, 'klo')[0].name, 'Toilettenpapier'); A.deepEqual(S.vorschlaege(L, 'x'), []); });
t('Unsinn liefert nichts, ohne Absturz', () => { A.equal(n('xqzzy').length, 0); A.equal(n('((').length, 0); A.equal(n('').length, 0); });
t('Jedes Muster ist gültig', () => P.PRODUKTE.forEach(p => { new RegExp(p.ja); new RegExp(p.nein); p.varianten.forEach(v => new RegExp(v.muster)); p.abt.forEach(x => A.ok(x === '*' || P.ABTEILUNGEN[x], p.name)); }));
t('Falsch geschriebener Artikel verdrängt das Produkt nicht', () => { const K = [...L, a('billa', 'Basis Fix Spagetti Carbonara', .8, 'stk', 1, 'vorrat')]; const e = S.suche(K, 'spagetti'); A.equal(e.produkt.name, 'Nudeln'); A.deepEqual(e.genau.map(x => x.name), ['Barilla Spaghetti']); });
