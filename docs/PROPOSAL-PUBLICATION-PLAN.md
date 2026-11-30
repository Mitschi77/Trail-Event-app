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
