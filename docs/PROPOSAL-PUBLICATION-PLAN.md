# Veröffentlichung freigegebener Eventvorschläge

## Ziel

Freigegebene Vorschläge sollen nach einer expliziten Veröffentlichung in den öffentlichen Event- und Streckenbestand übernommen werden. Die bisherige Aktion „Veröffentlichung dokumentieren“ darf nicht länger mit einer tatsächlichen Datenübernahme verwechselt werden.

## Verifizierter Ist-Zustand (30.11.2026)

- Die offizielle Eventliste wird als `const EVENTS=[...]` direkt in `index.html` ausgeliefert.
- `public.event_change_proposals` enthält die Vorschläge und deren Status.
- Die Supabase-Datenbank hat keine eigenständige öffentliche Event-/Streckentabelle.
- `ingest_event_change_proposals(jsonb)` nimmt Vorschläge entgegen und dedupliziert offene Einreichungen; sie veröffentlicht keine Vorschläge.
- `mark_event_proposal_published(uuid,text)` dokumentiert nur eine bereits erfolgte Veröffentlichung und prüft einen GitHub-Commit-/PR-Verweis.
- In der Produktivdatenbank waren zum Prüfzeitpunkt 1.250 Vorschläge freigegeben und noch nicht veröffentlicht (334 neue Events, 470 neue Strecken, 49 Eventänderungen, 220 Streckenänderungen, 177 Datenkorrekturen); 0 waren als veröffentlicht markiert.

## Sicherheits- und Funktionsanforderungen

1. **Explizite Aktion:** Freigabe und Veröffentlichung bleiben zwei getrennte Schritte. Ein freigegebener Vorschlag wird niemals automatisch veröffentlicht.
2. **Serverseitige Autorisierung:** Nur die festgelegte Inhaberidentität darf veröffentlichen. Die Prüfung muss in der Datenbank erfolgen, nicht nur in der Oberfläche.
3. **Atomarität:** Datenübernahme und Statuswechsel erfolgen in einer Transaktion. Bei Fehlern bleibt der Vorschlag freigegeben und unveröffentlicht.
4. **Idempotenz:** Derselbe Vorschlag darf auch bei Doppelklick, Timeout oder Retry nicht zweimal übernommen werden.
5. **Gezielte Zuordnung:** Neue Events, neue Strecken, Eventänderungen, Streckenänderungen und Datenkorrekturen benötigen jeweils eigene Validierung und Zuordnungsregeln.
6. **Bestandsschutz:** Vorhandene Events und Strecken werden nicht pauschal ersetzt. Änderungen müssen anhand stabiler Event-/Strecken-IDs und Feld-Allowlist angewendet werden.
7. **Nachvollziehbarkeit:** Gespeichert werden Quellvorschlag, Ziel-IDs, Veröffentlichungszeitpunkt, Inhaber und Release-Referenz.
8. **Datenqualität:** Pflichtfelder, IDs, Referenzen, Zahlenbereiche, Datumswerte und Dubletten werden vor dem Schreiben geprüft. Fehlende Angaben werden nicht erfunden.
9. **Release-Gate:** Ein Vorschlag gilt erst dann als veröffentlicht, wenn die Datenübernahme erfolgreich war und die zugehörige öffentliche App-/Datenbereitstellung erfolgreich abgeschlossen wurde.

## Vorgeschlagene Zielarchitektur

- Eine versionierte öffentliche Event-/Streckendatenquelle in Supabase, die die bisherige statische Datenquelle schrittweise ersetzt.
- Eine Datenbankfunktion `publish_event_proposal(p_proposal_id)`, die ausschließlich freigegebene, noch nicht veröffentlichte Vorschläge verarbeitet.
- Ein expliziter Veröffentlichungsdialog in der Prüfoberfläche mit Vorschau der konkreten Änderungen und Ziel-IDs.
- Ein getrenntes Release-/Deployment-Protokoll. Die Datenbankfunktion darf einen GitHub-Deploy nicht vortäuschen.
- Rückwärtskompatibler Fallback auf den vorhandenen `EVENTS`-Bestand, bis die neue Datenquelle vollständig geladen und validiert ist.

## Umsetzungsreihenfolge

