# Preisblick

Preise und Aktionen von Billa, Hofer, Lidl, Bipa und Spar in Österreich vergleichen, mit Einkaufsliste. Statische Webseite für GitHub Pages: https://sgdzfz96.github.io/preisblick/

- `produkte.js`: Alltagsprodukte mit Synonymen, Mustern und Varianten. Hier ergänzen, wenn ein Produkt fehlt oder falsch zugeordnet ist.
- `suche.js`: Suche mit Synonymen, Tippfehlern und Vorschlägen.
- `app.js`: Oberfläche. Die Einkaufsliste liegt nur im Browser (`pb-liste`).
- `tools/aktualisieren.mjs`: holt die Preise und ordnet Abteilung und Produkt zu.
- `.github/workflows/preise.yml`: startet den Abruf täglich und legt das Ergebnis in den Zweig `preise`. `daten.json` ist die Reserve.

Quellen: [heisse-preise.io](https://heisse-preise.io) (Billa, Spar), hofer.at, lidl.at und bipa.at. dm und Spar sperren automatische Abrufe, dorthin führt nur ein Link. Spar liefert seit September 2026 keine neuen Preise.

Tests: `node --test tools/*.test.*`
