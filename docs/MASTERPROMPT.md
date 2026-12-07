# Masterprompt – „Verde Vintage“

> Baue eine mobile-first Web-App (installierbare PWA) namens **Verde Vintage** mit dem Claim
> **„Kauf nur, was zu dir passt.“** Die App hilft beim Kleidungskauf im Laden: Man fotografiert
> ein Kleidungsstück, und die App bewertet, wie gut es zum eigenen Stil und zu den Teilen passt,
> die man bereits besitzt.

## 1. Plattform & Technik
- Reine Web-App ohne Build-Schritt: HTML, CSS, Vanilla-JavaScript (ES-Module).
- Läuft im Handy-Browser, installierbar als PWA (Manifest + Service Worker, offline nutzbar).
- Kamera über `<input type="file" accept="image/*" capture="environment">` (öffnet am Handy
  direkt die Rückkamera, am Desktop den Dateidialog).
- Alle Daten lokal im Gerät (IndexedDB): Kleiderschrank, Stilprofil. Kein Server, kein Login.
- Bildanalyse lokal im Browser (Canvas): Fotos werden verkleinert und komprimiert gespeichert.
- Reine Logik (Farbe, Scoring, Quiz-Auswertung) in DOM-freien Modulen, mit Node-Tests abgedeckt.

## 2. Design
- Farbwelt **Grün/Weiß**: Dunkelgrün `#16372A`, Waldgrün `#245C43`, Salbei `#A9C5B1`,
  Mint-Hauch `#EEF5F0`, Weiß `#FFFFFF`.
- Vintage-Anmutung: Serifen-Überschriften (Georgia-Stack), feine Doppellinien, Ornament „✦“,
  abgerundete Karten, ruhige Typografie. Keine externen Fonts (offline-fähig).
- Mobile-first, max. 520 px Inhaltsbreite, feste Tab-Leiste unten: **Scannen · Schrank · Stil**.
- Outfits im Quiz und Demo-Teile werden als Flat-Lay-Illustrationen (SVG) gezeichnet –
  keine fremden Fotos oder Marken.

## 3. Onboarding – Stil-Quiz (Multiple Choice)
- 10 Runden mit Alltagssituationen („Samstag in der Stadt“, „Erster Arbeitstag“, „Festival“ …).
- Pro Runde 4 Outfit-Karten (2×2), eine wird angetippt → automatisch nächste Runde.
  Fortschrittsbalken, „Zurück“ und „Keins davon“ (Überspringen).
- Jedes Outfit trägt Gewichte für 8 Stil-Archetypen: Klassisch, Minimalistisch, Streetwear,
  Boho, Retro/Vintage, Sportlich, Romantisch, Edgy.
- Aus den Farben der gewählten Outfits wird zusätzlich die Lieblings-Farbpalette abgeleitet
  (Neutral, Erdig, Pastell, Kräftig, Dunkel).
- Ergebnis-Seite: Hauptstil mit Beschreibung und Schlüsselteilen, Balken für alle Stile,
  Palette. Quiz jederzeit wiederholbar.

## 4. Kleiderschrank
- Teil hinzufügen: Foto → App extrahiert Hauptfarben (K-Means in Lab-Farbraum, Bildmitte
  stärker gewichtet, damit Hintergrund weniger zählt).
- Nutzer bestätigt/korrigiert: Hauptfarbe (Swatch antippen oder Farbwähler), Kategorie
  (Oberteil, Hose/Rock, Kleid, Jacke/Mantel, Schuhe, Accessoire), gemustert ja/nein,
  Stil-Tags, optional Name.
- Raster-Ansicht mit Kategorie-Filtern, Detailansicht mit „passt zu“-Liste, Löschen.
- „Beispiel-Schrank laden“, damit man die App ohne eigene Fotos ausprobieren kann.

## 5. Im Laden scannen & bewerten
- Foto → gleicher Bestätigungsschritt (Farbe, Kategorie, Muster, Stil) → „Bewerten“.
- Score 0–100 aus:
  - **Farbharmonie** (30 %): Ton-in-Ton, analog, komplementär, Neutral-Basis, „beißt sich“;
    Durchschnitt der 3 besten Kombinationen mit kompatiblen Kategorien.
  - **Kombinierbarkeit** (30 %): Anzahl gut passender Teile + ob ein komplettes Outfit entsteht.
  - **Stil-Fit** (25 %): Stil-Tags des Teils vs. Stilprofil.
  - **Paletten-Fit** (15 %): Farbfamilie des Teils vs. Lieblingspalette.
  - **Abzug** für Dubletten (gleiche Kategorie, sehr ähnliche Farbe, gleiches Muster).
  - Zwei gemusterte Teile zusammen werden abgewertet.
- Urteil: ≥ 75 „Kaufen“, 55–74 „Überleg’s dir“, < 55 „Lieber hängen lassen“.
- Ergebnis zeigt Begründungen in Klartext, bis zu 3 Outfit-Vorschläge aus dem eigenen Schrank
  und die best-passenden Teile. Button „Gekauft – in den Schrank“.
- Leerer Schrank → Bewertung nur nach Stilprofil, deutlich als „vorläufig“ markiert.

## 6. Ehrliche Grenzen (im README dokumentieren)
- Die App erkennt **Farben**, aber nicht automatisch Schnitt, Material oder Kategorie –
  das bestätigt der Nutzer. Echte Kleidungserkennung bräuchte ein Vision-Modell mit Backend.
- Farbharmonie-Regeln sind eine Heuristik aus der Farbenlehre, kein objektives Urteil.

## 7. Abnahme
- Quiz → Profil → Teil scannen → Score + Outfits funktioniert ohne Netz.
- `node --test` grün.
- Screenshots der Hauptansichten im Mobil-Viewport geprüft.