### Phase 1 – Datenvertrag und Tests
- Alle tatsächlich vorkommenden Payload-Formate je `proposal_type` erfassen.
- Feld-Allowlist und Normalisierung pro Typ definieren.
- Tests für neue Events, neue Strecken, Änderungen, ungültige Daten, Dubletten, parallele Aufrufe und Rollback erstellen.

### Phase 2 – Öffentlicher Datenbestand
- Bestehende Event-/Streckendaten verlustfrei in eine versionierte Datenquelle überführen.
- Vollständigkeit und IDs gegen den bestehenden `EVENTS`-Bestand vergleichen.
- App-Ladepfad mit Fallback und Regressionstests umstellen.

### Phase 3 – Veröffentlichungsfunktion
- Transaktionale, autorisierte und idempotente Veröffentlichung implementieren.
- Prüfoberfläche um Vorschau und explizite Veröffentlichungsaktion erweitern.
- Erst nach bestätigtem Deployment den Vorschlag als veröffentlicht kennzeichnen.

### Phase 4 – kontrollierte Freigabe
- Zunächst genau einen ungefährlichen Testvorschlag veröffentlichen.
- Öffentliche Eventliste und Streckendetails im Produktivsystem prüfen.
- Erst danach die übrigen freigegebenen Vorschläge in kleinen, nachvollziehbaren Gruppen bearbeiten.

## Nicht Bestandteil dieses PR

- Keine Änderung an Produktivdaten.
- Keine automatische Veröffentlichung der 1.250 bereits freigegebenen Vorschläge.
- Kein Merge nach `main` und kein Pages-Deployment.
- Keine Massenänderung bestehender Events oder Strecken.

## Abnahmekriterien

- Freigabe allein ändert den öffentlichen Eventbestand nicht.
- Veröffentlichung ist eine separate, explizite Aktion.
- Ein erfolgreicher Veröffentlichungsaufruf erzeugt exakt eine fachliche Änderung.
- Fehlgeschlagene oder ungültige Vorschläge bleiben unveröffentlicht.
- Wiederholte Aufrufe erzeugen keine Duplikate.
- Bestehende Events und Strecken bleiben bei nicht betroffenen Feldern unverändert.
- UI-Status „Veröffentlicht“ erscheint erst nach erfolgreicher Datenübernahme und bestätigtem Release.


## Ergänzende Payload-Inventur aus der Produktivdatenbank

Die Payloads sind derzeit nicht einheitlich genug für eine pauschale Übernahme:

- `new_event`: 334 freigegebene Datensätze, aber nur 262 Payloads enthalten das Objekt `event`; weitere Datensätze verwenden andere Felder wie `eventId`, `proposedValue` oder abweichende Formen.
- `new_route`: 470 freigegebene Datensätze; die Payloads enthalten überwiegend `proposedValue`, vereinzelt aber auch ein separates `route`-Objekt.
- `data_correction`: 177 freigegebene Datensätze mit gemischten Formen aus `field`, `newValue`, `proposedValue`, `routeId` und weiteren Metadaten.
- `event_change` und `route_change`: Feldänderungen und strukturierte `proposedValue`-Objekte kommen nebeneinander vor.

Daraus folgt: Vor einer automatischen Veröffentlichung muss jede einzelne freigegebene Payload klassifiziert und gegen einen typisierten Vertrag geprüft werden. Unbekannte oder mehrdeutige Payloads müssen in einer Fehler-/Klärungswarteschlange bleiben; sie dürfen nicht stillschweigend übersprungen oder pauschal in den Eventbestand geschrieben werden.


## Detaillierte Schlüssel-Inventur der freigegebenen Payloads (30.11.2026)

Die erneute Aggregation der tatsächlichen JSON-Objektschlüssel bestätigt, dass die fünf Typen unterschiedliche Reifegrade und Mischformen haben. Die folgenden Zahlen geben an, in wie vielen freigegebenen Datensätzen der jeweilige Schlüssel auf oberster Payload-Ebene vorkommt; sie sind keine Aussage über die inhaltliche Gültigkeit:

