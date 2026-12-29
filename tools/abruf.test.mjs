import t from 'node:test'; import A from 'node:assert';
import { menge, ausHofer, ausLidl, ausHeissePreise } from './aktualisieren.mjs';
t('Mengen', () => {
  A.deepEqual(menge('Je 500 g', '1 kg = 6.38', 3.19), ['g', 500]);
  A.deepEqual(menge('Je 450/500 g', '1 kg = 6.64/5.98', 2.99), ['g', 450]);
  A.deepEqual(menge('Bei 3 Stk. je 340 g (Einzeln = 2.89)', '1 kg = 5.65', 1.92), ['g', 340]);
  A.deepEqual(menge('6 x 0,5 l', '', 5), ['ml', 3000]);
  A.deepEqual(menge('0,2 KG per Stück', '(€ 19,95/1 KG)', 3.99), ['g', 200]);
  A.deepEqual(menge('per Stück', '', 1), ['', 0]);
});
t('Hofer-Kachel', () => {
  const [a] = ausHofer('<div data-test="product-tile"><a href="/produkt/x-1"><div data-test="product-tile__brandname"><p>MILFINA</p></div><div data-test="product-tile__name"><p>Joghurt &amp; Obst</p></div><div data-test="product-tile__unit-of-measurement"><p>180 g per Stück</p></div><div data-test="product-tile__comparison-price"><p>(€ 2,89/1 kg)</p></div><div data-test="product-tile__price"><span class="base-price__regular"><span>€ 1.000,52</span></span></div></a>');
  A.equal(a[1], 'Milfina Joghurt & Obst'); A.equal(a[2], 1000.52); A.equal(a[7], 0);
});
t('Lidl Plus wird ausgewiesen', () => {
  const j = o => `data-grid-data="${JSON.stringify(o).replace(/"/g, '&quot;')}"`;
  const l = ausLidl(j({ fullTitle: 'Bananen', price: {}, lidlPlus: [{ price: { price: .99 } }], regionsPrices: { 1: { currentLidlPlusPrice: { price: { oldPrice: 1.59 } } } } }) + j({ fullTitle: 'Öl', price: { price: 1.49 }, lidlPlus: [{ price: { price: 1.29 } }] }));
  A.equal(l[0][11], 'nur mit Lidl Plus'); A.equal(l[0][3], 1.59); A.equal(l[1][11], 'mit Lidl Plus € 1,29');
});
t('Tote Quelle gilt als alt, ohne Angebote', () => {
  const r = ausHeissePreise([{ store: 'spar', name: 'Milch', price: 1, unavailable: true, unit: 'L', quantity: 1, priceHistory: [{ date: '2026-09-20', price: 1 }, { date: '2026-09-01', price: 2 }] }], 'spar', '2026-09-25');
  A.equal(r.alt, true); A.equal(r.artikel[0][7], 0); A.equal(r.artikel[0][12], '2026-09-20'); A.equal(r.artikel[0][5], 1000);
});
import { ausCode, ausLidlPfad, lerne } from './abteilung.mjs';
t('Abteilungen', () => {
  A.equal(ausCode('billa', '32'), 'milch'); A.equal(ausCode('spar', '32'), 'fleisch'); A.equal(ausCode('spar', ''), '');
  A.equal(ausLidlPfad('Bedürfniswelten/Food und Near Food/Obst & Gemüse/Obst'), 'obst'); A.equal(ausLidlPfad('Bedürfniswelten/Mode/Damen'), 'sonst'); A.equal(ausLidlPfad('Bedürfniswelten/Wein, Bier und Spirituosen/Bier & Cider'), 'alkohol');
  const f = lerne([['Bergkäse', 'milch'], ['Almkäse', 'milch'], ['Roggenbrot', 'brot'], ['Hausbrot', 'brot']]); A.equal(f('Milsani Käse Bergkäse'), 'milch'); A.equal(f('Dinkel Roggenbrot'), 'brot');
});
import { ausHoferSeite } from './aktualisieren.mjs';
t('Hofer Produktseite', () => {
  const s = (preis, da = 'InStock') => `<script type="application/ld+json">{"offers":{"price":"${preis}","availability":"https://schema.org/${da}"},"@type":"Product","name":"CUCINA NOBILE Mortadella","brand":{"name":"CUCINA NOBILE"}}</script><div data-test="product-details__unit-of-measurement" class="x"><span>150 g per Packung</span> <span>(€ 0,99/100 g)</span></div>`;
  const a = ausHoferSeite(s('1.49'), 'https://www.hofer.at/produkt/x'); A.deepEqual(a.slice(1, 6), ['Cucina Nobile Mortadella', 1.49, 0, 'g', 150]);
  A.equal(ausHoferSeite(s('1.49').replace('CUCINA NOBILE Mortadella', 'Blütenmuskateller').replace('"CUCINA NOBILE"', '"HOFER"'), 'x')[1], 'Blütenmuskateller');
  A.equal(ausHoferSeite(s(''), 'x'), null); A.equal(ausHoferSeite(s('1.49', 'OutOfStock'), 'x'), null); A.equal(ausHoferSeite('', 'x'), null);
});
import { ausBipaArtikel, ausBipaSeite } from './aktualisieren.mjs';
import { ausBipa } from './abteilung.mjs';
t('Bipa', () => {
  const b = o => ausBipaArtikel({ productName: 'Test Shampoo', productId: 'B3-7', c_displayedPrice: 6, c_insteadPrice: '', c_basePrice: '100 ml 2,40', c_inhalt: '250 ml', c_category: 'haar-pflege', orderable: true, ...o });
  A.deepEqual(b({}).slice(1, 8), ['Test Shampoo', 6, 0, 'ml', 250, 0, 0]); A.equal(b({})[9], 'b:7'); A.equal(b({})[13], 'drogerie');
  const g = b({ c_effectivePriceBadges: ['1+1 Gratis'] }); A.deepEqual([g[2], g[3], g[5], g[7]], [3, 6, 250, 1]); A.match(g[11], /1\+1 gratis/);
  A.equal(b({ c_effectivePriceBadges: ['2+1 Gratis'] })[2], 4);
  const s = b({ c_effectivePriceBadges: ['Abverkauf'], c_insteadPrice: 8, orderable: false }); A.deepEqual([s[2], s[3], s[7]], [6, 8, 1]);
  A.equal(b({ orderable: false }), null); A.equal(b({ c_effectivePriceBadges: ['EinfachPreiswert'] })[7], 0);
  A.deepEqual(b({ c_inhalt: '64 Stück', c_basePrice: '1 Stk 0,07', c_displayedPrice: 4.79 }).slice(4, 6), ['stk', 64]);
  A.deepEqual(b({ c_inhalt: '20 Rollen', c_basePrice: '' }).slice(4, 6), ['stk', 20]); A.deepEqual(b({ c_inhalt: '30 Waschgänge', c_basePrice: '1 Waschgang 0,20' }).slice(4, 6), ['wg', 30]);
  A.equal(ausBipaSeite('<html>'), null); A.equal(ausBipa('make-up-lippe'), 'kosmetik'); A.equal(ausBipa('ernaehrung-snackssuessigkeiten-x'), 'suess'); A.equal(ausBipa(''), 'sonst');
});
