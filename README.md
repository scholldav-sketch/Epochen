# Epochen

Rundenstrategie im Stil von Civilization 1, vereinfacht für das Handy im Hochformat.

## Spielen und installieren

**Web-App:** https://scholldav-sketch.github.io/Epochen/

- **Android (Chrome):** Seite öffnen → „Als App installieren“ auf dem Startbildschirm (oder Menü ⋮ → „App installieren“).
- **iPhone / iPad (Safari):** Seite öffnen → Teilen → „Zum Home-Bildschirm“.
- **Computer (Chrome / Edge):** Installieren-Symbol in der Adressleiste.

Nach der Installation läuft das Spiel offline; Updates kommen automatisch (Hinweis „Neue Version verfügbar“).

**Sicherung:** Menü → „Sicherung“ → Ordner wählen. Danach schreibt das Spiel nach jeder Runde `epochen-autosicherung.json` und bei „Spiel speichern“ eine Datei je Spielstand in diesen Ordner (Chrome/Edge am Computer, Chrome auf Android: dort einen Unterordner von *Download* wählen). Safari auf dem iPhone erlaubt das nicht – dort bleiben die Spielstände in der App, zusätzlich „Als Datei exportieren“.

**Veröffentlichung:** Jeder Push auf `main` baut das Spiel über GitHub Actions (`.github/workflows/pages.yml`) und stellt `dist/` auf GitHub Pages. Versionsnummer in `package.json` (erscheint im Startbildschirm, in „Über das Spiel“ und im Service Worker).


Rundenbasiertes Strategiespiel im Stil von Civilization 1, gebaut fürs Smartphone im Hochformat.

## Befehle

```bash
npm install        # einmalig
npm run dev        # Entwicklungsserver mit Live-Neuladen (http://localhost:5173)
npm test           # automatische Tests der Spielregeln und der Architektur
npm run build      # baut das Spiel zu einer einzigen Datei: dist/index.html
```

`dist/index.html` ist komplett eigenständig (Code und Styles eingebettet) und lässt sich direkt im Browser öffnen, als Artefakt veröffentlichen oder in eine App verpacken.

## Aufbau

```
index.html            Seitengerüst, Styles, Startbildschirm
src/
  data.js             Reine Spieldaten: Gelände, Ressourcen, Einheiten, Gebäude, Wunder,
                      Technologien, Politiken, Ideologien, Herrscher. Keine Abhängigkeiten.
  state.js            Spielzustand G, Ereignis-Hooks, Zugriffsfunktionen (civ, unitAt, log …)
  hex.js              Hex-Geometrie: Nachbarn, Abstände, Pixelumrechnung
  map.js              Kartenerzeugung und Startplätze
  save.js             Speichern, Laden, Migration alter Spielstände
  ai.js               Computergegner: Siedeln, Armeen, Diplomatie, Handel
  rules/
    economy.js        Städte, Erträge, Zufriedenheit, Bauen, Kulturgrenzen
    tech.js           Forschung, Sozialpolitiken, Ideologien
    units.js          Bewegung, Schiffe, Kampf, Eroberung, Arbeiter, Sicht
    diplomacy.js      Kontakt, Krieg und Frieden, Handel, Haltung der Reiche
    events.js         Ereigniskarten, Ruinen, Initiativen der KI-Herrscher, Siegwege
    turn.js           Spielstart, Rundenablauf, Spielende
  render/
    canvas.js         Zeichnen der Karte
    effects.js        Kampf-Animationen
    leader.js         Pixelbilder der Herrscher
    leaderPics.js     Gemalte Herrscherbilder je Volk und Stimmung (Dateien in src/assets/leaders)
    unitIcons.js      Einheitensymbole: Silhouetten als SVG-Pfade (aus Vorlagen vektorisiert)
  audio.js            Synthetische Klänge (WebAudio, keine Audiodateien)
  ui/
    uistate.js        Zustand der Oberfläche (Auswahl, offene Fenster)
    hud.js            Statusleiste, Bottom-Sheets, render()
    modals.js         Fenster: Technik, Politik, Legende, Menü, Spielende
    audience.js       Diplomatie-Bildschirm und Audienzen
    tutorial.js       Tutorial-Tipps
    input.js          Tippen, Wischen, Zoomen, Rundenende
  main.js             Einstiegspunkt: verdrahtet Knöpfe und Ereignisse
tests/
  rules.test.js       Regeln: Spielstart, Städte, Kampf, Forschung, Bauen, Diplomatie, Speichern
  architecture.test.js  prüft die Schichtung (siehe unten)
  peoples.test.js     Völker, Spezialeinheiten und Fähigkeiten
  events.test.js      Ereignisse, Ruinen, Herrscher-Initiativen, Siegwege
```