| Typ | Freigegeben | Häufige Schlüssel / Befund |
|---|---:|---|
| `new_event` | 334 | `event` 261, `proposedValue` 70, `eventId` 61, `sourceUrls` 243, `requiresOwnerApproval` 306; ein Datensatz enthält sogar eine verschachtelte `payload`-Form |
| `new_route` | 470 | `proposedValue` 468, `routeId` 468, `eventId` 470, `sourceUrls` 470, `gpxRights` 96, `route` nur 2 |
| `event_change` | 49 | `eventId` 49, `field` 34, `newValue` 31, `proposedValue` 18, `sourceUrl` 27 |
| `route_change` | 220 | `eventId` 220, `routeId` 220, `proposedValue` 154, `field` 64, `newValue` 66 |
| `data_correction` | 177 | `eventId` 177, `routeId` 177, `field` 168, `newValue` 159, `proposedValue` 18, `routeIndex` 155 |

### Konsequenzen für den Implementierungsvertrag

- `new_event`: Ein Datensatz wird nur als neues Event akzeptiert, wenn ein eindeutig identifizierbares Event-Objekt nachweisbar ist. Ein bloßes `eventId`, ein Titel oder ein nicht eindeutig interpretierbares `proposedValue` reicht nicht. Die 261 vorhandenen `event`-Objekte müssen zusätzlich auf Pflichtfelder und stabile ID geprüft werden.
- `new_route`: Der dominante Pfad ist `proposedValue`; `route` ist nur eine seltene Alternativform. Beide dürfen nicht blind zusammengeführt werden. Die Zuordnung zu einem existierenden Event muss über eine verifizierte Event-ID erfolgen; GPX-Rechte bleiben ein eigenes Prüfmerkmal.
- `event_change` und `route_change`: Feldänderungen (`field` + `newValue`) sind von vollständigen `proposedValue`-Objekten zu trennen. Feldnamen müssen gegen eine explizite Allowlist geprüft werden; IDs und aktuelle Werte sind vor dem Update erneut zu lesen.
- `data_correction`: `routeIndex` ist kein belastbarer Ersatz für eine stabile `routeId`. Datensätze ohne eindeutig auflösbare Ziel-ID oder mit unbekanntem Feld müssen in Quarantäne bleiben.
- Optionale Metadaten wie `sourceUrl`, `sourceUrls`, `evidence`, `gpxRights`, `duplicateCheck`, `reviewWarning` und `dataQuality` dürfen nicht als fachliche Eventfelder übernommen werden. Sie dienen ausschließlich der Prüfung, Herkunft und Auditierung.
- Vor jeder Übernahme ist zusätzlich der Payload-Inhalt zu validieren (JSON-Typen, leere Werte, Zahlen-/Datumsbereiche, URL-Schema, Referenzintegrität und Dubletten). Schlüsselhäufigkeiten allein rechtfertigen keine Veröffentlichung.

**Implementierungsentscheidung:** Zuerst wird ein read-only Klassifizierer mit Ergebnis `valid`, `needs_review` oder `unsupported` gebaut und gegen alle 1.250 freigegebenen Datensätze ausgeführt. Erst nach manueller Prüfung der Klassifizierer-Ergebnisse darf eine Schreibfunktion folgen. Dieser Schritt verändert keine Produktivdaten.


## Reproduzierbare Read-only-Formklassifizierung

Unter `scripts/audit-approved-proposal-shapes.sql` liegt jetzt eine wiederholbare, ausschließlich lesende SQL-Abfrage. Sie klassifiziert nur die äußere Payload-Form; `candidate` bedeutet ausdrücklich **nicht**, dass Pflichtfelder, Werte, Referenzen oder Quellen bereits fachlich gültig sind.

Ausführung gegen die Produktivdatenbank am 30.11.2026 ergab:

| Typ | Formklasse | Anzahl |
|---|---|---:|
| `new_event` | `event_object_candidate` | 261 |
| `new_event` | `proposed_value_candidate` | 70 |
| `new_event` | `unsupported_shape` | 3 |
| `new_route` | `proposed_value_candidate` | 449 |
| `new_route` | `route_object_candidate` | 2 |
| `new_route` | `unsupported_shape` | 19 |
| `event_change` | `field_patch_candidate` | 31 |
| `event_change` | `proposed_value_candidate` | 17 |
| `event_change` | `unsupported_shape` | 1 |
| `route_change` | `field_patch_candidate` | 64 |
| `route_change` | `proposed_value_candidate` | 154 |
| `route_change` | `unsupported_shape` | 2 |
| `data_correction` | `field_patch_candidate` | 159 |
| `data_correction` | `proposed_value_candidate` | 18 |

