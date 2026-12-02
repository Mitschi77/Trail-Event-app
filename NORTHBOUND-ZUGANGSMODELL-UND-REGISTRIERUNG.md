# NORTHBOUND – Zugangsmodell, Einladungen und offener Zugang

**Status:** Architektur- und Umsetzungsdokumentation; keine Änderung an produktiven Auth-Einstellungen, Datenbanktabellen oder Nutzerkonten.  
**Ziel:** NORTHBOUND soll zunächst privat betrieben werden, eingeladene Tester unterstützen und später ohne grundlegenden Umbau einen offenen Registrierungszugang erhalten.

## 1. Verbindliches Zielbild

NORTHBOUND unterstützt drei Betriebsphasen innerhalb derselben App und desselben Supabase-Projekts:

1. **Privater Einzelbetrieb:** Der Betreiber nutzt NORTHBOUND allein.
2. **Geschlossene Testphase:** Der Betreiber lädt ausgewählte Personen ein. Jeder Tester erhält ein eigenes Supabase-Auth-Konto und sieht ausschließlich seine eigenen privaten Planungs-, Lauf- und Kontodaten.
3. **Offener Zugang:** Interessierte können sich selbst registrieren. Bestehende Konten und Daten bleiben erhalten; ein Wechsel des Zugangsmodus darf keine Nutzerdaten migrieren oder löschen.

Der offene Zugang wird als vorgesehener Produktmodus bereits in Architektur, Oberfläche und Dokumentation berücksichtigt. Er wird nicht versehentlich durch einen Code- oder Datenbank-Deploy aktiviert. Die tatsächliche Freischaltung erfolgt später bewusst und nach Sicherheits-, Datenschutz- und Funktionstests.

## 2. Zugangsmodi

| Modus | Registrierung | Zugang |
|---|---|---|
| Privat | Betreiberkonto bereits vorhanden; keine öffentliche Neuregistrierung | Betreiber |
| Einladung | Nur Personen mit gültiger Einladung | Eingeladene E-Mail-Adresse |
| Offen mit Betreiberfreigabe | Selbstregistrierung für alle Interessierten | Erst nach E-Mail-Bestätigung **und manueller Freigabe durch den Betreiber** |

Der aktive Modus muss zentral und eindeutig konfiguriert sein. Die App darf keine widersprüchliche Registrierung anbieten, wenn Supabase Auth die Registrierung serverseitig nicht zulässt.

## 3. Registrierung und Einladung

### Offene Registrierung (spätere Freischaltung)

- Registrierungsformular mit E-Mail-Adresse und Passwort sowie Passwortbestätigung.
- Verständliche Hinweise zu Passwortanforderungen und E-Mail-Bestätigung.
- Bestätigung der E-Mail-Adresse ist zwingend.
- Jedes neu registrierte Konto erhält serverseitig den Status `pending`.
- Der neue Nutzer sieht ausschließlich den Hinweis „Freischaltung ausstehend“ und erhält vor der Betreiberfreigabe keinen Zugriff auf persönliche App-Daten, Storage oder Strava-Funktionen.
- Nur der Betreiber kann ein Konto nach bestätigter E-Mail manuell freischalten oder ablehnen.
- Eine Freischaltung wird serverseitig protokolliert; frei änderbare User-Metadaten dürfen den Status nicht setzen.
- Links zu Datenschutz, Impressum und Nutzungsbedingungen vor dem Absenden.
- Erfassung der jeweils gültigen Datenschutz-/Nutzungsbedingungen-Version und des Zeitpunkts einer erforderlichen Zustimmung; keine vorangekreuzten Einwilligungen.
- Keine unnötigen Pflichtangaben wie Wohnadresse, Geburtsdatum oder Telefonnummer.
- Sichere Fehlermeldungen, die keine Auskunft darüber geben, ob eine fremde E-Mail-Adresse bereits registriert ist.
- Schutz gegen automatisierte Registrierungen (z. B. CAPTCHA/Anti-Abuse-Schutz und angemessene Auth-Limits), bevor offener Zugang aktiviert wird.