## Architekturregel

Die Spiellogik (`data`, `state`, `hex`, `map`, `save`, `ai`, `rules/*`) importiert **nie** etwas aus `ui/`, `render/`, `audio.js`, `util.js` oder `main.js`. Dadurch läuft sie ohne Browser, ist testbar und könnte später auf einem Server laufen (z. B. für Mehrspieler).

Muss die Logik der Oberfläche etwas mitteilen (Einheit entfernt, Kampf, Ton, Stadt erobert, Spielende), ruft sie einen Hook aus `state.js` auf, z. B. `hooks.anim(...)` oder `hooks.gameOver(...)`. Die Oberfläche belegt diese Hooks in `main.js`. `tests/architecture.test.js` schlägt fehl, sobald jemand die Regel bricht.

Veränderliche Modul-Variablen (z. B. `G`, `sel`) werden außerhalb ihres Moduls über Setter geändert (`setG(...)`, `setSel(...)`), weil ES-Module importierte Variablen nicht direkt überschreiben dürfen.

## Inhalte erweitern

- **Neue Einheit, neues Gebäude, neues Wunder:** Eintrag in `UN` bzw. `BU` in `src/data.js` (Kosten, Technologie, Effekt). Effekte, die mehr als Zahlen sind, kommen in `rules/economy.js` (`cityY`, `happy`, `itemMul`).
- **Neue Technologie:** Zeile in `TE` (`[id, Name, Epoche, Voraussetzungen]`); `'a|b'` bedeutet „a oder b“.
- **Balancing:** fast alle Zahlen stehen in `data.js` (`UN`, `BU`, `DIFF`, `SPEED`) oder als Formeln in `rules/economy.js` (`foodNeed`, `techCost`, `polCost`).

Nach jeder Änderung: `npm test`. Dazu gehört seit 2.5.1 eine ESLint-Prüfung (`tests/lint.test.js`, Regel `no-undef`), die vergessene Importe findet.

## Als App für iOS und Android

