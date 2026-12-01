# NORTHBOUND – Offener Zugang und Selbstregistrierung

**Ziel:** NORTHBOUND wird nach der privaten Betreiberphase direkt für eine offene Selbstregistrierung vorbereitet. Eine separate Einladungs-, Wartelisten- oder Testphase gibt es ausdrücklich nicht.

**Status:** Vorbereitung für Phase 2, Registrierung bleibt bis zur ausdrücklichen Freigabe geschlossen. Die bestehende App enthält bereits eine sichtbare Aktion „Konto erstellen“ und ruft Supabase `auth.signUp()` auf. Die produktive Supabase-Auth-Konfiguration ist über die verfügbare Projektverbindung nicht auslesbar. Deshalb wird hier weder behauptet, dass neue Registrierungen derzeit serverseitig gesperrt sind, noch wird eine produktive Auth-Einstellung verändert.

## 1. Verbindliches Zugangsmodell

Es gibt genau zwei Betriebszustände:

1. **Privat – aktueller Zustand:** Nur das bestehende Betreiberkonto ist vorgesehen. Neue Registrierungen sind serverseitig gesperrt. Die Oberfläche zeigt keine Selbstregistrierung.
2. **Offen – späterer Zielzustand:** Jede interessierte Person kann sich selbst mit E-Mail-Adresse und Passwort registrieren. Es gibt keine Einladungscodes, Warteliste oder manuelle Freischaltung.

Die Umstellung auf offen erfolgt erst nach Abschluss der Freigabe-Checkliste und ausdrücklicher Freigabe des Betreibers. Sie darf weder bestehende Konten noch vorhandene Planungsdaten verändern.

## 2. Technischer Schalter – zwingend serverseitig

Die maßgebliche Sperre ist Supabase Auth **Allow new users to sign up** (`auth.enable_signup`). Das Ausblenden des Registrierungsbuttons im Browser allein ist keine Sicherheitsmaßnahme: Ein direkter Aufruf des Auth-Endpunkts könnte die UI umgehen.

- **Privat:** `auth.enable_signup = false`. E-Mail-/Passwort-Anmeldung für bereits bestehende Konten bleibt aktiv.
- **Offen nach Freigabe:** `auth.enable_signup = true`, nachdem E-Mail-Bestätigung, CAPTCHA/Anti-Abuse, E-Mail-Zustellung, Redirects, Datenschutzinformationen und Isolationstests geprüft wurden.
- Die E-Mail-Registrierung muss zusätzlich aktiviert bleiben, während anonyme Anmeldungen deaktiviert bleiben.
- Die Oberfläche erhält denselben zentralen Betriebsmodus: Im privaten Modus ist „Konto erstellen“ ausgeblendet und die Registrierungsfunktion verweigert den Aufruf; im offenen Modus erscheint das Formular.
- Der serverseitige Supabase-Schalter bleibt die verbindliche Durchsetzung. Die UI-Einstellung darf ihn niemals ersetzen.
- Kein Service-Role- oder Secret-Key darf im Browser oder Repository hinterlegt werden.

**Wichtig:** Die derzeitige Produktionskonfiguration wurde nicht geändert. Vor einer Aussage „Registrierung ist geschlossen“ muss der Wert im Supabase-Dashboard unter Authentication geprüft werden.

## 3. Registrierung und Anmeldung

Die vorhandene Oberfläche und Supabase-Anbindung enthalten bereits:
- E-Mail-/Passwort-Anmeldung über `signInWithPassword()`.
- Selbstregistrierung über `auth.signUp()`.
- E-Mail-Weiterleitungsziel zur NORTHBOUND-App.
- Wiederherstellung persönlicher Daten nach erfolgreicher Anmeldung.

Für den offenen Zustand ist vorzubereiten und zu prüfen:
- E-Mail-Bestätigung ist in Supabase Auth aktiviert und im realen Ablauf geprüft.
- Registrierungsformular enthält Passwortbestätigung, verständliche Passwortanforderungen und passende Autofill-Angaben.
- Fehlermeldungen verraten nicht, ob eine fremde E-Mail-Adresse bereits registriert ist.
- Bestätigungs-, Wiederholungs- und abgelaufene Links sowie Passwort-Zurücksetzen funktionieren.
- Redirect-Allowlist enthält ausschließlich benötigte produktive und ausdrücklich verwendete Entwicklungsadressen.
- CAPTCHA/Anti-Abuse ist serverseitig in Supabase aktiviert und der Token wird bei `signUp()` mitgesendet.
- Auth-Ratenlimits sind angemessen konfiguriert.
- Der Betreiber behält seine bestehenden Inhaberrechte. Adminrechte dürfen nicht aus frei änderbaren Nutzermetadaten abgeleitet werden.

## 4. Persönliche Daten und Benutzertrennung

