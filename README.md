# Verde Vintage

**Kauf nur, was zu dir passt.** Fotografiere ein Kleidungsstück im Laden – die App bewertet,
wie gut es zu deinem Stil und zu deinem Kleiderschrank passt.

Spezifikation: [`docs/MASTERPROMPT.md`](docs/MASTERPROMPT.md)

## Funktionen
- **Stil-Quiz**: 10 Runden à 4 Outfits (Multiple Choice) → Stilprofil aus 8 Archetypen + Lieblings-Farbpalette.
- **Kleiderschrank**: Teile fotografieren, Hauptfarben werden automatisch erkannt; Kategorie, Muster, Stil bestätigen.
- **Scannen im Laden**: Score 0–100 aus Farbharmonie, Kombinierbarkeit, Stil-Fit und Paletten-Fit,
  Dubletten-Warnung, Begründungen und bis zu 3 Outfit-Vorschläge aus dem eigenen Schrank.
- **KI mit Claude (Sonnet 5.5)**: erkennt auf dem Foto Kategorie, Name, Material, Schnitt, Muster, Stil,
  Saison und Zustand und füllt alles vor. Nach der Bewertung gibt es eine Stilberatung mit Pro/Contra,
  Outfit-Ideen aus dem eigenen Schrank, Lücken im Schrank und einem Tipp.
- Beispiel-Schrank zum Ausprobieren, PWA (installierbar), Kleiderschrank liegt lokal im Gerät (IndexedDB).
- Ohne API-Schlüssel läuft alles im manuellen Modus weiter.

## Als Claude-Artefakt (empfohlen, ohne API-Schlüssel)
Die App läuft als Artefakt direkt in claude.ai: https://claude.ai/artifact/WTwSj2FY3ioiffWAVMSoeV
- Claude wird über das Konto der Person genutzt, die die Seite öffnet (zählt zu deren Claude-Nutzung).
  Beim ersten KI-Aufruf fragt claude.ai einmal um Erlaubnis.
- Der Kleiderschrank liegt privat im Claude-Konto (`data/users/<id>`), auf allen Geräten verfügbar.
- Derselbe Code erkennt automatisch, ob er in claude.ai läuft (`js/ai.js`, `js/store.js`).
- Grenzen im Artefakt: kein Offline-Modus, keine Installation als App, Kamera über die Dateiauswahl
  (am Handy bietet sie „Foto aufnehmen“ an).

## Eigenständig mit eigenem Server
```bash
cd server && npm install
ANTHROPIC_API_KEY=sk-ant-... npm start   # http://localhost:8080
npm test                                  # im Hauptordner: Logik- und Server-Tests (Node ≥ 20)
```
Den API-Schlüssel gibt es in der Claude Console (platform.claude.com) – das ist ein eigenes Konto mit
Abrechnung pro Nutzung, getrennt von einem claude.ai-Abo. Der Schlüssel bleibt auf dem Server und landet
nie im Browser.

## Online stellen
Jeder Hoster, der Node oder Docker ausführt (z. B. Render, Railway, Fly.io), funktioniert:
- Docker: `docker build -t verde-vintage . && docker run -p 8080:8080 -e ANTHROPIC_API_KEY=... verde-vintage`
- Ohne Docker: Startbefehl `cd server && npm ci && npm start`
- Umgebungsvariablen siehe `.env.example` (bei Hostern hinter Proxy `TRUST_PROXY=1` setzen).
- Kamera am Handy funktioniert nur über **HTTPS** – das liefern die genannten Hoster automatisch.

## Wie die KI eingebunden ist
| Endpunkt | Was geht an Claude | Einstellung |
|---|---|---|
| `POST /api/analyze` | das komprimierte Foto (max. 640 px) | `effort: low`, strukturierte JSON-Ausgabe |
| `POST /api/evaluate` | Textliste des Schranks (keine Fotos), Stilprofil, rechnerischer Score | `effort: medium`, strukturierte JSON-Ausgabe |

- Modell `claude-sonnet-5-5`; bei einer Ablehnung durch Sicherheitsfilter versucht die API serverseitig
  automatisch ein Ersatzmodell (`fallbacks: "default"`).
- Alle Antworten werden serverseitig geprüft (erlaubte Werte, Farbformat, nur existierende Schrank-IDs).
- Schutz vor Kosten-Missbrauch: Rate-Limit pro IP (Standard 40 Anfragen / 10 Min), max. 4 MB pro Anfrage.
- Der **Score bleibt rechnerisch** (reproduzierbar); Claude liefert Erkennung und Begründung dazu.
- In der App unter „Stil“ lässt sich die KI abschalten; dort steht auch, welche Daten übertragen werden.

## Ehrliche Grenzen
- Ohne KI erkennt die App nur **Farben**; mit KI schätzt Claude Material und Schnitt aus dem Foto –
  das kann danebenliegen (Material ist auf Fotos oft nicht sicher erkennbar). Deshalb bleibt alles editierbar.
- Kosten pro Scan (Foto-Erkennung + Stilberatung) sind eine **Schätzung**: grob 1–2 Cent mit Sonnet 5.5,
  abhängig von Schrankgröße und Antwortlänge. Nicht gemessen.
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
| `js/ai.js` | Aufrufe an den eigenen Server, Farbabgleich KI ↔ Foto |
| `server/server.js` | Auslieferung der App, `/api/*`, Rate-Limit |
| `server/claude.js` | Prompts, JSON-Schemas, Claude-Aufrufe, Prüfung der Antworten |