### Einladungen (geschlossene Testphase)

- Einladungen werden ausschließlich durch den Betreiber bzw. eine serverseitig autorisierte Admin-Rolle erstellt.
- Einladung ist an eine konkrete E-Mail-Adresse gebunden, zeitlich begrenzt und nur einmal verwendbar.
- Widerruf und Ablauf einer Einladung sind möglich.
- Einladungs- und Adminrechte werden niemals aus frei änderbaren User-Metadaten abgeleitet. Autorisierung erfolgt serverseitig bzw. über vertrauenswürdige App-Metadaten.
- Einladungstoken und Admin-Secrets dürfen nicht im Browser, in GitHub oder in öffentlichen Logs landen.

### Gemeinsame Kontoregeln

- Anmeldung, Abmeldung, Passwort-Wiederherstellung und E-Mail-Verifizierung werden über Supabase Auth abgewickelt.
- Kein Passwort wird von NORTHBOUND selbst gespeichert oder per Supportformular abgefragt.
- Kontolöschung und Datenexport werden als Nutzerrechte und Produktfunktionen berücksichtigt.
- Ein Moduswechsel darf bestehende Sessions nicht unkontrolliert erweitern und keine privaten lokalen Daten einem anderen Konto zuordnen.

## 4. Datentrennung und Sicherheit

- Bestehende persönliche Daten in `planner_data` bleiben pro `auth.uid()` getrennt.
- Bestehende Strava-Aktivitäten und Race-Verknüpfungen bleiben dem jeweiligen Eigentümerkonto zugeordnet.
- RLS-Policies werden für jeden neu hinzukommenden Datenbereich separat geprüft und getestet.
- Öffentliche Registrierung bedeutet **nicht**, dass persönliche Daten, Laufhistorien, GPX-Dateien, GPS-Tracks oder Gesundheits-/Trainingswerte öffentlich werden.
- Community-Inhalte erhalten später eigene Sichtbarkeitsregeln; private Inhalte sind standardmäßig privat.
- Der öffentliche Client verwendet ausschließlich den Publishable Key. Service-Role-/Secret-Keys bleiben ausschließlich serverseitig.
- Adminrechte werden nicht über `user_metadata` oder vom Nutzer editierbare Profildaten vergeben.

## 5. Datenschutz und rechtliche Vorbereitung

Vor der Einladung weiterer Tester müssen die Datenschutzhinweise die tatsächlichen Verarbeitungen für weitere Nutzer beschreiben. Vor offenem Zugang sind zusätzlich insbesondere zu prüfen:

- Verantwortlicher und Kontaktangaben sowie die rechtliche Einordnung des Angebots.
- Zwecke, Rechtsgrundlagen, Empfänger/Auftragsverarbeiter und Speicherdauern.
- Supabase als Hosting-/Datenbankdienst und die tatsächliche Region/Vertragskonfiguration.
- Authentifizierungs-, Protokollierungs- und E-Mail-Verifizierungsdaten.
- Lokale Speicherung, Cloud-Synchronisierung und Backup-Verhalten.
- Importierte GPX-/FIT-/TCX-Daten sowie mögliche GPS-, Herzfrequenz- und Trainingsdaten.
- Aktive Integrationen wie Strava; geplante Integrationen dürfen nicht als bereits aktiv dargestellt werden.
- Betroffenenrechte, Kontolöschung, Datenexport und Kontaktweg.
- Cookie-/Local-Storage- und Service-Worker-Verhalten.
- Aufbewahrung und Zugriff auf Supportanfragen.

Rechtstexte sind anhand des tatsächlich implementierten Systems zu erstellen und vor einer öffentlichen Freigabe rechtlich prüfen zu lassen. Ein privater oder nicht-kommerzieller Betrieb hebt Datenschutzpflichten nicht pauschal auf.

## 6. Oberfläche und Nutzerführung

Die Authentifizierungsoberfläche muss die drei Modi verständlich abbilden:

