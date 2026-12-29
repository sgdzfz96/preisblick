/* Reine Such- und Vergleichslogik, ohne Oberfläche. Läuft im Browser und in Node (Tests). */
(function (root) {
  const norm = s => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const worte = s => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
  const stamm = w => w.length > 4 ? w.replace(/(en|er|e|n|s)$/, '') : w;

  /* Grundpreis: je kg, je l oder je Stück. */
  function grund(a) {
    if (!(a.menge > 0)) return null;
    if (a.einheit === 'g') return { wert: a.preis / a.menge * 1000, je: 'kg' };
    if (a.einheit === 'ml') return { wert: a.preis / a.menge * 1000, je: 'l' };
    if (a.einheit === 'stk') return { wert: a.preis / a.menge, je: 'Stück' };
    if (a.einheit === 'wg') return { wert: a.preis / a.menge, je: 'Waschgang' };
    return null;
  }

  const FAKTOR = { g: ['g', 1], dag: ['g', 10], kg: ['g', 1000], ml: ['ml', 1], cl: ['ml', 10], l: ['ml', 1000], liter: ['ml', 1000] };
  /* "teebutter 250 g -bio" -> Wörter, Ausschlüsse, Packungsgröße */
  function lies(q) {
    let groesse = null;
    q = norm(q).replace(/(\d+(?:[.,]\d+)?)\s*(dag|kg|g|ml|cl|liter|l)\b/, (_, z, e) => {
      groesse = { einheit: FAKTOR[e][0], menge: parseFloat(z.replace(',', '.')) * FAKTOR[e][1] }; return ' ';
    });
    const ohne = [], mit = [];
    for (const t of q.split(/\s+/)) (t.startsWith('-') ? ohne : mit).push(...worte(t));
    return { mit, ohne, groesse };
  }

  /* Steht so ein Wort im Namen, ohne gesucht zu sein, ist der Suchbegriff nur Sorte oder Zutat ("Joghurt Kaffee", "Nudeln in Sauce"). */
  const ANDERES = /joghurt|quetsch|pudding|dessert|creme$|likor|eis$|eiskaffee|riegel|futter|snack|schokolade|keks|waffel|kuchen|torte|strudel|bonbon|sauce|suppe|salat$|salami|aufstrich|pizza|lasagne|menu$|gericht|tee$|drink|shake|sirup|limonade|seife|shampoo|dusch|lotion|spray|reiniger|feucht|filtertute|maschine|kapselhalter|muhle|becher|tasse|kanne|geschirr|spielzeug|kerze|wurze|gewurz|aroma|pulver$|chips|cracker|porridge|musli|brei$|glaschen|fertig|ravioli|knodel|laibchen|nuggets|schnitzel$/;
  const STRENG = /^(eistee|fru|rind|katzen.*|hunde.*)$/;
  /* Was nach "mit", "in" oder dem Komma steht, beschreibt das Produkt nur. */
  const kern = n => { const k = n.split(/,\s|\s(?:mit|in|für|ohne)\s/i)[0]; return worte(k).length ? k : n; };

  /* Im Deutschen steht das Eigentliche hinten: "Vollmilch" ist Milch, "Milchreis" nicht.
     2 = das Produkt selbst, 1 = Begriff kommt nur irgendwo vor, 0 = kein Treffer. */
  function treffer(a, f) {
    const w = a.w || (a.w = worte(a.name)), k = a.k || (a.k = worte(kern(a.name)));
    if (f.groesse && !(a.einheit === f.groesse.einheit && Math.abs(a.menge - f.groesse.menge) < f.groesse.menge * .02)) return 0;
    if (f.ohne.some(t => w.some(x => x.includes(t)))) return 0;
    let r = 2;
    for (const t of f.mit) {
      const s = stamm(t);
      if (k.some(x => x === t || stamm(x) === s || (t.length > 2 && (x.endsWith(t) || stamm(x).endsWith(s))))) continue;
      if (t.length > 1 && w.some(x => x.includes(t.length > 4 ? s : t))) r = 1; else return 0;
    }
    if (r === 2 && k.some(x => (STRENG.test(x) && !f.mit.includes(x)) || ANDERES.test(x) && !f.mit.some(t => { const s = stamm(t); return x === t || x.endsWith(t) || stamm(x).endsWith(s); }))) r = 1;
    return r;
  }

  const gp = a => a.g === undefined ? (a.g = grund(a)) : a.g;
  const rabatt = a => a.vorher > a.preis ? 1 - a.preis / a.vorher : 0;

  /* Grundpreise sind nur innerhalb derselben Einheit vergleichbar: die häufigste kommt zuerst. */
  function haupteinheit(l) {
    const n = {}; for (const a of l) { const g = gp(a); if (g) n[g.je] = (n[g.je] || 0) + 1; }
    return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null;
  }
  function sortiere(l, art) {
    const je = haupteinheit(l), rang = a => { const g = gp(a); return !g ? 2 : g.je === je ? 0 : 1; };
    const f = {
      grund: (a, b) => rang(a) - rang(b) || (gp(a) && gp(b) ? gp(a).je.localeCompare(gp(b).je) || gp(a).wert - gp(b).wert : 0) || a.preis - b.preis,
      preis: (a, b) => a.preis - b.preis,
      rabatt: (a, b) => rabatt(b) - rabatt(a) || a.preis - b.preis,
    }[art];
    return l.slice().sort(f);
  }
  function suche(alle, q) {
    const f = lies(q), genau = [], weitere = [];
    if (!f.mit.length && !f.groesse) return { genau, weitere };
    for (const a of alle) { const t = treffer(a, f); if (t === 2) genau.push(a); else if (t) weitere.push(a); }
    return { genau, weitere };
  }
  /* Billigster Artikel je Geschäft, alle in derselben Einheit. */
  function jeLaden(l) {
    const je = haupteinheit(l), best = {};
    for (const a of l) { const g = gp(a); if (g && g.je === je && (!best[a.laden] || g.wert < gp(best[a.laden]).wert)) best[a.laden] = a; }
    return Object.values(best).sort((a, b) => gp(a).wert - gp(b).wert);
  }
  const api = { norm, lies, treffer, grund: gp, rabatt, sortiere, suche, jeLaden, haupteinheit };
  if (typeof module !== 'undefined') module.exports = api; else root.Suche = api;
})(this);