Das Projekt ist mit [Capacitor](https://capacitorjs.com) 9 eingerichtet. Die Ordner `android/` und `ios/` sind fertige native Projekte. Capacitor braucht **Node.js 24 oder neuer**.

```bash
npm install
npm run app:sync       # Spiel bauen und in die nativen Projekte kopieren
npm run app:android    # öffnet Android Studio: dort auf dem Handy oder Emulator starten, APK/AAB bauen
npm run app:ios        # öffnet Xcode (nur auf dem Mac)
```

- **App-ID:** `de.epochen.spiel`. Ändern in `capacitor.config.ts`, bevor die App im Store angelegt wird.
- **App-Symbol und Startbild:** Die Quellen liegen in `assets/` (`icon.svg`, `icon-only.png`, `icon-foreground.png`, `icon-background.png`, `splash.png`). `npm run app:icons` erzeugt daraus alle Größen für Android und iOS.
- **Speichern in der App:** Der Spielstand wird über `@capacitor/filesystem` als Datei abgelegt und über das Teilen-Menü des Handys gesichert (`@capacitor/share`). Im Browser bleibt es beim Download.
- **Schriften:** Rubik und Pixelify Sans sind lokal eingebettet (`@fontsource`, SIL Open Font License). Das Spiel lädt nichts aus dem Netz.

Vor einer Store-Veröffentlichung noch offen:

- Signierschlüssel für Android anlegen und App-Store-Konto für iOS.
- Datenschutzerklärung (das Spiel sammelt keine Daten, die Erklärung ist trotzdem Pflicht).
- Store-Texte und Screenshots.

## Nächste technische Schritte

- Nach und nach auf TypeScript umstellen (Modul für Modul, beginnend mit `data.js` und `state.js`).
- Weitere Regeltests für KI-Entscheidungen und Kampfboni.
- Die lange Knopf-Verteilung in `main.js` in ein eigenes `ui/actions.js` auslagern.

## Völker

`PEOPLES` in `src/data.js` holds nine early cultures: Sumerer, Ägypter, Akkader, Indus, Minoer, Shang, Olmeken, Hethiter and Caral. Each entry has:
- the realm name and colors,
- the city list,
- a leader portrait (`L`),
- the ability (`fx`, merged with the policies in `fx()`),
- the starting techs (`start`),
- one unique unit or building (`uq`).

Unique items in `UN` and `BU` use two fields:
- `only`: the people that can build the item.
- `repl`: the base item it replaces.

These helpers in `rules/economy.js` handle the replacement and blocking:
- `replOf(c,k)` returns the civ's version of a base item.
- `notForCiv(c,k)` blocks items that belong to other peoples, and base items that the civ has a replacement for.
- `people(c)` returns the civ's people entry.

A finished replacement building also sets the flag of its base building, so the base effects still apply.

Other notes:
- The player picks a people on the start screen. The AIs get random peoples from the rest.
- Old saves without `people` keep the legacy leaders from `LEAD`, through `leadOf()` in `render/leader.js`.
- `tests/peoples.test.js` tests the abilities.

## Karten

Auf dem Startbildschirm wählt man Größe und Typ der Karte. Beides wird in `G.map` gespeichert.

- **Größen** (`MAPSIZE` in `map.js`): Klein 14 × 20, Mittel 18 × 24, Groß 24 × 32.
- **Typen** (`MAPTYPE` in `map.js`):
  - Kontinente: zwei Landmassen, ein Meeresgürtel quer durch die Mitte.
  - Inseln: Erhebung um verstreute Inselkerne.
  - Pangäa: ein großer Kontinent.
- **Startplätze** liegen auf allen Landmassen ab 10 Feldern.
- **Flüsse** entspringen in Hügeln oder Bergen und fließen bergab ins Meer. Das Feldattribut `rv` zeigt auf das nächste Flussfeld. Flussfelder bringen +1 Gold.
- **Darstellung:** Jedes Feld bekommt eine leichte Farb- und Formvariation (`th()` in `render/canvas.js`). Dazu kommen ein Sandsaum an Küsten und helleres Flachwasser.

## Musik

Die Stücke liegen in `public/music/` und werden **nicht** in die Einzeldatei eingebettet: Vite kopiert sie nach `dist/music/`, das Artefakt wird mit `index.html` plus `music/*.mp3` veröffentlicht, Capacitor nimmt `dist/` ganz mit. Format MP3, 96 kbit/s.

| Datei | Einsatz |
|---|---|
| `title.mp3` | Hauptmenü, in Schleife |
| `urzeit-1…6.mp3` | Urzeit (bis Sesshaftigkeit): kurze Elemente aus „Ajaba“, zufällig mit 3–10 s Pause |
| `<zeitalter>-a.mp3` | im Spiel, friedlich |
| `<zeitalter>-c.mp3` | zweites friedliches Stück (Antike, Mittelalter, Renaissance) |
| `<zeitalter>-b.mp3` | im Spiel, angespannt – im Krieg zu 75 % gewählt, sonst zu 30 % |

Zuordnung in `TRACKS` (`audio.js`), Schlüssel = Zeitalter 0–4. Fehlt ein Zeitalter, spielt das nächstfrühere. Zwischen zwei Stücken liegt eine Pause von 15–40 Sekunden. `musicMode('title'|'game')` folgt dem Startbildschirm, `musicUnlock()` nach der ersten Berührung, `setMusicVol(0–1)` über den Regler im Menü (0 = aus, gespeichert unter `epochen-music`). Der 🔊-Knopf im Startbildschirm schaltet nur die Musik.

## Komfort und Erfolge

- **Bauliste** (`ct.q`): In der Stadt setzt **＋** einen Auftrag auf die Liste; `nextQueued` nimmt nach jedem fertigen Gebäude (und nach einer Einheit, falls die Liste nicht leer ist) den nächsten gültigen Auftrag. Ohne Liste wird eine Einheit wie bisher wiederholt.
- **Automatische Arbeiter**: `autoWork` (Ressourcen ausbauen, Straßen zwischen Städten), pro Arbeiter mit „Automatisch ausbauen“ einschaltbar; neue Arbeiter starten bewusst nicht automatisch.
- **Runden durchspielen** (`skipTurns` in `ui/input.js`): langer Druck (550 ms) auf „Runde beenden“. Stoppt bei Entscheidungen (Forschung, Bauauftrag, Einheiten, Fenster), wichtigen Meldungen, Politik verfügbar, Feinden in Reichweite 3 oder nach 30 Runden. Tippen auf die Leiste hält an.
- **Erfolge** (`ui/achieve.js`): 18 Erfolge, gespeichert unter `epochen-erfolge` für alle Partien; geprüft nach jeder Runde (`achCheck`). Anzeige im Menü und auf dem Startbildschirm.

## Web-App (PWA)

- `public/manifest.webmanifest`, `public/icons/` – Name, Symbole, Hochformat, eigenständiges Fenster.
- `src/sw.js` – Service Worker; `vite.config.js` setzt die Versionsnummer ein und legt ihn als `dist/sw.js` ab. Spiel und Symbole werden vorab gespeichert, `index.html` zuerst aus dem Netz geholt (Updates), Musik beim ersten Abspielen gespeichert (auch Teilanfragen/Range für Audio).
- **Automatische Updates (ab 2.5.2):** `pwa.js` sucht beim Start, stündlich und bei jeder Rückkehr in den Vordergrund nach einer neuen Version. Liegt eine bereit, wird sie im Hauptmenü sofort eingespielt; während einer Partie erst, wenn die App in den Hintergrund geht – vorher `saveNow()`, die Spielkennung steht in `sessionStorage` (`epochen-resume`), und `afterUpdate` öffnet nach dem Neustart denselben Spielstand und meldet die neue Version. Die Leiste „Neue Version verfügbar“ spielt sie sofort ein.
- `src/ui/pwa.js` – Registrierung, Update-Leiste, Installationsknopf (`beforeinstallprompt`), iPhone-Hinweis, `navigator.storage.persist()`. Läuft nicht im Artefakt-Rahmen und nicht in der Capacitor-App.
- `src/ui/backup.js` – Sicherungsordner über die File System Access API; Ordner-Handle in IndexedDB. Nach einem Neustart muss der Browser den Zugriff evtl. neu bestätigen („Zugriff erneuern“).

## Spielstände

- **Ein Spielstand pro Spiel:** Jedes neue Spiel bekommt eine Kennung `G.gid` und einen eigenen Spielstand. `save()` (nach jeder Runde, nach Entscheidungen, beim Laden) schreibt ihn kurz verzögert über `putSlot` neu. „Jetzt speichern“ im Menü (`saveNow`) speichert sofort.
- `KEY` im localStorage hält zusätzlich das zuletzt gespielte Spiel (für ältere Versionen; der Knopf „Fortsetzen“ entfällt seit 1.3.0).
- **Liste:** Menü oder Startbildschirm → „Spiel laden“: alle Spiele mit Volk, Runde, Datum, Markierung „aktuell“ bzw. „gewonnen/beendet“. Höchstens `MAXSLOTS` = 25; bei mehr fällt der älteste weg. Ist der Browser-Speicher (etwa 5 MB) voll, löscht `putSlot` die ältesten anderen Spielstände (beendete zuerst) und versucht es erneut; klappt es nicht, meldet `setOnSaveFail` das sichtbar.
- **Speicherort:** Browser/Web-App im localStorage (`epochen-slots`, `epochen-slot-<id>`), Capacitor-App als Dateien in `saves/`.
- **Sicherungsordner:** Ist einer gewählt, schreibt jeder Speichervorgang zusätzlich `epochen-<volk>-<herrscher>-<gid>.json` dorthin (`setOnSaved` → `backupGame`).
- **Datei:** Export und Import als .json unter Menü → „Sicherung“.

## Stapel

Bis zu `STACK` = 5 Einheiten desselben Reiches dürfen auf einem Feld stehen. Eingeschiffte Einheiten zählen nicht mit.

- `room(i, cid)` in `state.js` prüft, ob ein Feld noch Platz hat.
- `unitsAt(i)` liefert alle Einheiten auf einem Feld.
- Bei einem Angriff verteidigt die stärkste Einheit (`defender(i)` in `rules/units.js`), und nur sie fällt. Stehen auf dem Feld nur zivile Einheiten, werden alle vernichtet.

## Ereignisse, Ruinen und Herrscher

Alles in `rules/events.js`. Die Logik legt Angebote in `G.offers` ab; die Oberfläche (`ui/audience.js`) zeigt sie nacheinander an und ruft `resolveOffer(o, k)` mit der gewählten Option auf.

- **Epochen:** `eraOf(c)` (0 Antike … 4 Moderne) wird beim Auslösen als `x.era` gespeichert. Titel, Text und Beschriftungen wählen über `pe(x, [...])` die passende Fassung (aus der Seuche mit Heilern wird z. B. Cholera, später eine Impfkampagne). `era: [von, bis]` beschränkt eine Karte auf Epochen, so gibt es Eisenbahngesellschaft und Rundfunk/Fernsehen erst ab der Industrie.
- **Ereigniskarten** (`EV`): Alle paar Runden (`rollEvent`) bekommt der Spieler ein Ereignis mit 2–3 Optionen. `ok(c)` prüft, ob es gerade passt, und liefert den Kontext (z. B. Stadt, Goldbetrag). Goldbeträge wachsen mit der Zahl der Technologien (`eg`). Zeitlich begrenzte Zufriedenheit steht in `c.hm`.
- **Ruinen** (`T.ruin`): `placeRuins` verteilt sie beim Spielstart, `enterRuin` gibt beim Betreten Gold, Technologie, eine Einheit, eine Karte, einen Einwohner, Kultur oder einen Hinterhalt. KI-Späher steuern Ruinen in der Nähe an, „Automatisch erkunden“ auch.
- **Initiativen der Herrscher** (`aiInitiative`): Forderung, Bündnisbitte, Handelsangebot, Geschenk, Grenzwarnung (mit Versprechen, das gebrochen werden kann). Gewichte je Volk in `INI_W`. Zeitlich begrenzte Haltungsänderungen stehen in `c.am` und fließen in `attitude()` ein.
- **Eigenarten**: Jeder Herrscher bewertet etwas Besonderes (`pers` in `PEOPLES`, Wirkung in `attitude()`), z. B. Sumer bewundert Forschung, Ägypten Weltwunder, Caral verabscheut jeden Krieg.

## Siegwege

`victoryCheck()` läuft jede Runde nach der Wirtschaft:

| Sieg | Bedingung |
|---|---|
| Herrschaft | ein Reich hält alle ursprünglichen Hauptstädte (ab 4 Reichen: alle bis auf eine) – oder alle Rivalen sind besiegt |
| Kultur | gesammelte Kultur `c.cultT` ≥ `VIC.cult` × Tempofaktor (Normal: 4800) |
| Weltwunder | `VIC.wonders` = 7 Weltwunder im eigenen Besitz |
| Wissenschaft | Raumschiff gebaut und Startvorbereitung überstanden |
| Punkte | nach dem Rundenlimit |

**Raumschiffstart (ab 2.4.0):** Ist das Raumschiff fertig, beginnt ein öffentlicher Countdown von `round(10 × SM())` Runden (Schnell 10, Normal 16, Episch 25). `G.launches = [{ cid, ct, left, total }]`, verwaltet in `rules/economy.js` (`startLaunch`, `launchTick`, `sabotageLaunch`, `launchOf`, `launchTurns`); `worldTurn` ruft `launchTick` nach `victoryCheck`. Belagerung zählt nur eine halbe Runde, Spionage-Sabotage in der Startstadt wirft `round(3 × SM())` Runden zurück (höchstens bis zum Anfang), Eroberung oder Zerstörung der Stadt lässt den Start scheitern – der Eroberer erbt ihn nicht. Pro Reich ist nur ein Start gleichzeitig möglich. Die KI erklärt dem startenden Reich eher den Krieg, greift die Startstadt bevorzugt an, schickt Spione zur Sabotage und verteidigt die eigene Rampe. Anzeige: Chip 🚀 in der Kopfleiste, Hinweis im Stadtblatt und in den Siegbedingungen. `swapCiv` tauscht `launches[].cid` mit.

`G.over` enthält `{ win, msg, how, cid }`. Balancetest Dezember 2026 (120 KI-Partien, Normal): Raumschiff 55 %, Kultur 23 %, Weltwunder 22 %. Herrschaft schafft die KI selten; sie ist vor allem ein Weg für Spieler, die erobern.

## Grafik-Werkzeuge

- `python3 tools/addleader.py <volk> neutral.png freundlich.png feindlich.png`: fügt die drei Herrscherbilder eines Volkes hinzu. Sie werden auf 720 × 405 verkleinert, als WebP gespeichert und in `src/render/leaderPics.js` eingetragen.
- `python3 tools/tracesheet.py bild.png name1,name2,-,...`: wandelt eine Übersicht mit Einheitensymbolen (weiße Figur auf blauem Kreis) in Vektorpfade um. Ein `-` überspringt eine Figur.
- `python3 tools/trace1.py bild.png name`: dasselbe für eine einzelne Figur.

Die Ergebnisse der beiden Trace-Werkzeuge landen in `vec/`. Danach `src/render/unitIcons.js` neu erzeugen.

## Hotseat (mehrere Spieler auf einem Gerät)

Im Startbildschirm lässt sich jeder Gegner per Schalter auf „👤 Mensch“ stellen. Dann spielen bis zu vier Menschen
abwechselnd auf einem Gerät, die übrigen Völker bleiben KI.

- **Prinzip:** Das ganze Spiel geht davon aus, dass der Mensch am Zug auf Platz 0 sitzt. `src/rules/hotseat.js`
  tauscht beim Spielerwechsel zwei Reiche vollständig (`swapCiv`: Einheiten, Städte, Gebiet, Diplomatie, Verträge,
  Angebote, Warnungen). Jedes Reich hat dafür einen festen Sitzplatz `seat`. Im Einzelspiel wird nie getauscht.
- **Rundenablauf:** `runTurn` ist geteilt in `worldTurn` (KI, Wirtschaft aller Reiche, Sieg, neue Runde) und
  `humanPhase` (Befehle, Ereignisse und Hinweise für Platz 0). `hotEnd` reicht an den nächsten Menschen weiter und
  lässt nach dem letzten die Welt ziehen.
- **Verdeckte Information:** Jeder Mensch hat seine eigene aufgedeckte Karte (`civ.seen`) und ein Postfach
  (`civ.inbox`), das nach „Ich bin bereit“ als Bericht erscheint. Angebote tragen den Empfänger `to`.
- **Zwischen Menschen:** Krieg erklären, Frieden anbieten, Gold schenken und Handel vorschlagen (Angebot `hdeal`). Der andere antwortet in seinem Zug; ein angenommener Handel wird ein normaler Vertrag in `G.deals`.
- **Chronik privat (ab 2.4.1):** Jeder Eintrag in `G.log` trägt den Sitzplatz des Empfängers `w` (−1 = öffentlich, über `imp`). `logMine(e)` in `state.js` zeigt in Chronik und Durchspiel-Stopp nur eigene und öffentliche Meldungen; das gilt auch im Einzelspiel für Meldungen an KI-Reiche. Alte Spielstände ohne `w` zeigen alles.
- Im Hotseat gibt es keine Erfolge und kein Durchspielen mehrerer Runden per langem Druck.

## Übersicht

`ui/ranking.js`: Rangliste aller lebenden Reiche nach Punkten, Militär (`power`), Kultur (`cultT`), Gold, Forschung, Städten, Einwohnern und Weltwundern. Erreichbar über die Rundenanzeige oben links (📊) und im Menü. Reiche ohne Kontakt erscheinen als „Unbekanntes Reich“.

## Schiffe, Händler und Spione

Regeln in `rules/agents.js` (Händler, Spione) und `rules/units.js` (Küstenregel), Oberfläche in `ui/agents.js`.

- **Küstenschiffe:** `UN.galley.coast = 2` – `landDist(i)` (einmal je Karte per Breitensuche) muss ≤ 2 sein, also höchstens ein Wasserfeld zwischen Schiff und Land. Die **Kogge** (`cog`, Technologie *Navigation*) fährt frei; Reihe Galeere → Kogge → Fregatte → Zerstörer.
- **Händler** (`trader`, *Währung*, `ghost`: zählt nicht zum Stapel): Heimatstadt `u.home`, Weg `u.route = { to, back, y }`. `tradeOptions` sucht erreichbare Partnerstädte (eigene oder bekannte ohne Krieg), `tradePath` rechnet Land- und Seewege (an und von Bord nur in Städten; Wasser mit Seefahrt nur an der Küste, mit Navigation überall). `tradeTurn` zieht den Händler und zahlt bei Ankunft: Gold für den Besitzer, bei fremden Städten auch für den Partner und etwas Forschung; auf dem Rückweg die Hälfte. Auf hoher See 2 % Sturmgefahr pro Runde. Krieg beendet den Weg; Feinde plündern Händler (`attack`). Handelswege je Stadt: `routeCap` = 1 + Markt + Hafen.
- **Spione** (`spy`, *Schrift*, `ghost`): Ziehen in eine fremde Stadt → `infiltrate`, dann `u.in` = Stadt (nicht auf der Karte, `unitAt`/`unitsAt` überspringen sie). `u.t` zählt die Runden; `spyActs` gibt Aktionen nach Dauer frei (Auskundschaften 0, Gold 2, Sabotage 3, Unruhe 4, Technologie 6). `catchChance` steigt mit der Zeit und mit eigenen Spionen auf Abwehr (`u.guard`). Nach einer Aktion kehrt der Spion heim (`exfiltrate`); entdeckt wird er entfernt, die KI ist verärgert (`addAtt`).
- **Auswahl:** Eine neu gewählte Einheit oder Stadt gleitet in die Kartenmitte (`focusOn`/`panTo` in `render/canvas.js`), ein pulsierender Ring (`#selGlow`) hebt sie hervor.

## Tempo und Technologiebaum (ab 2.1.0)

- **40 Technologien** (vorher 24), 6–10 je Epoche. Neue Inhalte: Bogenschütze (+25 % Verteidigung), Galeone, Kanone, Kavallerie, Panzerschiff; Burg (braucht Stadtmauer), Kathedrale, Aquädukt, Theater, Handelshaus, Bahnhof, Krankenhaus, Militärakademie (Veteranen +20 %), Sendeturm, Rechenzentrum. Der Panzer kommt erst mit *Mechanisierung*.
- **Allgemeine Gebäudewirkungen** in `BU`: `f`, `p`, `g`, `sci`, `cult` (flach), `pp`, `gp`, `sp` (Prozent), `hap` (Zufriedenheit), `routes` (Handelswege), `def` (Verteidigung), `needB` (benötigtes Gebäude), `vet` (Veteranen). Ausgewertet in `cityY`, `happy`, `routeCap`, `uStr`/`cStr`.
- **Getrennte Tempofaktoren** in `SPEED`: `m` allgemein (Wachstum, Kultur, Dauern), `t` Forschung, `u` Einheiten, `b` Gebäude – `SMT()`, `SMU()`, `SMB()` in `state.js`. Episch: Forschung ×2,6, Einheiten ×1,9, Gebäude ×2,4.
- **Kosten:** `techCost` = Grundwert der Epoche [19, 48, 165, 260, 420] × (1 + 0,08 × Stufe in der Epoche) × Tempo.
- **Messung** (KI-Partien, Dezember 2026): Episch ≈ 360 Runden, Epochen 75 / 95 / 82 / 39 / 70 Runden; Normal ≈ 220, Schnell ≈ 150. Kultursieg jetzt 4500 × Tempo.

## Krieg und Gold (ab 2.2.0)

- **Veteranen** (`promote` in `rules/units.js`): Jeder Sieg zählt `u.xp`; ab 1 Veteran (`u.vet = 1`, +20 %), ab 4 Elite (`u.vet = 2`, +40 %). Militärakademie: neue Landeinheiten starten als Veteranen.
- **Kriegsbeute** (`conquer`): bis 25 % der Schatzkammer des Verlierers (gedeckelt) plus Einwohner × 6, mit 35 % eine fremde Technologie; der Eroberer wird befördert.
- **Belagerung** (`besieged`): feindliche Kampfeinheit neben der Stadt → Heilung 3 statt 15, Nahrungsvorrat höchstens halb voll (kein Wachstum).
- **Ehrgeiz der KI** (`aiDiplo`): Neben Groll erklärt ein deutlich stärkerer Nachbar mit nahen Städten auch aus Landgier den Krieg (Wahrscheinlichkeit nach Schwierigkeit und Angriffslust des Volkes). `armsWatch` warnt Menschen, wenn ein unfreundliches Reich in zehn Runden um 35 % aufrüstet.
- **Unterhalt** (`upkeepOf` in `rules/economy.js`): Gebäude ab Kosten 60 → 1 Gold, ab 120 → 2 Gold (Weltwunder frei, Ersatzgebäude einmal); Einheiten über Städte + 3 je 1 Gold. Finanzübersicht über die Goldanzeige (`finModal`).
- **KI kauft** (`aiBuy` in `ai.js`): Über einer Rücklage von (40 + 15 × Städte) × Tempo kauft sie Bauaufträge, im Krieg zuerst Truppen – nur bei positivem Einkommen.
- Wundersieg jetzt 8 Weltwunder. Messung Episch: ≈ 325 Runden, 1–3 Kriege und mehrere Eroberungen je Partie, Goldvorrat im Median 100–300 statt Tausenden.

## Weitere Einstellungen (ab 2.3.0)

Im Startbildschirm unter „Weitere Einstellungen“ (eigenes Fenster, `advModal` in `main.js`), gespeichert in `G.opt`:

- **Startzeitalter** `era` 0–4: alle Technologien früherer Epochen, +60 Gold je Epoche, zweiter Siedler, Arbeiter, beste bekannte Fußtruppe statt Krieger.
- **Ressourcen** `res` 0/1/2 (wenig/normal/viel): Häufigkeit von Land- und Fischressourcen und Mindestzahl strategischer Ressourcen in `genMap`.
- **Zufallsereignisse** `ev` und **Ruinen** `ru` wie bisher.
- **Siegbedingungen** `vic` = { herrschaft, kultur, wunder, raumschiff, punkte }, Standard alle an. `vicOn(k)` in `rules/events.js`; abgewählte Siege werden nicht geprüft, das Raumschiff ist dann nicht baubar, ohne Punktesieg gibt es kein Rundenlimit. Wer alle Rivalen besiegt, gewinnt immer.

## Urzeit (ab 2.5.0)

Eine Epoche vor der Antike, intern **Epoche −1** (`eraName(e)` in `data.js` liefert „Urzeit“). So bleiben alle bisherigen Epochen-Nummern und alten Spielstände gültig.

- **9 Technologien** in `TE` (Epoche −1): Feuer, Steinwerkzeuge → Sprache, Höhlenmalerei, Jagd, Einbaum → Bestattungsriten, Domestikation → Sesshaftigkeit. Landwirtschaft braucht Sesshaftigkeit; Bogenschießen hängt an Jagd, Mystik zusätzlich an Bestattungsriten, Seefahrt an Einbaum, Pferdezucht an Domestikation.
- **Kosten:** `UBASE` = 6 in `rules/tech.js` statt des Antike-Grundwerts. Messung (KI-Partien, Urzeit-Start): Sesshaftigkeit im Schnitt nach 13 / 23 / 31 Runden (Schnell / Normal / Episch); das Mittelalter kommt 7–12 Runden später als beim Antike-Start.
- **Wirkungen:** Feuerstelle (`hearth`, Feuer), Ahnenplatz (`ancestors`, Bestattungsriten), Jäger (`hunter`, Jagd: `woods` – Wald/Hügel kosten 1 Bewegung über `ecost(a, b, u)`, +25 % im Wald), Einbaum (`canoe`, `coast: 1`, `cargo: 1`, Anfang der Schiffsreihe). In `cityY`: Sprache +1 Forschung und Höhlenmalerei +1 Kultur in der Hauptstadt, Jagd +1 Nahrung, wenn die Stadt Wald bewirtschaftet. `uStr`: Krieger mit Steinwerkzeugen 7 statt 6. `visible`: Domestikation +1 Sicht für Späher und Jäger. Texte ohne Einheit/Gebäude in `UNL`.
- **Start:** `mapOpt.era` = −1 (Standard im Startbildschirm; `createGame` ohne `era` startet weiter in der Antike). Jedes Volk bekommt `USTART[volk]`; seine Antike-Technologien (`start`) stehen in `c.ust` und kommen in `learn()` mit der Sesshaftigkeit.
- **Alte Spielstände:** `migrate` gibt allen Reichen die Urzeit-Technologien, wenn `G.uz` fehlt.
- Einheitensymbole für Jäger und Einbaum sind vorläufig (Bogenschütze, Galeere) bis zu eigenen Vorlagen.

## Aggressivität der Gegner (2.10.0)

In „Weitere Einstellungen“, gespeichert in `G.opt.agg`, Werte in `AGG` (`data.js`): Friedfertig, Ausgewogen (Standard, wie bisher), Angriffslustig, Kriegstreiber. Wirkt auf Groll-Schwelle, nötige Übermacht, Häufigkeit und frühesten Zeitpunkt von Kriegserklärungen und auf die Friedensbereitschaft. Gegen einen Raumschiffstart greifen die Gegner auf jeder Stufe ein.

## Flüsse und automatischer Ausbau (2.7.0)

- **Flüsse** (`render/river.js`): Breite nach Zufluss, geschwungener Lauf, heller Kern, dunkles und grünes Ufer, Delta an der Mündung. Das Glitzern liegt auf der eigenen Ebene `#shimmer`, läuft nur auf sichtbaren Feldern und ist bei „Bewegung reduzieren“ aus.
- **Automatischer Ausbau** (`ct.auto`, `autoPick`/`setAuto` in `rules/economy.js`): pro Stadt, anfangs aus. Baut nur Gebäude (keine Wunder, Einheiten, Raumschiff); Bauliste hat Vorrang; ohne Auswahl „Reichtum“. Endet bei Besitzerwechsel.

## Oberfläche 2.6.0

- **Symbole** (`render/icons.js`): `YICON`/`ySvg(k)` für Nahrung (Ähre), Produktion (Hammer), Gold (Goldsack), Wissen (Gehirn), Kultur (Masken) in Stadtansicht, Städteliste und Händlerfenster; `RICON`/`riconPath(k)` für Ressourcen auf der Karte und in der Legende. Ressourcen-Abzeichen: Kreis in der Ressourcenfarbe, Luxusgüter mit goldenem, strategische mit weißem Rand, ausgebaut mit weißem Strich darunter.
- **Kopfleiste** in zwei festen Zeilen (`.trow`): Runde, Zufriedenheit, Gold, Volk mit Herrscherbild (`data-act="people"`) – darunter Forschung und Kultur. Ab 900 px eine Zeile.
- **Dein Volk** (`peopleModal` in `ui/modals.js`): Herrscherbild, Wahlspruch (`MOTTO` in `data.js`, für das Spiel geschrieben), Fähigkeit, Spezialeinheit, Eigenart. Erscheint zu Beginn jeder Partie (im Hotseat steht der Wahlspruch auf dem Übergabebildschirm).
- **Regeln:** Arbeiter brauchen Landwirtschaft (`UN.worker.t`). Städte, die ein Reich mit Sesshaftigkeit gründet, haben Feuerstelle und Ahnenplatz schon (`found`). Auflösen einer Einheit fragt nach (`disband` → `disbandok`).
- **Zufriedenheit:** Die geltende Stufe ist grün (0 und mehr), gelb (−1 bis −9) oder rot (−10 und weniger).
