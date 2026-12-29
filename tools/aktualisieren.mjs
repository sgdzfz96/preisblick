/* Holt die österreichischen Preise und schreibt eine daten.json.
   Aufruf: node aktualisieren.mjs <ziel.json> [vorheriger-stand.json]
   Fällt eine Quelle aus, bleibt der letzte Stand dieses Geschäfts erhalten (mit altem Datum). */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import P from '../produkte.js';
import { ausBipa, ausCode, ausLidlPfad, lerne } from './abteilung.mjs';

export const REIHE = ['billa', 'spar', 'hofer', 'lidl', 'bipa'];
const HEUTE = new Date().toLocaleDateString('sv', { timeZone: 'Europe/Vienna' });
const TAGE = 14, runde = n => Math.round(n * 100) / 100;

async function hole(url, art = 'json') {
  for (let v = 1; ; v++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(art === 'json' ? 180000 : 30000), headers: { accept: art === 'json' ? 'application/json' : 'text/html' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r[art]();
    } catch (e) { if (v === 3) throw new Error(`${new URL(url).host}: ${e.message} ${e.cause?.code || ''}`); await new Promise(f => setTimeout(f, 3000 * v)); }
  }
}

/* Eine Zeile in daten.json:
   [Laden, Name, Preis, vorher|0, Einheit, Menge, Bio, Angebot (0 nein, 1 Aktion, 2 Preis gesenkt), bis, URL, ab, Hinweis, Preis vom (nur bei alten Daten), Abteilung, Produkt (Index in "produkte", -1 = keines)] */
const zeile = o => [REIHE.indexOf(o.laden), o.name.replace(/\s+/g, ' ').trim(), runde(o.preis), o.vorher > o.preis ? runde(o.vorher) : 0, o.einheit || '', o.menge > 0 ? +(+o.menge).toFixed(3) : 0,
  o.bio ? 1 : 0, o.angebot || 0, o.bis || '', o.url || '', o.ab || '', o.hinweis || '', o.vom || '', o.abt || ''];

const EINHEIT = { g: ['g', 1], dag: ['g', 10], kg: ['g', 1000], ml: ['ml', 1], cl: ['ml', 10], l: ['ml', 1000], stk: ['stk', 1], 'stück': ['stk', 1], er: ['stk', 1], flaschen: ['stk', 1], dosen: ['stk', 1], wl: ['wg', 1], wg: ['wg', 1] };
const zahl = s => parseFloat(s.replace(',', '.'));
/* packung: "Je 500 g", "6 x 0,5 l", "Bei 3 Stk. je 340 g"; grund: "1 kg = 6.38", "(€ 1,99/100 g)". Der Grundpreis hat Vorrang, wenn sich beide widersprechen. */
export function menge(packung, grund, preis) {
  const p = (packung || '').toLowerCase().split('(')[0].replace(/^bei .*?je /, ''), g = (grund || '').toLowerCase();
  const m = /(?:(\d+)\s*x\s*)?(\d+(?:[.,]\d+)?)\s*-?\s*(kg|dag|g|ml|cl|l|stk|stück|flaschen|dosen|er|wl|wg)(?![a-zäöü])/.exec(p);
  let r = m ? [EINHEIT[m[3]][0], +((+m[1] || 1) * zahl(m[2]) * EINHEIT[m[3]][1]).toFixed(3)] : ['', 0];
  const v = /(\d+(?:[.,]\d+)?)\s*(kg|dag|g|ml|cl|l|stk|stück|wl|wg)(?![a-zäöü])\.?\s*=\s*(\d+(?:[.,]\d+)?)/.exec(g), h = /€\s*(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)\s*(kg|dag|g|ml|cl|l|stk|stück|wl|wg)(?![a-zäöü])/.exec(g);
  const [n, e, w] = v ? [v[1], v[2], v[3]] : h ? [h[2], h[3], h[1]] : [];
  if (n && zahl(w) > 0) {
    const x = preis / zahl(w) * zahl(n) * EINHEIT[e][1];
    if (r[0] !== EINHEIT[e][0] || Math.abs(r[1] / x - 1) > .06) r = [EINHEIT[e][0], Math.round(x) || +x.toFixed(3)];
  }
  return r;
}

