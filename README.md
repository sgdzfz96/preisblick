# Preisblick

Angebote und Preise von Billa, Spar, Hofer und Lidl in Österreich, mit Suche nach dem günstigsten Grundpreis. Statische Webseite für GitHub Pages.

`.github/workflows/preise.yml` holt die Preise täglich und legt sie in den Zweig `preise`. `daten.json` ist der mitgelieferte Stand für den Fall, dass dieser Zweig fehlt.

Quellen: [heisse-preise.io](https://heisse-preise.io) (Billa, Spar), hofer.at und lidl.at. Spar liefert seit September 2026 keine neuen Preise.

Tests: `node --test tools/*.test.*`