Damit sind 25 Vorschläge bereits auf Ebene der äußeren Form nicht eindeutig dem vorgesehenen Vertrag zuzuordnen (3 neue Events, 19 neue Strecken, 1 Eventänderung und 2 Streckenänderungen). Diese bleiben zwingend in manueller Klärung. Die übrigen 1.225 sind lediglich Form-Kandidaten und benötigen noch die vollständige Feld-, Referenz-, Wertebereichs-, Quellen- und Dublettenprüfung. Die Abfrage hat keinerlei Schreiboperationen ausgeführt.


## Zweite Validierungsstufe: Pflichtfelder und Patch-Ziele

Die Abfrage `scripts/audit-approved-proposal-fields.sql` ergänzt die Formklassifizierung um Pflichtfeld- und Feldnamen-Inventur. Auch diese Prüfung ist read-only und verwendet bewusst den Begriff *Kandidat*, nicht *gültig*.

### Strukturelle Mindestfelder bei neuen Datensätzen

| Typ | Freigegeben | Objektkörper | Mindestfeld-Kandidaten |
|---|---:|---:|---:|
| `new_event` | 334 | 331 | 252 |
| `new_route` | 470 | 451 | 134 |

Der einfache Event-Screen verlangt eine ID, Name, Land, Datum und ein nichtleeres `routes`-Array. Der Routen-Screen verlangt Event-ID, Routen-ID, Name, Distanz, Höhenmeter und Datum. Diese Mindestprüfung validiert noch nicht Datumsformat, Zahlenbereiche, stabile ID-Referenz, Dubletten, URL-Quellen oder die innere Struktur jeder Route.

Bei den 451 Routenobjekten liegen Distanz und Höhenmeter zudem nicht einheitlich als JSON-Zahl vor: `km` ist 364-mal numerisch, `hm` nur 164-mal numerisch; Werte als Strings müssen kontrolliert geparst und auf Plausibilität geprüft werden. Keine implizite Typumwandlung darf unbemerkt Werte verändern.

### Feldänderungen und Zielauflösung

Die Feldnamen-Inventur zeigt, dass eine generische Patch-Funktion nicht sicher wäre. Bei `data_correction` kommen u. a. `gpxMetrics` (93), `maxh` (37), `cutoffCandidate` (16), `raceCostCandidate` (6), `date` (4) und `starttimeCandidate` (3) vor; 9 weitere Einträge verwenden strukturierte Sonderformen ohne `field` und `newValue`. Bei `event_change` dominieren `endDate` (12), `eventPeriod` (11) und `startDate` (9); eine Payload enthält den zusammengesetzten Feldnamen `event.name,eventPeriod`. Bei `route_change` kommen u. a. `date` (29), `registrationStatus` (16), `routeDetails` (16) und `hm` (2) vor; 156 haben kein einzelnes `field`.

Die Zielreferenzen sind bei den Feldänderungen zwar überwiegend vorhanden (Event- und Datenkorrekturen mit Event-ID; Routenänderungen mit Event- und Routen-ID), müssen aber zur Laufzeit gegen den veröffentlichten Katalog aufgelöst werden. Unbekannte oder zusammengesetzte Feldnamen, fehlende Referenzen, Konflikte mit manuell gepflegten Feldern und Sonderformen bleiben in manueller Prüfung. Die Patch-Allowlist wird erst nach Abgleich mit dem tatsächlichen Event-/Routen-Datenvertrag festgelegt.

**Folgerung:** Die strukturelle Mindestfeldprüfung reduziert die Kandidatenzahl deutlich. Für die spätere Veröffentlichung braucht es zusätzlich einen typisierten Normalisierer, Schema- und Referenztests sowie einen Dry-Run, der pro Vorschlag die konkrete Änderung und mögliche Konflikte zeigt. Bis dahin bleibt jeder Vorschlag unveröffentlicht.


## Dritte Validierungsstufe: Abgleich mit dem tatsächlichen Katalog (30.11.2026)

Für den Abgleich wurde der vollständige `const EVENTS=[...]`-Block aus dem Branch-Stand von `index.html` ausgelesen und als JSON-Struktur ausgewertet. Das ist derselbe statische Katalog, den das Frontend derzeit ausliefert.

