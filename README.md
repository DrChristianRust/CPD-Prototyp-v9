# CPD-Prototyp – Prozesssimulation (Dummysteuerung)

Grafisches Modell des geplanten Kritisch-Punkt-Trockners mit integriertem
Lösemittelaustausch. Es zeigt für jeden Rezeptschritt, welche Ventile offen sind,
welche Pumpen fördern, welches Medium durch welche Leitung strömt und wie der
Temperierkreis geschaltet ist.

> **Nur Simulation.** Das Modell steuert keine Hardware und ist keine validierte
> Prozessbeschreibung. Mengen, Zeiten und Drücke sind Richtwerte aus der Planung.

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
  Lanzen, Äste und Probenahme spülen → mit Stickstoff von oben entleeren (XV-N2,
  ≤ 0,5 bar, Ablauf drucklos über XV-408) → Ethanol spülen → mit Stickstoff trocken
  blasen → Niederdruckpfad über XV-N2b ausblasen → Abschluss. Danach folgt als eigener
  Lauf ein CO₂-Leerlauf mit Zeugenplatten. Stickstoff ist nur hier freigegeben (R18).

Die Option **„Vorspülen über Bypass“** fügt vor jedem neuen Medium einen Schritt ein
(Startgemisch vor S0b, DMSO vor S1a, Ethanol vor S3): Das Medium läuft über
XV-BPa/b an der abgesperrten Kammer vorbei durch Sammler und NIR-Zelle in den
Abfall (Identitätsprüfung).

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
| Spritzenpumpe stoppt nicht | Kraftgrenze ≈ 76 bar mit 20-mL-Spritze, PSH-001 wird nicht erreicht |

Raten und Nachläufe der Fehlerdynamik sind Annahmen zur Veranschaulichung.

**Darstellung der Leitungen:** Farbe = Medium (Mischungen werden gemischt
eingefärbt), laufende Striche = strömt, durchgezogen = steht, blass = Rest aus
einem früheren Schritt. Rot umrandete Ventile gehören zur Sicherheitsfunktion
SF-ND (Trennung Hoch-/Niederdruck).

## Planungsstand

R&I v7 mit den Änderungen aus v8:

- **Spritzenpumpe P-301** (Chemyx Fusion 6000-X, 20-mL-Edelstahlspritze) statt
  HPLC-Pumpe. S5 läuft in zwei Hüben mit Nachfüllen über XV-301 bei geschlossenem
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
