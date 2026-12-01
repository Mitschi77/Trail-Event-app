# NORTHBOUND – Offener Zugang und Selbstregistrierung

**Ziel:** NORTHBOUND soll nach der privaten Betreiberphase direkt einen offenen Registrierungszugang unterstützen. Eine separate Einladungs- oder Testphase ist ausdrücklich nicht vorgesehen.

**Status:** Vorbereitungs- und Prüfstand. Die bestehende App enthält bereits eine sichtbare Aktion „Konto erstellen“ und ruft Supabase `auth.signUp()` auf. Ob die produktive Supabase-Auth-Konfiguration neue Registrierungen tatsächlich zulässt und E-Mail-Bestätigungen erzwingt, ist über die verfügbare Projektverbindung noch nicht auslesbar. Dieses Dokument aktiviert oder verändert keine produktiven Auth-Einstellungen.

## 1. Verbindliches Zugangsmodell

Es gibt nur zwei Betriebszustände:

1. **Privat (jetzt):** Das bestehende Betreiberkonto bleibt erhalten. Neue Nutzer werden noch nicht aktiv auf die App aufmerksam gemacht bzw. die öffentliche Registrierung wird erst nach Abschluss der offenen-Zugang-Prüfung freigegeben.
2. **Offen (Zielzustand):** Jede interessierte Person kann sich selbst mit E-Mail-Adresse und Passwort registrieren. Es gibt keine Einladungscodes, Warteliste oder manuelle Freischaltung.

Die Umstellung auf offen darf weder bestehende Konten noch vorhandene Planungsdaten verändern. Der Betreiber behält seine bestehenden Inhaberrechte.

## 2. Registrierung und Anmeldung

Die vorhandene Oberfläche und Supabase-Anbindung enthalten bereits:
- E-Mail-/Passwort-Anmeldung über `signInWithPassword()`.
- Selbstregistrierung über `auth.signUp()`.
- E-Mail-Weiterleitungsziel zur NORTHBOUND-App.
- Wiederherstellung persönlicher Daten nach erfolgreicher Anmeldung.

Vor dem öffentlichen Einsatz sind folgende Punkte verbindlich abzusichern:
- E-Mail-Bestätigung muss in Supabase Auth aktiviert und im realen Ablauf geprüft sein.
- Registrierungsformular muss Passwortbestätigung, klare Mindestanforderungen und passende Autofill-Angaben für ein neues Passwort anbieten.
- Fehlertexte dürfen nicht verraten, ob eine fremde E-Mail-Adresse bereits registriert ist.
- Bestätigungs-, Wiederholungs- und abgelaufene Links sowie Passwort-Zurücksetzen müssen geprüft werden.
- Die erlaubten Redirect-URLs müssen exakt auf die produktive NORTHBOUND-Adresse begrenzt sein.
- Schutz gegen automatisierte Registrierungen (CAPTCHA/Anti-Abuse und Auth-Limits) muss vor öffentlicher Bewerbung eingerichtet und getestet werden.
- Der Betreiber darf niemals über frei änderbare Nutzermetadaten Adminrechte erhalten oder verlieren.

## 3. Persönliche Daten und Benutzertrennung

Die aktuelle Datenbankprüfung am 1. Dezember 2026 ergab:
- `public.planner_data`: RLS aktiviert und erzwungen; Lesen, Einfügen, Ändern und Löschen sind auf `auth.uid() = user_id` beschränkt.
- `public.strava_activities`: RLS aktiviert; Lesen ist auf die eigene `user_id` begrenzt.
- `public.strava_race_activity_links`: RLS aktiviert; alle Operationen sind auf die eigene `user_id` begrenzt.
- Der private Dokumentenspeicher `trail-private-documents` begrenzt Lesen, Schreiben, Ändern und Löschen auf den eigenen Benutzerordner.
- Die Inhaber-Prüfverwaltung verwendet eine fest hinterlegte Betreiber-ID und ist nicht für normale Nutzer sichtbar.
- Das Supabase-Projekt enthält derzeit ein Auth-Konto.

Diese Prüfungen sind eine gute Grundlage, ersetzen aber keine vollständigen Zwei-Konten- und Storage-Isolationstests. Vor der Freigabe müssen zwei getrennte Nutzerkonten verwendet werden, um sicherzustellen, dass Nutzer A weder Daten noch Dateien von Nutzer B lesen, ändern oder löschen kann. Öffentliche Community-Inhalte bleiben davon getrennt und dürfen nur nach den dafür vorgesehenen Sichtbarkeitsregeln erscheinen.