- Katalogbestand: **335 Events mit stabiler Event-ID und 603 Strecken mit stabiler Strecken-ID**; in beiden Mengen waren die IDs innerhalb des Katalogs eindeutig.
- `data_correction`: Alle 177 Vorschläge besitzen sowohl eine auflösbare Event-ID als auch eine auflösbare Strecken-ID im aktuellen Katalog.
- `event_change`: 44 von 49 Event-Referenzen lösen auf; 5 Event-IDs fehlen im aktuellen Katalog. Diese 5 dürfen nicht automatisch angewendet werden.
- `route_change`: 169 von 220 Strecken-Referenzen lösen auf; 51 Strecken-IDs fehlen. Diese 51 benötigen manuelle Zuordnung oder Korrektur.
- `new_event`: Bei 16 der 334 Vorschläge entspricht die vorgeschlagene Event-ID bereits einer Event-ID im aktuellen Katalog. Das sind mögliche Dubletten bzw. Änderungen an bestehenden Events und keine automatisch anzulegenden neuen Events.
- `new_route`: 468 Vorschläge enthalten eine `routeId`; diese IDs kollidieren nicht mit den aktuell veröffentlichten Strecken-IDs. Die Eltern-Event-Zuordnung ist jedoch nicht einheitlich: teils steht sie in `payload.eventId`, teils in `proposedValue.eventId`. Die Referenz muss deshalb pro Vorschlag aus beiden zulässigen Stellen normalisiert und anschließend gegen den Katalog oder ein im selben Veröffentlichungsbatch neu angelegtes Event geprüft werden. Ein fehlender Treffer im bestehenden Katalog ist bei einer neuen Veranstaltung nicht automatisch ein Fehler, aber ohne auflösbare Eltern-ID ein Blocker.

### Konsequenz für die Veröffentlichung

Der Katalogabgleich ist ein zusätzlicher Dry-Run-Schritt und keine Freigabe zur Übernahme. Die Implementierung muss vor jedem Schreibvorgang:

1. die Event- und Strecken-ID aus dem typisierten Payload-Vertrag normalisieren;
2. bestehende Ziele von neuen Zielen unterscheiden;
3. neue Strecken auf ein vorhandenes Event oder ein im selben atomaren Vorgang neu angelegtes Event beziehen;
4. mögliche Event-Dubletten (hier mindestens 16 ID-Kollisionen) blockieren und als Update-/Duplikatfall prüfen;
5. fehlende Event-/Streckenreferenzen (5 Eventänderungen und 51 Streckenänderungen) in die manuelle Klärung leiten;
6. bei Datenkorrekturen trotz der derzeit vollständigen ID-Auflösung zusätzlich die Feld-Allowlist und Wertebereiche prüfen.

Die Abfrage war ausschließlich lesend. Es wurden weder Vorschläge geändert noch Events oder Strecken veröffentlicht.


## Read-only Dry-Run-Klassifizierer

Unter `scripts/proposal_publication_dry_run.py` liegt ein lokaler, ausschließlich lesender Klassifizierer. Er liest den bestehenden `EVENTS`-Block aus `index.html` und eine separat exportierte JSON-Datei. Er besitzt keine Supabase-Verbindung und keine Schreibfunktion.

### Export und Ausführung

1. Die Abfrage `scripts/export-approved-proposals.sql` im Supabase SQL Editor ausführen und das JSON-Ergebnis als `approved-proposals.json` speichern.
2. Im Repository-Root ausführen:

```bash
python3 scripts/proposal_publication_dry_run.py \
  --catalog index.html \
  --proposals approved-proposals.json \
  --output proposal-dry-run-report.json
```

3. Die Ausgabe enthält pro Vorschlag `valid`, `needs_review` oder `unsupported`, die aufgelösten Ziel-IDs und konkrete Blocker.

`valid` bedeutet ausschließlich, dass die derzeit implementierten Struktur- und Referenzprüfungen bestanden wurden. Es ist **keine Veröffentlichungsfreigabe**. Event-, Routen- und Datenkorrekturen bleiben bis zur Feld-Allowlist bzw. typisierten Merge-Regel auf `needs_review`. Ein neuer Streckenvorschlag darf auf ein bestehendes Event oder ein im selben Export enthaltenes neues Event verweisen. Neue Event-IDs, die bereits im Katalog existieren, werden als Dubletten-/Änderungsfall zurückgestellt.

Die Tests liegen in `scripts/test_proposal_publication_dry_run.py` und werden von der bestehenden Python-Unittest-Suite ausgeführt. Die Prüfung verändert weder Supabase noch `index.html`.
