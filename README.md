# Verde Vintage

**Kauf nur, was zu dir passt.** Fotografiere ein Kleidungsstück im Laden – die App bewertet,
wie gut es zu deinem Stil und zu deinem Kleiderschrank passt.

Spezifikation: [`docs/MASTERPROMPT.md`](docs/MASTERPROMPT.md)

## Funktionen
- **Stil-Quiz**: 10 Runden à 4 Outfits (Multiple Choice) → Stilprofil aus 8 Archetypen + Lieblings-Farbpalette.
- **Kleiderschrank**: Teile fotografieren, Hauptfarben werden automatisch erkannt; Kategorie, Muster, Stil bestätigen.
- **Scannen im Laden**: Score 0–100 aus Farbharmonie, Kombinierbarkeit, Stil-Fit und Paletten-Fit,
  Dubletten-Warnung, Begründungen und bis zu 3 Outfit-Vorschläge aus dem eigenen Schrank.
- Beispiel-Schrank zum Ausprobieren, PWA (installierbar, offline), alle Daten nur lokal (IndexedDB).

## Starten
```bash
npm start          # http://localhost:8080  (oder jeder andere statische Webserver)
npm test           # Logik-Tests (Node ≥ 20)
```
Kamera am Handy funktioniert nur über **HTTPS** (oder localhost), z. B. via GitHub Pages.

## Ehrliche Grenzen
- Erkannt werden **Farben** (K-Means im Lab-Farbraum, Bildmitte stärker gewichtet).
  Kategorie, Muster und Stil bestätigt der Nutzer – automatische Kleidungserkennung bräuchte ein
  Vision-Modell mit Backend.
- Unruhiger Hintergrund kann die Farberkennung verfälschen; deshalb lässt sich die Hauptfarbe antippen
  oder manuell wählen.
- Die Harmonieregeln sind Farbenlehre-Heuristiken, kein objektives Urteil über Geschmack.

## Struktur
| Datei | Inhalt |
|---|---|
| `js/color.js` | Farbumrechnung, Farbnamen, Familien, Harmonie, Palettenextraktion |
| `js/quiz.js` | Archetypen, Quiz-Runden, Profilberechnung |
| `js/scoring.js` | Bewertung, Outfit-Generator |
| `js/garments.js` | SVG-Flat-Lay-Illustrationen |
| `js/app.js` | UI, Router, Aktionen |
| `js/db.js`, `js/image.js`, `js/demo.js` | Speicher, Fotoverarbeitung, Beispiel-Schrank |
