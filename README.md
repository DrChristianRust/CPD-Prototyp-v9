# CPD-Prototyp – Prozesssimulation (Dummysteuerung) · v9

> Stand **v9**. Der Stand v8 liegt unverändert im Repository `CPD-Prototyp`.

Grafisches Modell des geplanten Kritisch-Punkt-Trockners mit integriertem
Lösemittelaustausch. Es zeigt für jeden Rezeptschritt, welche Ventile offen sind,
welche Pumpen fördern, welches Medium durch welche Leitung strömt und wie der
Temperierkreis geschaltet ist.

> **Nur Simulation.** Das Modell steuert keine Hardware und ist keine validierte
> Prozessbeschreibung. Mengen, Zeiten und Drücke sind Richtwerte aus der Planung.

## 3D-Modell der Kammer

`3d/index.html` zeigt die Druckkammer D-01 als drehbares 3D-Modell (eigenes WebGL, ohne Abhängigkeiten): Schnittansicht, Temperierplatten mit Mäanderkanälen, Graphitfolie, Anschlüssen und Trimmheizung, Isolierung mit Blechmantel, Deckel abheben und schwenken, Kassette von oben einführen, Erklärung zu jedem Bauteil. Link auch oben in der Simulation.

## Starten

`index.html` im Browser öffnen (Doppelklick genügt, keine Installation, kein Server).

## Bedienung

| Element | Funktion |
| --- | --- |
| ▶ Start / Pause (Leertaste) | Rezept automatisch durchlaufen, Tempo 1–60 min Prozesszeit pro Sekunde |
| ◀ Schritt / Schritt ▶ (Pfeiltasten) | Schrittweise vor und zurück |
| Rezeptliste links | Direkt in einen Schritt springen |
| Verlaufsdiagramm oben | Kammerdruck und -temperatur über das ganze Rezept; Klick springt an die Stelle |
| Handbetrieb | Ventile, Pumpen und CO₂-Zulauf in der Zeichnung anklicken. Verriegelungen bleiben aktiv: Ein gesperrtes Ventil öffnet nicht, die Begründung erscheint unten |
| Halten | Sicherer Zustand: Trennstellen, CO₂-Zulauf und Stickstoff zu, Pumpen aus |
| Mauszeiger auf Bauteil, Messstelle oder Leitung | Vollständiger Name, Funktionsbeschreibung aus der Planung, aktueller Zustand bzw. Messwert oder Medium |
| Messstellen (violette Kreise) | Sensoren nach DIN EN ISO 10628: oben Kennbuchstaben (PT, TM, PSH …), unten Zählnummer; gestrichelte Linie = Wirkverbindung zum Messort |

### Rezepte und Bypass-Option

Links wählen Sie das Rezept:

- **Standardrezept (6 Plätze):** S0 Beladen und Fluten bis S9 Abschluss.
- **Reinigung mit Stickstoff (monatlich, ohne Substrate):** Kammer leer schließen,
  Schlüsselschalter „Reinigung“ → DI-Wasser von unten einfluten und spülen →
  Lanzen, Äste und Probenahme spülen → mit Stickstoff entleeren (XV-N2 hinter M-201,
  ≤ 0,5 bar, über die Filterumgehung XV-F201 und XV-T-ein; Ablauf drucklos über XV-408)
  → Ethanol spülen → mit Stickstoff Zulauf und Kammer trocken blasen → Vorspül-Bypass
  ausblasen (R5b) → Niederdruckpfad über XV-N2b ausblasen → Abschluss. Danach folgt als eigener
  Lauf ein CO₂-Leerlauf mit Zeugenplatten. Stickstoff ist nur hier freigegeben (R18).

Vor S0b steht immer der Pflichtschritt **BP-A** (Regel R19, v9): Der Zulauf ist nach
der Reinigung gasgefüllt und wird zuerst über den Bypass mit Startgemisch gefüllt, bis
FIC-201 eine stabile Dichte ohne Gasblasen meldet. Erst dann gibt R19 XV-203a/b frei.

Die Option **„Vorspülen über Bypass“** fügt zusätzlich vor DMSO (S1a) und Ethanol (S3)
einen Schritt ein: Das Medium läuft über XV-BPa/b an der abgesperrten Kammer vorbei
durch Sammler und NIR-Zelle in den Abfall (Identitätsprüfung).

### Prozessparameter

