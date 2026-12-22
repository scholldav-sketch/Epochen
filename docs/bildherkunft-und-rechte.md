# Dokumentation der Bild- und Musikherkunft und Nutzungsrechte

**Projekt:** Epochen
**Erstellung:** Dezember 2026
**Bildgenerator:** OpenAI – ChatGPT (Bildgenerierung)
**Maßgebliche Bedingungen:** OpenAI-Nutzungsbedingungen für den EWR, Fassung vom 16. Januar 2026, einschließlich des Nachtrags für geschäftliche Nutzung
https://openai.com/de-DE/policies/eu-terms-of-use/

> Hinweis: Diese Dokumentation ist keine Rechtsberatung. Vor einer Veröffentlichung im Handel sollte sie von einer fachkundigen Person geprüft werden.

## 1. Herkunft des Bildmaterials

Die KI-generierten Grafiken, Charakterporträts und Illustrationen wurden mithilfe der Bildgenerierungsfunktion von OpenAI auf Grundlage projektspezifischer Textbeschreibungen (Prompts) erstellt.

Die Gestaltung orientiert sich an historischen Persönlichkeiten, historischen Epochen und einem allgemeinen 16-Bit-Pixelart-Stil. Es wurden keine bestehenden Werke, Figuren oder Marken als Vorlage verwendet oder nachgebildet.

## 2. Nutzungsrechte

Gemäß den zum Zeitpunkt der Erstellung geltenden Nutzungsbedingungen von OpenAI (Fassung vom 16. Januar 2026) stehen dem Nutzer im Verhältnis zu OpenAI die Rechte an den Eingaben und den generierten Inhalten im gesetzlich zulässigen Umfang zu; OpenAI tritt etwaige eigene Rechte am Output an den Nutzer ab.

Die Verbraucherbedingungen gelten für private Nutzung. Für die geschäftliche Nutzung im Rahmen dieses Projekts gilt zusätzlich der **Nachtrag für geschäftliche Nutzung**, der unter anderem eine Haftungsbeschränkung und eine Freistellungspflicht gegenüber Ansprüchen Dritter enthält.

Auf dieser Grundlage soll das Bildmaterial insbesondere für folgende Zwecke verwendet werden:

- kommerzielle und nichtkommerzielle Nutzung
- Integration in Computerspiele
- Bearbeitung, Veränderung und Animation
- Vervielfältigung und Veröffentlichung
- Vertrieb als Bestandteil des Spiels
- Verwendung in Werbematerialien, Trailern und Produktpräsentationen

Für diese Nutzung fallen nach den Bedingungen keine zusätzlichen Lizenzgebühren an OpenAI an.

## 3. Urheberrecht und Rechte Dritter

Die kommerzielle Nutzbarkeit ist nicht mit einem automatischen urheberrechtlichen Schutz oder einem exklusiven Nutzungsrecht gleichzusetzen. Nach den Bedingungen ist der Output nicht unbedingt einzigartig; andere Nutzer können ähnliche Inhalte erhalten. Etwaige Rechte Dritter bleiben unberührt.

Die Bedingungen verbieten es, KI-generierte Inhalte als von Menschen erstellt auszugeben. Die KI-Erstellung wird daher offengelegt (siehe Abschnitt 6).

## 4. Verzeichnis der KI-generierten Bilder

| Datei(en) | Inhalt | Anzahl | Bearbeitung |
|---|---|---|---|
| `src/assets/leaders/<volk>_neutral.webp` | Herrscherporträts, neutrale Stimmung | 9 | auf 720 × 405 px verkleinert, WebP |
| `src/assets/leaders/<volk>_friendly.webp` | Herrscherporträts, freundliche Stimmung | 9 | wie oben |
| `src/assets/leaders/<volk>_hostile.webp` | Herrscherporträts, feindliche Stimmung | 9 | wie oben |
| `src/assets/leaders/random.webp` | Collage für „Zufall“ | 1 | aus den neun neutralen Porträts zusammengesetzt |
| `src/assets/hero.webp` | Panorama des Startbildschirms | 1 | verkleinert, WebP |
| `src/assets/wonders/<wunder>.webp` | Weltwunder: Pyramiden, Koloss, Hängende Gärten, Orakel, Leuchtturm, Große Bibliothek, Großer Dom, Sternwarte, Freiheitsstatue, Großer Staudamm, Apollo-Programm (erstellt 20.12.2026) | 11 | auf 720 × 405 px verkleinert, WebP |
| `src/render/unitIcons.js` | Einheitensymbole (Silhouetten) | 28 | 27 aus KI-generierten Vorlagen vektorisiert (potrace) und nachbearbeitet; die Galeone von Hand als Vektorpfad gezeichnet |