/* Billa und Spar: heisse-preise.io, tägliche Preise samt Verlauf. */
export function ausHeissePreise(roh, laden, heute = HEUTE) {
  const grenze = new Date(new Date(heute) - TAGE * 864e5).toISOString().slice(0, 10), alle = roh.filter(a => a.store === laden && a.name && a.price > 0 && a.priceHistory?.length);
  const frisch = alle.filter(a => !a.unavailable), alt = frisch.length < MIN[laden];
  /* Liefert die Quelle ein Geschäft nicht mehr, sind dort alle Artikel "unavailable". Dann nur Preise aus dem letzten Jahr der Daten, mit Datum. */
  const zuletzt = alle.reduce((m, a) => a.priceHistory[0].date > m ? a.priceHistory[0].date : m, '');
  const nimm = alt ? alle.filter(a => a.priceHistory[0].date >= zuletzt.slice(0, 4)) : frisch;
  return {
    stand: alt ? zuletzt : heute, alt,
    artikel: nimm.map(a => {
      const [jetzt, davor] = a.priceHistory, gesenkt = !alt && davor && jetzt.date >= grenze && davor.price > a.price;
      const u = EINHEIT[String(a.unit || '').toLowerCase()];
      return zeile({ laden, name: a.name, preis: a.price, vorher: gesenkt ? davor.price : 0, einheit: u ? u[0] : '', menge: u ? a.quantity * u[1] : 0, bio: a.bio, angebot: gesenkt ? 2 : 0,
        url: laden === 'billa' && a.url ? 'https://shop.billa.at/produkte/' + a.url.replace(/^\//, '') : '', vom: alt ? jetzt.date : '', abt: ausCode(laden, a.category) });
    }),
  };
}

const klartext = s => s.replace(/<[^>]*>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const schoen = s => s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s\-&/])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : s;

/* Hofer: Kacheln der öffentlichen Produkt- und Angebotsseiten. */
export function ausHofer(html, ab = '') {
  return html.split('data-test="product-tile"').slice(1).map(k => {
    const feld = n => klartext((new RegExp(`data-test="product-tile__${n}"[^>]*>([\\s\\S]*?)</div>`).exec(k) || [])[1] || '').replace(/,$/, '');
    const url = (/href="(\/produkt\/[^"]+)"/.exec(k) || [])[1], von = k.indexOf('data-test="product-tile__price"');
    const block = k.slice(von, k.indexOf('</a>', von)), preis = (/base-price__regular"[^>]*>\s*<span>\s*€\s*([\d.]+,\d\d)/.exec(block) || [])[1];
    const strich = (/<(?:s|del)\b[^>]*>[^€]*€\s*([\d.]+,\d\d)/.exec(block) || /(?:was|previous|strike)[^>]*>[^€]*€\s*([\d.]+,\d\d)/.exec(block) || [])[1];
    if (!url || !preis) return null;
    const marken = [...k.matchAll(/class="base-label [^>]*>([\s\S]*?)<\/div>/g)].map(m => klartext(m[1])), tief = marken.includes('Tiefpreisaktion');
    const z = s => zahl(s.replace(/\./g, '')), marke = schoen(feld('brandname')), titel = feld('name'), name = titel.toLowerCase().startsWith(marke.toLowerCase()) ? titel : `${marke} ${titel}`;
    const [einheit, n] = menge(feld('unit-of-measurement').replace(/\/ATG/, ''), feld('comparison-price').replace(/\/ATG/, ''), z(preis));
    return zeile({ laden: 'hofer', name, preis: z(preis), vorher: strich ? z(strich) : 0, einheit, menge: n, bio: /\bbio/i.test(name), angebot: ab || strich || tief ? 1 : 0, ab, hinweis: [tief && 'Tiefpreisaktion', marken.includes('ONLINESHOP') && 'nur im Onlineshop'].filter(Boolean).join(', '), url: 'https://www.hofer.at' + url });
  }).filter(Boolean);
}
/* Hofer: einzelne Produktseite, für Artikel, die in der Liste fehlen. Ohne Preis kommt null zurück. */
export function ausHoferSeite(html, url) {
  let d; for (const m of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) try { const x = JSON.parse(m[1]); if (x['@type'] === 'Product') d = x; } catch { }
  const preis = +d?.offers?.price; if (!d?.name || !(preis > 0) || !/InStock$/.test(d.offers.availability || '')) return null;
  const voll = klartext(d.name), marke = /^(hofer|no.?brand)?$/i.test(d.brand?.name || '') ? '' : klartext(d.brand.name), rest = voll.toLowerCase().startsWith(marke.toLowerCase()) ? voll.slice(marke.length).trim() : voll, name = `${schoen(marke)} ${rest}`.trim();
  const pack = klartext((/data-test="product-details__unit-of-measurement"[^>]*>([\s\S]*?)<\/div>/.exec(html) || [])[1] || '').replace(/\/ATG/g, '');
  const [einheit, n] = menge(pack, pack, preis);
  return zeile({ laden: 'hofer', name, preis, einheit, menge: n, bio: /\bbio/i.test(name), url });
}
async function hofer() {
  const B = 'https://www.hofer.at', erste = await hole(B + '/produkte', 'text'), letzte = Math.max(1, ...[...erste.matchAll(/\?page=(\d+)/g)].map(m => +m[1])), m = new Map();
  const merke = l => l.forEach(a => { const v = m.get(a[9]); if (!v || (a[7] && (!v[7] || a[10] < v[10]))) m.set(a[9], a); });
  merke(ausHofer(erste));
  let ende = Math.min(letzte, 80);
  for (let s = 2; s <= ende; s += 3) {
    const seiten = await Promise.all([0, 1, 2].filter(i => s + i <= 80).map(i => hole(`${B}/produkte?page=${s + i}`, 'text')));
    const l = seiten.map(h => ausHofer(h)); l.forEach(merke);
    const mehr = Math.max(...seiten.flatMap(h => [...h.matchAll(/\?page=(\d+)/g)].map(x => +x[1])), 0);
    ende = Math.min(80, Math.max(ende, l.some(x => x.length) ? mehr : 0));
  }
  const tage = [...new Set([...(await hole(B + '/angebote', 'text')).matchAll(/\/angebote\/(\d{4}-\d\d-\d\d)/g)].map(x => x[1]))];
  for (const t of tage) merke(ausHofer(await hole(`${B}/angebote/${t}`, 'text'), t));
  /* Das Produktverzeichnis nennt mehr Artikel als die Liste. Fällt es aus, bleibt es bei der Liste. */
  try {
    const fehlt = [...(await hole(B + '/sitemap_products.xml', 'text')).matchAll(/<loc>(https:\/\/www\.hofer\.at\/produkt\/[^<]+)<\/loc>/g)].map(x => x[1]).filter(u => !m.has(u)).slice(0, 800);
    await Promise.all([0, 1, 2, 3].map(async () => { for (let u; (u = fehlt.pop());) { const a = ausHoferSeite(await hole(u, 'text').catch(() => ''), u); if (a) m.set(u, a); } }));
  } catch (e) { console.log(`::warning::hofer Produktverzeichnis: ${e.message}`); }
  return { stand: HEUTE, artikel: [...m.values()], hinweis: 'Hofer zeigt online nur einen Teil des Sortiments mit Preis und nennt bei Angeboten keinen alten Preis.' };
}

/* Lidl: nur Angebote, Daten stecken in den öffentlichen Aktionsseiten. */
const tag = s => s ? new Date(s * 1000).toLocaleDateString('sv', { timeZone: 'Europe/Vienna' }) : '';
export function ausLidl(html) {
  return [...html.matchAll(/data-grid-data="([^"]*)"/g)].map(m => { try { return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')); } catch { return null; } }).filter(d => d && d.fullTitle && !d.isLidlGiftCard).map(d => {
    const n = d.price?.price > 0 ? d.price : null, plus = d.lidlPlus?.[0]?.price?.price > 0 ? d.lidlPlus[0].price : null, p = n || plus;
    if (!p) return null;
    const region = Object.values(d.regionsPrices || {})[0]?.currentLidlPlusPrice?.price, name = klartext(d.fullTitle), pack = p.packaging?.text || '';
    const ab3 = /^bei .*?(?= je )/i.exec(pack)?.[0], [einheit, mng] = menge(pack, p.basePrice?.text, p.price);
    const hinweis = [ab3 && `Preis ${ab3.replace(/^B/, 'b')}`, !n ? 'nur mit Lidl Plus' : plus && plus.price < n.price ? `mit Lidl Plus € ${plus.price.toFixed(2).replace('.', ',')}` : ''].filter(Boolean).join(', ');
    return zeile({ laden: 'lidl', name: name.replace(/^([\p{Lu}\d'&.\- ]{3,}?)(?= \p{Lu}?\p{Ll})/u, s => schoen(s)), preis: p.price, vorher: n ? n.oldPrice : plus.oldPrice || region?.oldPrice, einheit, menge: mng, bio: /\bbio\b/i.test(name), abt: ausLidlPfad(d.keyfacts?.wonCategoryPrimary), angebot: 1, bis: tag(d.storeEndDate), ab: tag(d.storeStartDate), hinweis, url: d.canonicalUrl ? 'https://www.lidl.at' + d.canonicalUrl : '' });
  }).filter(Boolean);
}
async function lidl() {
  const B = 'https://www.lidl.at', gesehen = new Set(), m = new Map(); let offen = ['/', '/c/essen-trinken/s10068374'];
  while (offen.length && gesehen.size < 90) {
    const los = offen.splice(0, 3); los.forEach(u => gesehen.add(u));
    for (const h of await Promise.all(los.map(u => hole(B + u, 'text').catch(() => '')))) {
      for (const a of ausLidl(h)) if (!a[8] || a[8] >= HEUTE) m.set(a[9] + a[10], a);
      for (const [u] of h.matchAll(/\/c\/store\/[^"#?&<\\]*\/a\d+/g)) if (!gesehen.has(u) && !offen.includes(u)) offen.push(u);
    }
  }
  return { stand: HEUTE, artikel: [...m.values()], hinweis: 'Lidl veröffentlicht online nur Angebote, keine normalen Regalpreise.' };
}

/* Bipa: der ganze Onlineshop, die Artikeldaten stecken als JSON in den öffentlichen Kategorieseiten.
   Bei "1+1 gratis" und "2+1 gratis" zählt der Preis je Stück, wenn man die Aktion nutzt. */
const GRATIS = { '1+1 Gratis': 1 / 2, '2+1 Gratis': 2 / 3 };
export function ausBipaSeite(html) {
  const m = /<script[^>]*id="mobify-data"[^>]*>([\s\S]*?)<\/script>/.exec(html); if (!m) return null;
  return JSON.parse(m[1]).__PRELOADED_STATE__?.__reactQuery?.queries?.map(q => q.state?.data?.pageProps?.productSearchResult).find(Boolean) || null;
}
export function ausBipaArtikel(x) {
  const marken = x.c_effectivePriceBadges || [], normal = +x.c_displayedPrice, statt = +x.c_insteadPrice || 0, art = marken.find(b => GRATIS[b]), ab2 = marken.includes('ab2Stck');
  const aktion = art || ab2 || statt > normal || marken.includes('Aktion') || marken.includes('Abverkauf');
  if (!x.productName || !(normal > 0) || (!aktion && !x.orderable) || /^gutschein/.test(x.c_category || '')) return null;
  const kurz = s => (s || '').replace(/Waschg[aä]nge?/i, 'wl').replace(/Liter/i, 'l').replace(/Rollen?/i, 'stk').replace(/(\d)\.(\d{3})/, '$1$2'), basis = kurz(x.c_basePrice).replace(/^(\d+ \S+) ([\d,]+)$/, '$1 = $2');
  /* Grundpreise je Stück und Waschgang sind stark gerundet, da ist der Inhalt genauer. */
  const [einheit, n] = menge(kurz(x.c_inhalt), /\d (stk|wl)\b/i.test(basis) && /\d (stück|stk|wl)\b/i.test(kurz(x.c_inhalt)) ? '' : basis, normal);
  return zeile({ laden: 'bipa', name: klartext(x.productName), preis: art ? normal * GRATIS[art] : normal, vorher: art ? normal : statt, einheit, menge: n, bio: /\bbio\b/i.test(x.productName), angebot: aktion ? 1 : 0, abt: ausBipa(x.c_category), url: x.productId.replace(/^B3-/, 'b:'),
    hinweis: [art === '1+1 Gratis' && '1+1 gratis, Preis je Stück beim Kauf von 2', art === '2+1 Gratis' && '2+1 gratis, Preis je Stück beim Kauf von 3', ab2 && 'ab 2 Stück billiger', marken.includes('Abverkauf') && 'Abverkauf', (x.c_onlineOnly || x.c_online_only) && 'nur im Onlineshop', !x.orderable && 'online ausverkauft'].filter(Boolean).join(', ') });
}
async function bipa() {
  const seite = async o => { const r = ausBipaSeite(await hole(`https://www.bipa.at/c/bipa-online-shop?limit=200&offset=${o}`, 'text')); if (!r) throw new Error(`Bipa: Seite ${o} ohne Daten`); return r; };
  const erste = await seite(0), offen = [], alle = [...erste.hits]; for (let o = 200; o < Math.min(erste.total, 40000); o += 200) offen.push(o);
  let fehlt = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (offen.length) { try { alle.push(...((await seite(offen.shift())).hits || [])); } catch { fehlt++; } } }));
  if (fehlt > 3) throw new Error(`${fehlt} Seiten fehlen`);
  /* Dasselbe Produkt in vielen Farben ist ein Eintrag. */
  const m = new Map(); for (const x of alle) { const a = ausBipaArtikel(x); if (a) { const k = [a[1], a[2], a[3], a[4], a[5], a[7]].join('|'); if (!m.has(k) || m.get(k)[11].length > a[11].length) m.set(k, a); } }
  return { stand: HEUTE, artikel: [...m.values()], hinweis: 'Bipa nennt online nicht, bis wann eine Aktion gilt.' };
}

const MIN = { billa: 3000, spar: 3000, hofer: 300, lidl: 20, bipa: 3000 };
export async function baue(alt) {
  const laeden = {}, artikel = [], fehler = [];
  const hp = hole('https://heisse-preise.io/data/latest-canonical.json');
  const erg = await Promise.allSettled([hp.then(r => ausHeissePreise(r, 'billa')), hp.then(r => ausHeissePreise(r, 'spar')), hofer(), lidl(), bipa()]);
  REIHE.forEach((l, i) => {
    let q = erg[i].value;
    if (!q || q.artikel.length < MIN[l]) {
      fehler.push(`${l}: ${erg[i].reason?.message || `nur ${q.artikel.length} Artikel`}`);
      const v = alt?.laeden[l]; if (!v) return;
      q = { ...v, artikel: alt.artikel.filter(a => a[0] === i).map(a => a.length > 14 ? [...a.slice(0, 14), alt.produkte[a[14]] || ''] : [...a.slice(0, 13), '']) };
    } else if (q.alt) fehler.push(`${l}: Quelle liefert seit ${q.stand} keine neuen Preise`);
    if (l === 'billa') q.hinweis = 'Süßes, Knabbergebäck und Damenhygiene fehlen in der Quelle weitgehend.';
    laeden[l] = { ...q, artikel: q.artikel.length }; artikel.push(...q.artikel);
  });
  /* Abteilung ergänzen, wo die Quelle keine nennt, dann das Alltagsprodukt bestimmen. Alte Zeilen haben beides schon. */
  const roh = await hp.catch(() => []), rate = lerne([...roh.filter(a => a.store === 'billa' || a.store === 'spar').map(a => [a.name, ausCode(a.store, a.category)]), ...artikel.filter(a => a[0] === 3 && a[13]).flatMap(a => Array(a[13] === 'sonst' ? 6 : 2).fill([a[1], a[13]]))]);
  for (const a of artikel) {
    if (typeof a[14] === 'string') { a[14] = P.PRODUKTE.findIndex(p => p.name === a[14]); continue; }
    if (!a[13]) {
      const trinkbar = /(bier|\bsekt)\b(?!.*(glas|gläser))/i.test(a[1]); a[13] = trinkbar ? 'alkohol' : rate(a[1]) || 'sonst';
      if (a[13] === 'tier' && !/katze|hund|tier|vogel|nager|whiskas|felix|pedigree|kratz/i.test(a[1])) a[13] = rate(a[1], 'tier');
      /* Lebensmittel haben bei Hofer und Lidl immer eine Menge, außer manches Gebäck. */
      if ((a[0] === 2 || a[0] === 3) && !a[5] && !trinkbar && !/^(brot|haushalt|tier)$/.test(a[13])) a[13] = 'sonst';
    }
    if (a[0] === 2 && a[11].includes('Onlineshop')) a[13] = 'sonst';
    a[14] = P.ordne(a[1], a[13]);
  }
  return { daten: { version: 2, produkte: P.PRODUKTE.map(p => p.name), stand: HEUTE, reihenfolge: REIHE, laeden, artikel }, fehler };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [ziel, vor] = process.argv.slice(2), alt = vor && fs.existsSync(vor) ? JSON.parse(fs.readFileSync(vor)) : null;
  const { daten, fehler } = await baue(alt);
  fehler.forEach(f => console.log(`::warning::${f}`));
  if (!daten.artikel.length) { console.error('Keine Quelle erreichbar, nichts geschrieben.'); process.exit(1); }
  fs.writeFileSync(ziel, JSON.stringify(daten));
  console.log(Object.entries(daten.laeden).map(([l, m]) => `${l}: ${m.artikel} (${m.stand})`).join('\n'));
}
