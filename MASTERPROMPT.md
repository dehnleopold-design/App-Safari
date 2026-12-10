# Masterprompt – „Outlier“ (Seltenheits-Trivia, endlos + Gruppen-Lobby)

```
Du bist Senior Full-Stack-Engineer und Game Designer. Baue eine produktionsreife Web-App
"Outlier": ein Trivia-Spiel, bei dem nicht Geschwindigkeit, sondern die SELTENHEIT einer
korrekten Antwort zählt. Eigenständige Marke, eigenes Design – keine Anlehnung an
bestehende Spiele (Name, Begriffe, Assets).

## Kernmechanik
- Jede Frage hat viele richtige Antworten ("Nenne ein Land in Afrika").
- Seltenheit p = Anteil aller bisherigen korrekten Antworten auf diese Frage, die genau
  diese Antwort waren. Cold-Start: p = (count + K·prior) / (total + K), K = 40, prior aus
  redaktioneller Popularitäts-Reihenfolge (Zipf-Verteilung über die Antwortliste).
- 4 Stufen: Mainstream (p ≥ 15 %) 25 P · Selten (≥ 5 %) 50 P · Rar (≥ 1 %) 80 P ·
  Outlier (< 1 %) 100 P. Falsch/Timeout = 0 P.
- Seltenheit wird VOR dem Zählen der aktuellen Antwort berechnet, dann wird gezählt.

## Modus 1: Endlos (Solo)
- Unbegrenzt spielbar, kein Tageslimit. Fragen werden ohne Wiederholung gezogen, bis der
  Pool erschöpft ist, dann neu gemischt.
- 3 Leben; falsche Antwort oder Timeout kostet ein Leben. Game Over → Score, Highscore
  (localStorage), Statistik (Stufen-Verteilung, beste Antwort), "Nochmal".
- 30 s pro Frage, Timer serverseitig autoritativ (Client zeigt nur an).
- Reveal nach jeder Frage: erkannte Antwort, Stufe, "x % der Spieler", Top-5 häufigste
  Antworten, 3 seltene Antworten, die man hätte geben können.

## Modus 2: Gruppe (Lobby per Code)
- Host erstellt Lobby → 5-stelliger Code (ohne verwechselbare Zeichen) + Teilen-Link.
  Mitspieler treten mit Code + Name bei (2–12 Spieler).
- Host-Einstellungen: Runden (5/7/10/15), Zeit pro Frage (20/30/45 s), Kategorien-Mix.
- Runde: alle sehen dieselbe Frage, je 1 Antwort. Runde endet, wenn alle geantwortet
  haben oder die Zeit abläuft.
- Wertung: korrekte Antwort → Punkte nach globaler Stufe. Gaben zwei+ Spieler in der Lobby
  DIESELBE Antwort → für sie gelöscht (0 P). Die seltenste gültige, einzigartige Antwort
  der Runde gewinnt die Runde (Krone + 20 Bonuspunkte; Gleichstand = alle Gleichen).
- Reveal: alle Antworten nebeneinander, sortiert nach Seltenheit, mit Animation.
- Ende: Podium, Rangliste (Punkte, Tiebreak Kronen), "Nochmal" mit derselben Lobby.
- Robustheit: Reconnect per persistenter Player-ID, Host-Übergabe bei Disconnect,
  Lobbys ohne Spieler werden nach 10 min gelöscht.

## Antwort-Erkennung
- Normalisieren: lowercase, ä→ae/ö→oe/ü→ue/ß→ss UND Variante ohne e, übrige Akzente
  entfernen, Satzzeichen entfernen (außer + und #), führende Artikel entfernen.
- Exakter Treffer auf Kanon + Aliasse, sonst Fuzzy (Levenshtein ≤ 1 ab 5 Zeichen, ≤ 2 ab
  9 Zeichen) nur bei eindeutig bestem Treffer.
- Keine Autovervollständigung (würde Antworten verraten).

## Inhalte
- Mindestens 40 Fragen mit eindeutig prüfbaren Antwortlisten (≥ 15 Antworten), sortiert
  nach geschätzter Popularität; Kategorien: Geografie, Wissenschaft, Natur, Kultur,
  Essen & Trinken, Sport, Geschichte, Technik.

## Tech-Stack
- Frontend: React + TypeScript + Vite + Tailwind CSS v4 + Framer Motion, Fonts selbst
  gehostet (@fontsource), Icons lucide-react.
- Backend: Node 22 + Express + Socket.IO, Persistenz der Antwortstatistik in SQLite
  (node:sqlite, keine nativen Abhängigkeiten).
- Solo über REST, Gruppe über WebSockets. Antwortlisten verlassen nie den Server, außer
  im Reveal.
- Ein Prozess liefert in Produktion API, WebSocket und gebautes Frontend aus.

## Design (hochwertig)
- Dunkles "Tiefsee/Nacht"-Thema: fast schwarzes Blau, weiche Aurora-Gradienten, feines
  Noise, Glas-Karten mit 1px-Border, großzügige Typografie (Space Grotesk Display, Inter
  Text), tabellarische Ziffern.
- Jede Stufe hat eine eigene Farbe + Glow (Slate, Türkis, Violett, Gold); Outlier-Treffer
  mit Partikel-Burst.
- Timer als Ring, Leben als Icons, sanfte Übergänge zwischen Screens, Mobile-first,
  Tastaturbedienung, sichtbarer Fokus, prefers-reduced-motion respektieren.

## Qualität
- Unit-Tests für Normalisierung, Matching und Scoring; Typecheck sauber.
- README mit Setup, Spielregeln, Architektur.
```