- Privat: Anmeldeoberfläche für den Betreiber, keine irreführende öffentliche Registrierung.
- Einladung: Hinweis „Zugang nur mit persönlicher Einladung“ und klarer Ablauf für eingeladene Personen.
- Offen: sichtbare Aktion „Konto erstellen“ neben „Anmelden“, Passwort-Wiederherstellung und Datenschutz-/Impressumslinks.

Der aktive Modus wird aus einer kontrollierten Konfiguration abgeleitet und muss mit den Supabase-Auth-Einstellungen übereinstimmen. Der Moduswechsel wird nicht allein durch einen clientseitigen Schalter abgesichert.

## 7. Freigabe- und Testplan

Vor Freischaltung der Einladungsphase:
- Einladung nur für autorisierte Betreiberrolle testen.
- Abgelaufene, widerrufene und bereits verwendete Einladungen testen.
- Fremde E-Mail-Adresse darf eine Einladung nicht übernehmen.
- Zwei Testkonten dürfen weder Planner-Daten noch Aktivitäten oder private Dateien des jeweils anderen lesen oder ändern.

Vor Freischaltung des offenen Zugangs:
- Signup mit gültiger und ungültiger E-Mail-Adresse testen.
- Pending-Konto darf vor Freigabe weder Planner-Daten noch Strava-Daten oder private Dateien lesen/schreiben.
- Betreiberfreigabe nur nach bestätigter E-Mail testen; nach Freigabe darf das Testkonto ausschließlich eigene Daten sehen.
- Ablehnung muss den Zugriff dauerhaft verhindern.
- E-Mail-Bestätigung, erneuter Versand und abgelaufene Links testen.
- Passwort-Wiederherstellung und Session-Wiederherstellung auf iPhone, iPad und Web testen.
- Rate-Limits und Anti-Abuse-Schutz testen.
- RLS-/Storage-Tests mit anonymem Zugriff, Nutzer A, Nutzer B und Betreiberrolle ausführen.
- Kontolöschung, Datenexport und Widerruf verbundener Integrationen testen.
- Datenschutzhinweise und Pflichtinformationen prüfen.
- CI, Regressionstests und Sicherheitsreview erfolgreich abschließen.

Die tatsächliche Freischaltung des offenen Zugangs erfolgt als separater, ausdrücklich freizugebender Release-Schritt. Keine produktive Auth-Konfiguration wird durch diese Dokumentation geändert.

## 8. Umsetzungsschritte

1. Bestehende Login-/Registrierungslogik und Supabase-Auth-Einstellungen vollständig erfassen.
2. Zentrale Zugangsmodus-Konfiguration und passende UI-Zustände in der bestehenden NORTHBOUND-App ergänzen.
3. Serverseitig abgesicherten Einladungsablauf für die geschlossene Testphase ergänzen.
4. Offene Selbstregistrierung in derselben Oberfläche vollständig implementieren; neue Konten starten immer im Status `pending`.
5. Serverseitige Betreiberfreigabe und RLS-/Storage-Sperren für nicht freigegebene Konten bereitstellen.
6. SMTP für externe E-Mail-Adressen sowie CAPTCHA/Anti-Abuse konfigurieren; E-Mail-Bestätigung bleibt aktiv.
7. Tests für Auth, RLS, Storage, Datenlöschung und Gerätewechsel ergänzen.
8. Datenschutz- und Rechtstexte anhand der realen Implementierung vervollständigen.
9. Erst nach ausdrücklicher Freigabe den öffentlichen Registrierungsantrag produktiv aktivieren; persönliche App-Daten bleiben bis zur manuellen Freigabe gesperrt.

## 9. Abgrenzung dieses Dokumentationsschritts

Dieses Dokument ändert keine Supabase-Auth-Einstellung, erstellt keine Einladungs- oder Nutzerkonten, führt keine Datenbankmigration aus und schaltet keine öffentliche Registrierung frei. Die konkrete Implementierung und produktive Aktivierung erfolgen in getrennten, prüfbaren Schritten.
