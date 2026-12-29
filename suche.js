/* Such- und Vergleichslogik ohne Oberfläche. Läuft im Browser und in Node (Tests).
   Die Suche versteht Alltagsprodukte ("Klopapier", "Paradeiser", "Hackfleisch"), Tippfehler, Mengen, Geschäfte und Wörter wie "Angebot" oder "bio". */
(function (root) {
  const P = typeof module !== 'undefined' ? require('./produkte.js') : root.Produkte, norm = P.norm;
  const worte = s => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
  const stamm = w => w.length > 4 ? w.replace(/(ern|en|er|es|em|e|n|s)$/, '') : w;
  const falte = s => s.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u').replace(/ph/g, 'f').replace(/(.)\1+/g, '$1');

  function grund(a) {
    if (!(a.menge > 0)) return null;
    if (a.einheit === 'g') return { wert: a.preis / a.menge * 1000, je: 'kg' };
    if (a.einheit === 'ml') return { wert: a.preis / a.menge * 1000, je: 'l' };
    if (a.einheit === 'stk') return { wert: a.preis / a.menge, je: 'Stück' };
    if (a.einheit === 'wg') return { wert: a.preis / a.menge, je: 'Waschgang' };
    return null;
  }
  const gp = a => a.g === undefined ? (a.g = grund(a)) : a.g;
  const rabatt = a => a.vorher > a.preis ? 1 - a.preis / a.vorher : 0;
  function haupteinheit(l) {
    const n = {}; for (const a of l) { const g = gp(a); if (g) n[g.je] = (n[g.je] || 0) + 1; }
    return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null;
  }
  /* Grundpreise sind nur in derselben Einheit vergleichbar: die häufigste kommt zuerst. */
  function sortiere(l, art) {
    const je = haupteinheit(l), rang = a => { const g = gp(a); return !g ? 2 : g.je === je ? 0 : 1; };
    return l.slice().sort({
      grund: (a, b) => rang(a) - rang(b) || (gp(a) && gp(b) ? gp(a).je.localeCompare(gp(b).je) || gp(a).wert - gp(b).wert : 0) || a.preis - b.preis,
      preis: (a, b) => a.preis - b.preis,
      rabatt: (a, b) => rabatt(b) - rabatt(a) || a.preis - b.preis,
    }[art]);
  }
  /* Billigster Artikel je Geschäft, alle in derselben Einheit. */
  function jeLaden(l, einheit) {
    const je = einheit || haupteinheit(l), best = {};
    for (const a of l) { const g = gp(a); if (g && g.je === je && (!best[a.laden] || g.wert < gp(best[a.laden]).wert)) best[a.laden] = a; }
    return Object.values(best).sort((a, b) => gp(a).wert - gp(b).wert);
  }

  /* Was n Stück wirklich kosten: Gratisstücke gibt es erst ab der vollen Menge. */
  function kosten(a, n) {
    const m = /^([12])\+1 gratis/.exec(a.hinweis || ''); return m && a.vorher ? a.vorher * (n - Math.floor(n / (+m[1] + 1))) : a.preis * n;
  }
  /* Für die Einkaufsliste: ohne Großpackungen, die viel größer sind als üblich (2,5 kg Butter). */
  function haushalt(l) {
    const je = haupteinheit(l), m = l.filter(a => gp(a) && gp(a).je === je).map(a => a.menge).sort((a, b) => a - b), mitte = m[m.length >> 1];
    return mitte ? l.filter(a => !gp(a) || gp(a).je !== je || a.menge <= mitte * 2.5) : l;
  }

  /* Tippfehler-Abstand (Buchstabendreher zählen einfach), bricht über max ab. */
  function abstand(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return 99;
    let v2 = [], v1 = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const v = [i]; let min = i;
      for (let j = 1; j <= b.length; j++) {
        v[j] = Math.min(v1[j] + 1, v[j - 1] + 1, v1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v[j] = Math.min(v[j], v2[j - 2] + 1);
        if (v[j] < min) min = v[j];
      }
      if (min > max) return 99; v2 = v1; v1 = v;
    }
    return v1[b.length];
  }
  const erlaubt = w => w.length < 4 ? 0 : w.length < 8 ? 1 : 2;

  const ALIAS = new Map(), GEFALTET = new Map(), STAEMME = new Map(), WORTLAUT = new Map();
  P.PRODUKTE.forEach((p, i) => p.synonyme.forEach(s => {
    const k = worte(s).join(' ');
    if (!WORTLAUT.has(falte(k))) WORTLAUT.set(falte(k), k);
    for (const [m, x] of [[ALIAS, k], [GEFALTET, falte(k)], [STAEMME, k.split(' ').map(stamm).join(' ')]]) if (x && !m.has(x)) m.set(x, i);
  }));

  /* Diese Synonyme sind Marken oder Sorten und grenzen ein ("Milka"), alle anderen bedeuten dasselbe ("Klopapier"). */
  const ENGER = new Set('milka,ritter sport,persil,ariel,lenor,red bull,monster,spaghetti,penne,fusilli,makkaroni,bandnudeln,prosecco,champagner,frizzante,philadelphia,cottage cheese,huttenkase,nesquik,pampers,tempo,zewa,haribo,manner,mannerschnitten,waffeln,butterkekse,nespresso,dolce gusto,tassimo,almdudler,fanta,sprite,coca cola,pepsi,whiskas,felix,pedigree,camembert,tilsiter,bergkase,edamer,erdbeeren,himbeeren,heidelbeeren,brombeeren,limetten,mandarinen,clementinen,rucola,eisbergsalat,vogerlsalat,vodka,wodka,gin,rum,whisky,whiskey,likor,zweigelt,blaufrankisch,merlot,cabernet,primitivo,gruner veltliner,veltliner,riesling,chardonnay,weizenbier,marzen,zwickl,linsen,bohnen,kichererbsen,kidneybohnen,mandeln,walnusse,cashew,erdnusse,haselnusse,apfelsaft,multivitaminsaft,dinkelmehl,roggenmehl,basmati,basmatireis,risottoreis,corny,proteinriegel,colgate,tampons,binden,slipeinlagen,forelle,zander,kabeljau,hering,steak,rumpsteak,rostbraten,tafelspitz,frankfurter,bratwurst,kasekrainer,debreziner,prosciutto,rohschinken,toastschinken,extrawurst,krakauer,weckerl,kaisersemmel,ciabatta,kipferl,zwieback,strudel,torte,guglhupf,magnum,cornetto,vanilleeis,pesto,bolognese,balsamico,apfelessig,staubzucker,puderzucker,rohrzucker,rapsol,polenta,cornflakes,granola,porridge,pringles,soletti,salzstangen,somat,finish,fairy,pril,rama,nescafe,schwarztee,grüntee,fruchtetee,krautertee,karfiol,blumenkohl,sauerkraut,kohlrabi,rotkraut,wedges,mozzarella gerieben,germ,hefe,vanillezucker,schopf,kotelett,seelachs,tempeh,seitan,romerquelle,sodawasser,creme fraiche,krauterbutter,vollmilch,haltbarmilch,heumilch,teebutter,naturjoghurt,fruchtjoghurt,cherrytomaten,rispentomaten,spitzpaprika,vollkornbrot,roggenbrot,raucherlachs,wildlachs,putenschnitzel,badreiniger,glasreiniger,wc reiniger'.split(','));

  const FAKTOR = { g: ['g', 1], dag: ['g', 10], deka: ['g', 10], kg: ['g', 1000], kilo: ['g', 1000], ml: ['ml', 1], cl: ['ml', 10], l: ['ml', 1000], liter: ['ml', 1000] };
  const FUELL = new Set('ich suche suchen brauche will mochte hatte gerne wo gibt gibts es das der die den dem ein eine einen einer etwas bitte ist am im in bei von vom zum zur fur mit und oder wie was viel kostet kosten preis preise billig billige billiger billigste billigster billigsten billigstes gunstig gunstige gunstiger gunstigste gunstigster gunstigsten gunstigstes heute aktuell aktuelle zeig zeige mir alle finde kaufen'.split(' '));
  const LADENWORT = { billa: 'billa', spar: 'spar', eurospar: 'spar', interspar: 'spar', hofer: 'hofer', aldi: 'hofer', lidl: 'lidl', bipa: 'bipa', dm: 'dm' };
  /* Zerlegt die Eingabe in Wörter und Wünsche. */
  function lies(q) {
    const f = { mit: [], ohne: [], groesse: null, laden: null, bio: false, angebot: false };
    q = norm(q).replace(/(\d+(?:[.,]\d+)?)\s*(dag|deka|kg|kilo|g|ml|cl|liter|l)\b/, (_, z, e) => { f.groesse = { einheit: FAKTOR[e][0], menge: parseFloat(z.replace(',', '.')) * FAKTOR[e][1] }; return ' '; });
    const alle = [];
    for (const t of q.split(/\s+/)) {
      if (/^-./.test(t)) { f.ohne.push(...worte(t)); continue; }
      for (const w of worte(t)) alle.push(w);
    }
    for (const w of alle) {
      if (LADENWORT[w] && alle.length > 1) f.laden = LADENWORT[w];
      else if (/^(bio|biologisch\w*)$/.test(w) && alle.length > 1) f.bio = true;
      else if (/^(angebot|angebote|aktion|aktionen|rabatt|reduziert)$/.test(w)) f.angebot = true;
      else if (!FUELL.has(w)) f.mit.push(w);
    }
    return f;
  }
  const aliasGenau = s => ALIAS.get(s) ?? STAEMME.get(s.split(' ').map(stamm).join(' ')) ?? GEFALTET.get(falte(s));
  /* Längste Wortgruppe, die ein Alltagsprodukt nennt; der Rest verfeinert. */
  function findeProdukt(mit) {
    for (let n = mit.length; n; n--) for (let i = 0; i + n <= mit.length; i++) {
      const g = mit.slice(i, i + n), p = aliasGenau(g.join(' ')) ?? (n > 1 ? aliasGenau(g.join('')) : undefined);
      if (p !== undefined) return { p, enger: [g.join(' '), falte(g.join(' '))].find(x => ENGER.has(x)) || '', rest: [...mit.slice(0, i), ...mit.slice(i + n)] };
    }
    return null;
  }
  function aliasUngefaehr(w) {
    let best = null, d0 = erlaubt(w) + 1; const f = falte(w);
    for (const [k, p] of GEFALTET) { if (k[0] !== f[0] && w.length < 6) continue; const d = abstand(f, k, d0 - 1); if (d < d0) { d0 = d; best = { p, d, wort: WORTLAUT.get(k) }; } }
    return best;
  }

  /* Im Deutschen steht das Eigentliche hinten: "Vollmilch" ist Milch, "Milchreis" nicht. 2 = Produkt selbst, 1 = kommt vor, 0 = nein. */
  function trifft(a, t) {
    const w = a.w || (a.w = worte(a.name)), k = a.k || (a.k = worte(P.kern(a.name))), s = stamm(t);
    if (k.some(x => x === t || stamm(x) === s || (t.length > 2 && (x.endsWith(t) || stamm(x).endsWith(s))))) return 2;
    return t.length > 1 && w.some(x => x.startsWith(t) || (t.length > 2 && x.includes(t.length > 4 ? s : t))) ? 1 : 0;
  }
  const passtGroesse = (a, g) => a.einheit === g.einheit && Math.abs(a.menge - g.menge) < g.menge * .02;

  let vokabel = null, vokabelVon = null;
  function wortschatz(alle) {
    if (vokabelVon !== alle) { vokabel = new Map(); vokabelVon = alle; for (const a of alle) for (const w of a.w || (a.w = worte(a.name))) if (w.length > 2 && !/\d/.test(w)) vokabel.set(w, (vokabel.get(w) || 0) + 1); }
    return vokabel;
  }
  function wortUngefaehr(alle, w) {
    let best = null, d0 = erlaubt(w) + 1, n0 = 0;
    for (const [k, n] of wortschatz(alle)) { if (k[0] !== w[0] && w.length < 6) continue; const d = abstand(w, k, Math.min(d0, erlaubt(w))); if (d < d0 || (d === d0 && n > n0)) { d0 = d; n0 = n; best = { wort: k, d }; } }
    return best;
  }

  /* Ergebnis: { produkt|null, genau, weitere, hinweise, filter }. "alle" sind immer sämtliche Artikel, gefiltert wird erst danach. */
  function suche(alle, q) {
    const f = lies(q), hinweise = [], leer = { produkt: null, genau: [], weitere: [], hinweise, filter: f };
    let kand = alle; if (f.ohne.length) kand = kand.filter(a => !f.ohne.some(t => trifft(a, t)));
    let mit = f.mit, genau, weitere = [], produkt = null, enger = '';
    if (!mit.length) { if (!(f.angebot || f.bio || f.laden || f.groesse)) return leer; genau = f.angebot ? kand.filter(a => a.angebot) : kand; }
    else {
      let t = findeProdukt(mit);
      if (!t) {
        /* Wörter ohne Treffer: erst Wortanfang eines Produkts ("butt"), dann Tippfehler. */
        const neu = mit.map(w => {
          const nah = w.length > 4 && aliasUngefaehr(w), nimm = u => { const e = ENGER.has(u.wort); hinweise.push(`Zeige Ergebnisse für „${e ? u.wort.charAt(0).toUpperCase() + u.wort.slice(1) : P.PRODUKTE[u.p].name}“`); return u.wort; };
          let n = 0, genauso = 0;
          for (const a of alle) if (trifft(a, w) === 2) { if (a.k.includes(w)) genauso++; n++; }
          if (nah && nah.d < 2 && genauso < 3) return nimm(nah);
          if (n > 2 || genauso) return w;
          if (w.length > 2) { for (const k of ALIAS.keys()) if (k.startsWith(w)) return k; }
          n = 0; for (const a of alle) if (trifft(a, w) && ++n > 2) return w;
          const g = falte(w); if (g !== w && alle.some(a => trifft(a, g))) return g;
          const a = aliasUngefaehr(w), b = wortUngefaehr(alle, w);
          if (a && (!b || a.d <= b.d)) return nimm(a);
          if (b) { hinweise.push(`Zeige Ergebnisse für „${b.wort}“`); return b.wort; }
          return w;
        });
        mit = neu.flatMap(worte); t = findeProdukt(mit);
      }
      if (t) {
        produkt = P.PRODUKTE[t.p]; genau = kand.filter(a => a.produkt === t.p);
        if (t.enger) {
          const l = genau.filter(a => t.enger.split(' ').every(w => trifft(a, w)));
          if (l.length) { genau = l; enger = t.enger; } else hinweise.push(`„${t.enger}“ gibt es gerade nicht, hier alles zu ${produkt.name}.`);
        }
        for (let w of t.rest) {
          let l = genau.filter(a => trifft(a, w));
          if (!l.length) { const u = wortUngefaehr(genau.length ? genau : alle, w); if (u) l = genau.filter(a => trifft(a, u.wort)); }
          if (!l.length) {
            const frei = kand.filter(a => mit.every(x => trifft(a, x)));
            if (frei.length) return { produkt: null, genau: frei, weitere: [], hinweise, filter: f };
          }
          if (l.length) genau = l; else hinweise.push(`Nichts mit „${w}“ gefunden, hier alles zu ${produkt.name}.`);
        }
        if (!t.rest.length && !genau.length) { const s = produkt.synonyme[0]; genau = kand.filter(a => trifft(a, s) === 2); weitere = kand.filter(a => trifft(a, s) === 1); }
      } else {
        const s = kand.map(a => { let r = 2, n = 0; for (const w of mit) { const x = trifft(a, w); if (x) n++; r = Math.min(r, x); } return [a, r, n]; });
        genau = s.filter(x => x[1] === 2).map(x => x[0]); weitere = s.filter(x => x[1] === 1).map(x => x[0]);
        if (!genau.length && !weitere.length && mit.length > 1) {
          const m = s.reduce((m, x) => Math.max(m, x[2]), 0);
          if (m) { weitere = s.filter(x => x[2] === m).map(x => x[0]); hinweise.push('Kein Artikel enthält alle Wörter, hier die besten Treffer.'); }
        }
        if (!genau.length) { genau = weitere; weitere = []; }
      }
    }
    const engt = (g, text) => { const l = genau.filter(g), w = weitere.filter(g); if (l.length || w.length) { genau = l; weitere = w; } else if (genau.length || weitere.length) hinweise.push(text); };
    if (f.groesse) engt(a => passtGroesse(a, f.groesse), 'Diese Packungsgröße gibt es nicht, hier alle Größen.');
    return { produkt, enger, genau, weitere, hinweise, filter: f };
  }

  /* Vorschläge beim Tippen: Produkte nach Wortanfang, Wortteil, Tippfehler; dazu passende Marken aus den Artikelnamen. */
  function vorschlaege(alle, q, max = 6) {
    const w = lies(q).mit.join(' ') || worte(q).join(' '); if (w.length < 2) return [];
    const punkte = new Map(), merke = (p, n) => { if (!(punkte.get(p) <= n)) punkte.set(p, n); }, f = falte(w);
    P.PRODUKTE.forEach((p, i) => p.synonyme.forEach((s, j) => {
      const g = falte(s);
      if (s === w || g === f) merke(i, 0); else if (g.startsWith(f)) merke(i, (j ? 2 : 1) + (g.length - f.length) / 100); else if (g.split(' ').some(x => x.startsWith(f))) merke(i, 3); else if (g.length > f.length && g.endsWith(f) && f.length > 3) merke(i, j ? 2 : 1); else if (w.length > 2 && g.includes(f)) merke(i, 4);
    }));
    if (!punkte.size && w.length > 3) { for (const t of w.split(' ')) { const u = aliasUngefaehr(t); if (u) merke(u.p, 5); } }
    const t = findeProdukt(w.split(' ')); if (t) merke(t.p, 0);
    const o = [...punkte].sort((a, b) => a[1] - b[1] || P.PRODUKTE[a[0]].name.length - P.PRODUKTE[b[0]].name.length).map(([i]) => ({ produkt: i, name: P.PRODUKTE[i].name }));
    const letzte = w.split(' ').pop(), marken = letzte.length < 3 || w.includes(' ') ? [] : [...wortschatz(alle)].filter(([k, n]) => n > 3 && k.startsWith(letzte) && aliasGenau(k) === undefined).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => ({ wort: k, anzahl: n }));
    return [...o.slice(0, max - marken.length), ...marken];
  }

  const api = { norm, lies, abstand, grund: gp, rabatt, sortiere, suche, vorschlaege, jeLaden, haushalt, kosten, haupteinheit };
  if (typeof module !== 'undefined') module.exports = api; else root.Suche = api;
})(this);