Die Datenbankprüfung am 1. Dezember 2026 ergab:
- `public.planner_data`: RLS aktiviert und erzwungen; Lesen, Einfügen, Ändern und Löschen sind auf `auth.uid() = user_id` beschränkt.
- `public.strava_activities`: RLS aktiviert; Lesen ist auf die eigene `user_id` begrenzt.
- `public.strava_race_activity_links`: RLS aktiviert; alle Operationen sind auf die eigene `user_id` begrenzt.
- Der private Dokumentenspeicher `trail-private-documents` begrenzt Lesen, Schreiben, Ändern und Löschen auf den eigenen Benutzerordner.
- Die Inhaber-Prüfverwaltung verwendet eine fest hinterlegte Betreiber-ID und ist nicht für normale Nutzer sichtbar.
- Das Supabase-Projekt enthält derzeit ein Auth-Konto.

Diese Prüfungen sind eine Grundlage, ersetzen aber keine vollständigen Zwei-Konten- und Storage-Isolationstests. Vor der Freigabe müssen zwei getrennte Nutzerkonten verwendet werden, um sicherzustellen, dass Nutzer A weder Daten noch Dateien von Nutzer B lesen, ändern oder löschen kann. Die Inhaberrechte müssen ausschließlich beim bestehenden Betreiberkonto bleiben.

**Offene Registrierung bedeutet ausdrücklich nicht**, dass Laufhistorie, Trainingsdaten, GPS-/GPX-Dateien, private Dokumente oder Strava-Aktivitäten öffentlich werden.

## 5. Sicherheit – vor Freigabe zu erledigen

Der Supabase Security Check vom 1. Dezember 2026 meldet:
- **Warnung:** Schutz vor kompromittierten/leaked Passwörtern ist derzeit deaktiviert. Dieser Schutz muss – sofern im verwendeten Tarif verfügbar – in Supabase Auth aktiviert werden.
- Drei Tabellen haben RLS ohne Client-Policies: `event_push_rate_limits`, `strava_connections` und `strava_oauth_states`. Sie sind derzeit bewusst ohne direkte Client-Policies angelegt. Vor Freigabe muss bestätigt werden, dass sie ausschließlich über die vorgesehenen serverseitigen Funktionen verwendet werden; keine pauschalen Nutzer-Policies hinzufügen.
- CAPTCHA/Anti-Abuse-Konfiguration und produktive E-Mail-Zustellung sind noch nicht verifiziert.

Der Browser darf ausschließlich den Supabase Publishable Key verwenden. Service-Role- oder Secret-Keys bleiben serverseitig.

## 6. Datenschutz und Pflichtinformationen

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

Die vorhandenen Angaben reichen nicht aus, um ohne weitere Prüfung eine vollständige oder rechtlich belastbare Datenschutzerklärung zu behaupten. Dafür werden insbesondere die Angaben des Verantwortlichen und die endgültigen Rechtstexte benötigt. Der nicht-kommerzielle Betrieb hebt Datenschutzpflichten nicht pauschal auf.

## 7. Freigabe-Checkliste für den offenen Start

- [ ] Serverzustand kontrollieren: Registrierung ist bis zur Freigabe tatsächlich deaktiviert.
- [ ] Supabase-E-Mail-Bestätigung aktivieren und mit echter Bestätigungs-E-Mail testen.
- [ ] Schutz vor kompromittierten Passwörtern aktivieren, soweit verfügbar.
- [ ] CAPTCHA/Anti-Abuse und Auth-Limits konfigurieren und testen.
- [ ] Produktive Redirect-URLs kontrollieren.
- [ ] Registrierungsformular mit Passwortbestätigung, Datenschutz-/Nutzungslinks und erforderlichen Zustimmungen fertigstellen.
- [ ] Datenschutzerklärung, Impressum und Nutzungsbedingungen veröffentlichen und verlinken.
- [ ] Datenschutz-/Nutzungsbedingungen-Version und erforderliche Zustimmung nachvollziehbar protokollieren; keine vorangekreuzten Einwilligungen.
- [ ] Zwei-Konten-Tests für Planner, Strava, private Dokumente und Kontowechsel erfolgreich durchführen.
- [ ] Kontolöschung, Datenexport, Passwort-Reset und E-Mail-Verifizierung testen.
- [ ] Alle CI- und Regressionstests erfolgreich abschließen.
- [ ] Erst nach ausdrücklicher Betreiberfreigabe den serverseitigen Signup-Schalter einschalten und die App-Version veröffentlichen.

## 8. Abgrenzung

Dieses Dokument bereitet ausschließlich das Zielbild und den sicheren Umschaltprozess vor. Es ändert keine produktive Supabase-Auth-Einstellung, erstellt keine Konten, verändert keine Datenbankrichtlinie und veröffentlicht keine App-Version. Die konkrete Frontend-Umsetzung wird separat geprüft und in einem eigenen PR vorbereitet. Bestehende Anmelde-, Sitzungswiederherstellungs-, Backup-, Cloud-Sync- und Strava-Abläufe dürfen dabei nicht beeinträchtigt werden.

## 9. Supabase-Dokumentation

Die aktuelle Supabase-Dokumentation bestätigt, dass `auth.enable_signup` neue Registrierungen serverseitig steuert und dass CAPTCHA sowohl in Supabase Auth als auch im Client-Registrierungsaufruf eingerichtet werden muss. Die Auth-Changelog-Prüfung ergab keine für diesen Ablauf relevante neue Breaking Change; der aktuelle Hinweis für Free-Projekte betrifft die Anpassbarkeit von E-Mail-Vorlagen über den Standard-SMTP-Dienst.