Die rechte Leiste zeigt die einstellbaren Parameter des aktuellen Schritts, z. B.
Füllrate in S0b, Heiz- und Kühlraten, Lösetemperatur und Zyklenzahl der PVA-Spülung,
Förderrate der Spritzenpumpe, Vorspanndruck, Anzahl, Massenstrom und Haltezeit der
CO₂-Austauschzyklen, Druck und Endtemperatur im überkritischen Bereich sowie die
Entspannrate. Dauer, Druck- und Temperaturverlauf werden daraus neu berechnet.
Geänderte Werte sind orange markiert; „Alle Parameter auf Standard“ setzt zurück.

### Fehler simulieren

Im aktuellen Schritt lassen sich passende Fehler auslösen. Die Rezeptzeit hält an,
eine eigene Fehleruhr läuft, und das Ereignisprotokoll zeigt, welche
Schutzeinrichtung wann greift:

| Fehlerbild | Schutzeinrichtung |
| --- | --- |
| PCV-402 klemmt zu (Überdruck) | PSH-001 105 bar → Halten |
| … und Heizung schaltet nicht ab | PSV-001 öffnet bei 115 bar, Abblasen ins Freie |
| … und PSV-001 klemmt (Belastung über 120 bar) | BD-001 bricht bei 125 bar, Kammer schlagartig drucklos |
| Ablauf blockiert in Phase A | SF-ND schließt alle Trennstellen über 4 bar |
| Thermostat heizt unkontrolliert | TSH-001 55 °C (bzw. vorher PSH-001 bei geschlossener Kammer) |
| CO₂-Leck im Raum | Gaswarnanlage 0,5 / 1,0 Vol.-% → Raumventil und XV-102 zu |
| Gasblase im CO₂-Zulauf | R15 (Coriolis-Dichte < 0,83 g/cm³) → XV-B-ein zu |
| Verdampfer überhitzt | TSH-401 60 °C → E-401 aus, XV-406 zu |
| Spritzenpumpe stoppt nicht | Druckabschaltung PT-301 der Pumpe bei 65 bar, PSH-001 wird nicht erreicht |
| Spritzenpumpe: auch PT-301 versagt | PSH-001 (105 bar) schaltet die Pumpe stromlos, PSV-001 bleibt zu |

Raten und Nachläufe der Fehlerdynamik sind Annahmen zur Veranschaulichung.

**Darstellung der Leitungen:** Farbe = Medium (Mischungen werden gemischt
eingefärbt), laufende Striche = strömt, durchgezogen = steht, blass = Rest aus
einem früheren Schritt. Rot umrandete Ventile gehören zur Sicherheitsfunktion
SF-ND (Trennung Hoch-/Niederdruck).

## Planungsstand

R&I v7 mit den Änderungen aus v8 und v9.

**v9 – Stickstoff-Einspeisung hinter dem Mischer:**

- XV-N2 und CV-N2 speisen direkt hinter M-201 ein (vorher hinter XV-203b an der
  Kammer). Der Stickstoff bläst damit auch HX-201, FIC-201, XV-203a/b und den
  Vorspül-Bypass bis zur NIR-Zelle aus.
- XV-N2 liegt vor der Doppelabsperrung und ist jetzt ein Niederdruckventil; ein
  Hochdruckanschluss an der Kammer entfällt. Die Rückschlagventile am Mischer halten
  das Gas von den Pumpen fern.
- Neue Filterumgehung **XV-F201** (nur Reinigung, R18): Die nasse 0,2-µm-Membran lässt
  bei 0,5 bar kein Gas durch.
- Neuer Reinigungsschritt **R5b** (Bypass ausblasen) und neue Regel **R19**
  (Kammerzulauf erst nach Füllen über den Bypass, Pflichtschritt BP-A).

**v9 – Medien:**

- Startgemisch **60 % DMSO / 40 % Wasser** (vorher 50/50). S1 beginnt bei 60 %.
- Der abnehmbare DI-Anschluss ist durch einen **Wassertank 80–100 L** (wie DMSO;
  entgast, N₂-überlagert, Waage WI-4) ersetzt. Wasser ist Prozess- und
  Reinigungsmedium: Entnahme über MV-A4 (Kanal A) und neu **MV-B3** (Kanal B, Tauchrohr).
- Auswahl **„PVA lösen mit“**: *DMSO* (wie bisher, Startgemisch → DMSO → Ethanol) oder
  *Wasser* (DMSO nur im Startgemisch):
  Startgemisch → Wasser von oben (W1a–W1c), PVA in Wasser lösen (S2, Wasser über
  Kanal B), Wasser → Ethanol in Stufen von oben (S3, Ethanol über Kanal A), dann wie
  gehabt. Keine dritte Pumpe nötig: Jeder Übergang braucht nur zwei Medien auf
  verschiedenen Kanälen.