Völker: Sumerer, Ägypter, Akkader, Indus-Kultur, Minoer, Shang, Olmeken, Hethiter, Caral.

Einheiten: Krieger, Späher, Siedler, Arbeiter, Speerkämpfer, Streitwagen-Bogenschütze, Kompositbogenschütze, Schwertkämpfer, Reiter, Ritter, Katapult, Musketier, Schütze, Infanterie, Kanone (früheres Artilleriesymbol), Panzer, Galeere, Minoische Galeere, Fregatte, Zerstörer. Zweite Vorlage (Dezember 2026): Spion, Händler, Kavallerie, Artillerie, Kogge, Bogenschütze, Panzerschiff (aus einer zweiten Fassung der Vorlage). Von Hand gezeichnet: Galeone.

Für jede Datei sollten das Erstellungsdatum, der verwendete Prompt und die unbearbeitete Originaldatei aufbewahrt werden (z. B. Export des ChatGPT-Verlaufs, Originaldateien in einem Ordner `originale/`).

## 5. Nicht KI-generierte Bestandteile

| Bestandteil | Herkunft |
|---|---|
| Karte, Gelände, Flüsse, Ruinen, Städte | im Programm gezeichnet |
| App-Symbol und Startbild (Splash) | als Vektorgrafik (SVG) gezeichnet |
| Spielklänge (Effekte) | im Spiel synthetisch erzeugt, keine Aufnahmen |
| Programmcode | mit Unterstützung generativer KI (Claude, Anthropic) entwickelt |
| Schrift Rubik | Copyright 2015 The Rubik Project Authors, SIL Open Font License 1.1 |
| Schrift Pixelify Sans | Copyright 2021 The Pixelify Sans Project Authors, SIL Open Font License 1.1 |

Die Open Font License verlangt, dass der Lizenztext mitgeliefert wird. Er ist im Spiel unter Menü → „Über das Spiel“ enthalten.

## 5a. Musik (Suno)

