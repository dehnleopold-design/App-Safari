# Outlier

Trivia-Spiel, bei dem die **seltenste richtige Antwort** gewinnt. Endlos solo spielbar oder in einer Gruppen-Lobby per Code.

![Startseite](docs/screenshots/1-home.png)

## Starten

```bash
npm install
npm run dev        # Server :3001 + Vite :5173 → http://localhost:5173
```

Produktion (ein Prozess liefert API, WebSocket und Frontend aus):

```bash
npm run build
npm start          # http://localhost:3001  (PORT, DB_FILE per Env änderbar)
```

Voraussetzung: Node ≥ 22.5 (nutzt das eingebaute `node:sqlite`).

```bash
npm test           # Matching, Pool-Integrität, Seltenheit, Lobby-Wertung
npm run typecheck
```

## Spielregeln

**Seltenheit** = Anteil aller bisherigen korrekten Antworten auf die Frage, die genau diese Antwort waren.
Am Anfang wird sie aus einer redaktionellen Popularitäts-Reihenfolge geschätzt (Zipf-Prior mit 40 Pseudo-Beobachtungen),
mit jeder echten Antwort lernt das Spiel dazu.

| Stufe      | Anteil   | Punkte |
|------------|----------|--------|
| Mainstream | ≥ 15 %   | 25     |
| Selten     | ≥ 5 %    | 50     |
| Rar        | ≥ 1 %    | 80     |
| Outlier    | < 1 %    | 100    |

- **Endlos:** unbegrenzt Fragen, 30 s pro Frage, 3 Leben. Falsch oder Timeout kostet ein Leben.
- **Gruppe:** Host erstellt Lobby → 5-stelliger Code / Einladungslink, bis zu 12 Spieler.
  Gleiche Antworten innerhalb der Lobby löschen sich aus (0 P). Die seltenste einzigartige Antwort gewinnt die Runde
  (Krone + 20 Bonus). Host wählt Runden (5–15), Zeit (20–45 s) und Kategorien.

## Architektur

| Pfad | Inhalt |
|------|--------|
| `server/questions.ts` | Fragenpool (37 Fragen, ~1.900 Antworten mit Aliassen) |
| `server/match.ts` | Normalisierung (Umlaute, Akzente, Artikel) + Fuzzy-Matching |
| `server/rarity.ts` | Seltenheitsberechnung, SQLite-Persistenz |
| `server/solo.ts` | Endlos-Modus (REST, serverseitiger Timer) |
| `server/lobby.ts` | Lobbys über Socket.IO, Reconnect, Host-Übergabe, Wertung |
| `src/` | React + Tailwind v4 + Framer Motion |
| `MASTERPROMPT.md` | Der Prompt, nach dem das Projekt gebaut wurde |

Neue Fragen: Eintrag in `server/questions.ts` ergänzen (Antworten nach geschätzter Häufigkeit sortiert, Aliasse mit `|`),
dann `npm test` – der Test findet Alias-Kollisionen und Duplikate.