- Neue Regel **R20**: Wasserplätze ab der reinen Ethanolphase gesperrt (S3, in der Variante ohne DMSO ab S4).
- **M9/M10 (Python, sim/)**: M9 Spaltkonvektion beim Aufheizen (2D, Hele-Shaw + Trägheit): ≈ 50 mm/s bei allen Drücken, Wandschub ≈ 3 mPa; hydrostatische Differenz Wand/Kern über 0,25 m bei 40 °C: 90 bar ≈ 50 Pa, 125 bar ≈ 23 Pa, 150 bar ≈ 15 Pa. M10 Entspannen (1D Wand + Fluid, Konvektion als Nu-Faktor): mit Wand 42,5 °C fällt der Kern bei ≈ 74 bar auf ≈ 31 °C → S8 jetzt Thermostat 50 °C, 110–70 bar 0,25 bar/min, 70–40 bar 0,5 bar/min, Kern-Halt bei < 35 °C. Phasen-Artefakt: phasen/template.html.
- **Variante A nach Gegenprüfung 3** (06.12.2026): Betrieb 125 bar / 42 °C bei PS 170 bar. Staffelung: PAH 132 bar (Alarm), PSH-001 140 bar → „Halten“ (Heizung, Zuläufe, Pumpen aus; Gasauslass bleibt offen), PSV-001 150 bar, Umkehr-Berstscheibe BD-001 163 bar ±4 % (max. 170 = PS). Pumpenzweig: PSV-301 70 bar, Doppelabsperrung mit überwachtem Zwischenraum. S8: im Fenster 110–70 bar nur 0,5 bar/min (Widom-Querung ≈ 92 bar), Kerntemperaturfühler, Ethanol-Endkriterium < 0,2 mol-% vor dem Entspannen. 3D: Steg zwischen Haupt- und Stützdichtung 3 mm, 16 × M16 (1.4980) 25 mm neben der Schachtkante, Lanzen mit PTFE-Klemmringen, Hinweise Eckradius/FEM.
- **Auslegung 4 Filme / 150 bar** (Dez. 2026): Schacht 196 × 90 mm, V ≈ 5,4 L, PS 170 bar, PS·V ≈ 920 bar·L → Kategorie III (Diagramm 1, Fluidgruppe 1 – mit benannter Stelle bestätigen). Überkritisch 150 bar / 42 °C (dρ/dT ≈ 7 statt 35 kg/m³K bei 90 bar). Sicherheitskette PSH-001 158 bar, PSV-001 165 bar, BD-001 170 bar, TRV-401 170 bar; alle Hochdruckarmaturen PS 170 bar. Spritzenpumpe: Schubkraftgrenze 133 bar < PSH-001; in S7/S8 trennen CV-302 und das Einlassventil den Zylinder ab. Lochplatte 5 Lochreihen, 5 Kapillareinsätze, Entlüftungslöcher z = 0, ±17, ±34. VK 4,4 L, Vorspannen ≈ 29 mL. Festigkeitsnachweis Wand/Deckel/Stiftschrauben für PS 170 bar neu; COMSOL M1–M8 liefen noch mit 6 Filmen (Aussagen je Spalt übertragbar).
- **PTFE-Hauptdichtungen** (3D): Deckel und Bodenflansch mit federvorgespannter PTFE-Lippendichtung + Stützdichtung und Leckagebohrung statt FFKM-O-Ring (keine explosive Dekompression beim Entspannen aus 150 bar).
- **Sinter-Entlüftung** (nach COMSOL-Simulation M1): Loch- und Sinterplatte je einteilig und eben, um ihre Mitte um 2° zu einer Schmalseite geneigt (Auflage- und Distanzleisten unterschiedlich hoch, Kassette bleibt senkrecht). Die Flutfront schiebt die Luft zur hohen Kante; dort 5 lasergebohrte Mikrobohrungen Ø 0,3 mm durch den Sinter, bündig an der Distanzleiste (≈ 2 % Bypass). COMSOL M5: ab 1° Neigung wird die Luft auch bei nassem Sinter bis auf ≈ 1 mL an den Bohrungen ausgeschoben; ohne Neigung bleiben ≈ 15–28 mL liegen. Kein Ventil, keine Schweißnaht, keine Seitenbohrungen. Nach der Gegenprüfung ergänzt: 5 Entlüftungslöcher Ø 4 mm an der hohen Kante der Lochplatte und Niederhalterahmen für die Sinterplatte. Nach Gegenprüfung 2: Kapillarleiste mit 7 austauschbaren Kapillareinsätzen (Innen-Ø 0,3 mm, 18-mm-Raster) statt Laserbohrungen im Sinter, Randdichtung PTFE/TFM statt FFKM, Lösemitteltanks ohne Gasraum (Innenbeutel) mit Inline-Membranentgaser statt N₂-Überlagerung.