| Datei | Inhalt | Herkunft | Bearbeitung |
|---|---|---|---|
| `public/music/title.mp3` | Titelmusik „Discovery of History“, 3:04 min, instrumental | Suno, erstellt am 20.12.2026 (Suno-ID 28c34f44-674e-418b-a5a0-2f4661aa7e55) | auf 3:04 gekürzt, Ein- und Ausblendung, MP3 96 kbit/s |
| `public/music/antike-a.mp3` | Spielmusik Antike „Rivers of the First Cities“, 5:46 min | Suno, erstellt am 20.12.2026 (Suno-ID 03c383ed-0d68-434b-9954-0d51d9f07c49) | Einblendung, MP3 96 kbit/s |
| `public/music/antike-b.mp3` | Spielmusik Antike „Bronze and Dust“, 4:48 min | Suno, erstellt am 20.12.2026 (Suno-ID 17260faa-44a2-4e15-9863-f7afdb34fe01) | Einblendung, MP3 96 kbit/s |
| `public/music/mittelalter-a.mp3` | Spielmusik Mittelalter „Cloister and Field“, 3:50 min | Suno, erstellt am 20.12.2026 (Suno-ID 514626bb-e93f-45c1-9023-83ce80f6c40f) | Einblendung, MP3 96 kbit/s |
| `public/music/mittelalter-b.mp3` | Spielmusik Mittelalter „Banners in the Mist“, 4:37 min | Suno, erstellt am 20.12.2026 (Suno-ID d73a1f67-fac6-4b4d-8547-db7215966655) | Einblendung, MP3 96 kbit/s |
| `public/music/renaissance-a.mp3` | Spielmusik Renaissance „New Horizons“, 3:44 min | Suno, erstellt am 20.12.2026 (Suno-ID 87f00fa4-4952-46c0-839d-618de656860f) | aus M4A (Opus) umgewandelt, Einblendung, MP3 96 kbit/s |
| `public/music/renaissance-b.mp3` | Spielmusik Renaissance „Courts and Intrigue“, 4:08 min | Suno, erstellt am 20.12.2026 (Suno-ID f9730c07-04c2-4c9c-ae2b-56c263f8d049) | Einblendung, MP3 96 kbit/s |
| `public/music/industrie-a.mp3` | Spielmusik Industrie „Steam and Progress“, 3:59 min | Suno, erstellt am 20.12.2026 (Suno-ID 9c65d17a-2f3a-4bdc-bf89-c6cde9c669fd) | Einblendung, MP3 96 kbit/s |
| `public/music/industrie-b.mp3` | Spielmusik Industrie „Iron Skies“, 4:28 min | Suno, erstellt am 20.12.2026 (Suno-ID 0bfba264-7bdf-4f3a-93dc-680fd9c46059) | Einblendung, MP3 96 kbit/s |
| `public/music/moderne-a.mp3` | Spielmusik Moderne „Glass Cities“, 3:20 min | Suno, erstellt am 20.12.2026 (Suno-ID ad87d7a7-8921-4196-9f98-f65f44c0d5a9) | Einblendung, MP3 96 kbit/s |
| `public/music/moderne-b.mp3` | Spielmusik Moderne „Cold Signals“, 3:57 min | Suno, erstellt am 20.12.2026 (Suno-ID 3996c023-5233-4f5f-9844-a59c78797f80) | Einblendung, MP3 96 kbit/s |

Rechte nach den Hilfeseiten von Suno (Stand Dezember 2026): Songs, die mit einem Pro- oder Premier-Abo erstellt werden, gehören dem Nutzer und dürfen kommerziell genutzt werden, auch nach Ende des Abos. Songs aus dem kostenlosen Plan gehören Suno und sind nur nicht-kommerziell nutzbar; ein späteres Abo gibt keine rückwirkende Lizenz. Laut Berichten gilt seit 3. September 2026 die kommerzielle Lizenz nur für Songs, die über Suno im Abo heruntergeladen werden.

- [ ] Nachweis sichern: Abo-Rechnung für Dezember 2026, Erstellungsdatum, Download aus dem Suno-Konto
- [ ] Prompts aller Musikstücke ablegen

## 6. Transparenz und Offenlegung

Die KI-gestützte Erstellung des Bildmaterials wird entsprechend den Anforderungen der jeweiligen Vertriebsplattform offengelegt. Die ursprünglichen Prompts und generierten Bilddateien dienen der Dokumentation ihrer Herkunft.

Hinweistext im Spiel (Menü → „Über das Spiel“) und für Store-Beschreibungen:

> Die Charakterporträts und ausgewählte Illustrationen dieses Spiels wurden mithilfe generativer künstlicher Intelligenz (OpenAI) auf Grundlage projektspezifischer Gestaltungsvorgaben erstellt.
>
> Die Titelmusik „Discovery of History“ wurde mithilfe generativer künstlicher Intelligenz (Suno) erstellt.

## 7. Offene Punkte vor der Veröffentlichung

- [ ] PDF-Kopie der Nutzungsbedingungen (Fassung 16. Januar 2026) und des Nachtrags für geschäftliche Nutzung ablegen
- [ ] Prompts und Originaldateien aller Bilder sichern
- [ ] Offenlegungspflichten der Plattformen prüfen (Steam fragt bei der Einreichung ausdrücklich nach KI-Inhalten; Apple App Store und Google Play vor der Einreichung prüfen)
- [ ] Markenprüfung für den Namen „Epochen“
- [ ] Prüfung durch eine fachkundige Person
