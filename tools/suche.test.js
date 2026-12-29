const t = require('node:test'), A = require('node:assert'), S = require('../suche.js');
const a = (laden, name, preis, einheit, menge) => ({ laden, name, preis, einheit, menge });
const L = [a('billa', 'Clever Vollmilch 3,5%', 1.2, 'ml', 1000), a('spar', 'Milka Milchschokolade', 1.5, 'g', 100), a('spar', 'S-BUDGET Milch', .7, 'ml', 500), a('hofer', 'Teebutter', 2, 'g', 250), a('lidl', 'Butterkekse', 1, 'g', 200), a('lidl', 'Käse Gouda', 2, 'g', 400)];
t('Grundwort vor Beiwort', () => { const r = S.suche(L, 'milch'); A.equal(r.genau.length, 2); A.equal(r.weitere.length, 1); });
t('Grundpreis entscheidet', () => A.deepEqual(S.sortiere(S.suche(L, 'Milch').genau, 'grund').map(x => x.laden), ['billa', 'spar']));
t('Packungsgröße', () => { A.equal(S.suche(L, 'butter 250g').genau[0].laden, 'hofer'); A.equal(S.suche(L, 'butter 1/4').genau.length, 0); A.equal(S.suche(L, 'milch 0,5 l').genau[0].laden, 'spar'); });
t('Umlaut und Ausschluss', () => { A.equal(S.suche(L, 'kase').genau.length, 1); A.equal(S.suche(L, 'milch -clever').genau.length, 1); });
t('Bester je Laden nur in gleicher Einheit', () => A.deepEqual(S.jeLaden([...L.slice(0, 3)]).map(x => x.einheit), ['ml', 'ml']));
t('Sorte und Zutat sind nicht das Produkt', () => { const K = [a('billa', 'Clever Joghurt Kaffee', .5, 'g', 180), a('hofer', 'Milfina Fruchtjoghurt, Kaffee', .5, 'g', 180), a('billa', 'Jacobs Filterkaffee gemahlen', 6, 'g', 500), a('billa', 'Penne mit Kaffee', 1, 'g', 500)]; const r = S.suche(K, 'kaffee'); A.deepEqual(r.genau.map(x => x.preis), [6]); A.equal(r.weitere.length, 3); });