**v9 – Lanze N2 im Deckel:**

- Die obere Sinterlanze N2 sitzt nicht mehr quer im Kopfraum, sondern als gerades
  Sinterrohr mit zwei Rohrbögen in einer Längsnut der Deckelunterseite (Deckel 60 mm),
  von unten mit Überwurfmuttern eingeschraubt; die Nutdecke mündet in N1. Die Lanze B1
  ist gleich gebaut: in einer Sammelrinne des Bodenflanschs (60 mm), Bögen nach unten,
  Rinnenboden fällt zu B2 ab. Der Schacht ist von oben frei zum
  Einführen der Kassette. Zuleitung und Spülausgang N2-Sp laufen als Rohrwendeln
  zum Deckel (wie N1/IB-1). In S0c ist XV-L2 offen, damit Luft aus der Lanze entweicht.

**v9 – Spritzenpumpe:**

- P-301 ist jetzt eine **Chemyx HP1** (1 t Schubkraft) mit Edelstahlzylinder
  **HP1-S100** (100,4 mL, bis 133 bar). Vorspannen braucht ≈ 40 mL (52 bar) bzw.
  ≈ 46 mL (60 bar) → **S5 in einem Hub**, ohne Nachfüllen. Nachgefüllt wird nach
  dem Lauf (S9b).
- Weil der Zylinder mehr Druck schafft als PSV-001, schaltet der Pumpen-Drucksensor
  **PT-301** bei 65 bar ab; PSH-001 (105 bar) schaltet die Pumpe zusätzlich fest
  verdrahtet stromlos.

**v8:**

- **Spritzenpumpe P-301** (v8: Chemyx Fusion 6000-X, 20-mL-Edelstahlspritze; ab v9
  HP1 mit 100-mL-Zylinder) statt HPLC-Pumpe. In v8 lief S5 in zwei Hüben mit Nachfüllen über XV-301 bei geschlossenem
  XV-T-ein. Der Notfall-Rückweg mit Ethanol entfällt.
- **S0 Trockenbeladung und Fluten:** Filme trocken (PVA intakt) einsetzen, Deckel
  schließen, Startgemisch langsam von unten einfluten. Die verdrängte Luft geht
  drucklos über den Ablass-Bypass XV-408 nach F1 (Annahme, prüfen).

## Aufbau

```
index.html        Oberfläche (lädt die Skripte in src/)
src/media.js      Medien, Mischfarben, CO₂-Phasenlage
src/plant.js      Anlagentopologie: Bauteile, Rohre, Temperierkreis
src/sensors.js    Messstellen: Lage, Messort, simulierter Messwert
src/info.js       Funktionsbeschreibungen für die Tooltips
src/recipe.js     Prozessparameter und daraus berechnete Rezeptschritte
src/engine.js     Strömungslöser, Kammerinhalt, Verriegelungen, Halten
src/faults.js     Fehlerbilder und Zeitmodell der Schutzeinrichtungen
src/render.js     SVG-Zeichnung und Aktualisierung
src/app.js        Ablaufsteuerung, Handbetrieb, Seitenleisten
tests/            Logiktests (Node, ohne Abhängigkeiten)
```

Neue Schritte oder Ventile werden in `recipe.js` bzw. `plant.js` ergänzt; die
Strömungswege ergeben sich automatisch aus den Ventilstellungen.

## Tests

```
node --test tests/engine.test.js
```

Geprüft werden unter anderem: keine verletzte Verriegelung in einem Rezeptschritt,
erwarteter Zulauf und Abfluss je Schritt, Mischungsverhältnis in S1a, Luftabfuhr
in S0b, Sperre von XV-203a bei 52 bar, Nachsaugen der Spritzenpumpe und
Umschaltung des Temperierkreises in S7, alle Schritte des Reinigungsrezepts, die
Bypass-Vorspülung, Rezepte mit Minimal- und Maximalwerten aller
Parameter sowie die Reihenfolge der Schutzeinrichtungen in allen Fehlerbildern.