**Öffentliche Registrierung bedeutet ausdrücklich nicht**, dass Laufhistorie, Trainingsdaten, GPS-/GPX-Dateien, private Dokumente oder Strava-Aktivitäten öffentlich werden.

## 4. Sicherheit – vor Freigabe zu erledigen

Der Supabase Security Check vom 1. Dezember 2026 meldet:
- **Warnung:** Schutz vor kompromittierten/leaked Passwörtern ist derzeit deaktiviert. Dieser Schutz muss in Supabase Auth aktiviert werden.
- Drei Tabellen haben RLS ohne Client-Policies: `event_push_rate_limits`, `strava_connections` und `strava_oauth_states`. Sie sind derzeit bewusst ohne direkte Client-Policies angelegt. Vor Freigabe muss bestätigt werden, dass sie ausschließlich über die vorgesehenen serverseitigen Funktionen verwendet werden; keine pauschalen Nutzer-Policies hinzufügen.
- CAPTCHA/Anti-Abuse-Konfiguration und produktive E-Mail-Zustellung sind noch nicht verifiziert.

Der Browser darf ausschließlich den Supabase Publishable Key verwenden. Service-Role- oder Secret-Keys bleiben serverseitig.

## 5. Datenschutz und Pflichtinformationen

Im Repository und in der aktuellen `index.html` wurden keine verlinkte Datenschutzerklärung und kein Impressum gefunden. Für einen offenen Zugang müssen diese Inhalte vorab erstellt, veröffentlicht und mit der tatsächlichen Datenverarbeitung abgeglichen werden.

Die Datenschutzhinweise müssen insbesondere abdecken:
- Verantwortlicher und Kontakt, Zwecke und Rechtsgrundlagen.
- Supabase-Hosting in der Projektregion `eu-west-1`, Auftragsverarbeitung und Empfänger.
- Authentifizierung, E-Mail-Bestätigung, Logs und Speicherdauer.
- Lokale Speicherung, Cloud-Synchronisierung und Sicherungen.
- Laufhistorie, GPX/FIT/TCX, GPS- und gegebenenfalls Herzfrequenz-/Trainingsdaten.
- Aktive Strava-Integration und serverseitige Tokenverarbeitung.
- Private Dokumente, Kontolöschung, Datenexport und Betroffenenrechte.
- Service Worker, Local Storage und sonstige technische Speicherungen.

Die vorhandenen Angaben reichen nicht aus, um ohne weitere Prüfung eine vollständige oder rechtlich belastbare Datenschutzerklärung zu behaupten. Rechtstexte müssen mit den tatsächlichen Prozessen vervollständigt und vor dem offenen Start rechtlich geprüft werden. Der nicht-kommerzielle Betrieb hebt Datenschutzpflichten nicht pauschal auf.

## 6. Freigabe-Checkliste

- [ ] Supabase-E-Mail-Bestätigung aktivieren und mit echter Bestätigungs-E-Mail testen.
- [ ] Schutz vor kompromittierten Passwörtern aktivieren.
- [ ] CAPTCHA/Anti-Abuse und Auth-Limits konfigurieren.
- [ ] Produktive Redirect-URLs kontrollieren.
- [ ] Registrierung um Passwortbestätigung und erforderliche Pflichtinformationen ergänzen.
- [ ] Datenschutzerklärung, Impressum und Nutzungsbedingungen veröffentlichen und verlinken.
- [ ] Datenschutz-/Nutzungsbedingungen-Version und erforderliche Zustimmung nachvollziehbar protokollieren; keine vorangekreuzten Einwilligungen.
- [ ] Zwei-Konten-Tests für Planner, Strava, private Dokumente und Kontowechsel erfolgreich durchführen.
- [ ] Kontolöschung, Datenexport, Passwort-Reset und E-Mail-Verifizierung testen.
- [ ] Alle CI- und Regressionstests erfolgreich abschließen.

Die App wird erst nach Abschluss dieser Punkte und ausdrücklicher Release-Freigabe öffentlich für Selbstregistrierung geöffnet. Es gibt keine separate Einladungsphase.

## 7. Abgrenzung

Dieses Dokument aktualisiert das vereinbarte Zielbild. Es ändert keine produktive Supabase-Auth-Einstellung, erstellt keine Konten, verändert keine Datenbankrichtlinie und veröffentlicht keine App-Version. Die konkrete technische Umsetzung wird separat geprüft und in einem eigenen PR vorbereitet.
