# NORTHBOUND – Vorbereitung öffentlicher Registrierung

**Ziel:** Öffentliche Kontoanträge ermöglichen, ohne neuen Konten automatisch Zugriff auf persönliche App-Daten zu geben. Neue Konten bleiben bis zur manuellen Freigabe durch den Betreiber im Status `pending`.

## 1. Verbindlicher Ablauf

1. Besucher öffnet die öffentliche App und registriert sich mit E-Mail-Adresse und Passwort.
2. CAPTCHA/Anti-Abuse wird serverseitig geprüft.
3. Supabase bestätigt die E-Mail-Adresse.
4. Ein Datenbank-Trigger setzt das neue Konto auf `northbound_access=pending`.
5. Die App zeigt „Freischaltung ausstehend“; persönliche Planner-, Storage- und Strava-Daten bleiben gesperrt.
6. Der Betreiber prüft den Antrag und schaltet das Konto manuell frei oder lehnt es ab.
7. Erst nach Freigabe kann sich der Nutzer anmelden und eigene Daten laden.

## 2. Supabase Auth

Vor der öffentlichen Aktivierung im bestehenden Projekt `oycfmdovrnvhcwxmpanl` prüfen:

- Site URL auf `https://northbound-endurance.de/` setzen.
- Redirect-Allowlist um `https://northbound-endurance.de/**` ergänzen; den bisherigen GitHub-Pages-Pfad nur behalten, solange er weiterhin als App-Einstieg genutzt wird.

- E-Mail-Provider aktiv.
- E-Mail-Signups aktiv.
- **Confirm email eingeschaltet lassen.**
- Kein Auto-Confirm für öffentliche Registrierungen.
- Passwort-Mindestlänge mindestens 12 Zeichen.
- Die Supabase-Warnung „Leaked Password Protection Disabled“ ist vom Betreiber mangels Pro-Tarif bewusst akzeptiert. Sie wird dokumentiert, ist aber kein Release-Blocker.
- CAPTCHA-Schutz aktivieren, sobald Frontend-Sitekey und Secret konfiguriert sind.

Die Freigabe-Edge-Function akzeptiert nur Konten mit bestätigter E-Mail-Adresse und dem serverseitigen Status `pending`.

## 3. SMTP – keine kostenpflichtige Supabase-Planänderung

Das Projekt nutzt den Supabase-Free-Tarif. Der eingebaute Supabase-Maildienst ist für öffentliche Registrierung ungeeignet: Er sendet nur an Organisations-Teamadressen und ist derzeit auf 2 E-Mails pro Stunde begrenzt.

Ein eigener SMTP-Anbieter ist deshalb erforderlich. Für NORTHBOUND ist **Brevo Free** die passendere kostenfreie Variante: aktuell 300 E-Mails pro Tag. Brevo gibt an, Daten in EU-Rechenzentren (u. a. Frankreich, Deutschland und Belgien) zu speichern. Das ist gegenüber Resend vorzuziehen, dessen Daten laut Anbieter in den USA gespeichert werden. Kostenpflichtige Upgrades oder Zusatzpakete werden nicht aktiviert.

Einrichtung:
1. Ein kostenloses Brevo-Konto anlegen und unter **Einstellungen → SMTP & API → SMTP** die SMTP-Zugangsdaten abrufen.
2. Als separate Versanddomain möglichst `mail.northbound-endurance.de` anlegen und in Brevo authentifizieren. So bleiben bestehende MX-Einträge der Hauptdomain unangetastet.
3. Bei Checkdomain anmelden → **Domains → northbound-endurance.de → Konfiguration → Checkdomain Nameserver → DNS-Einträge / Profi-Einstellungen**. Nur die von Brevo konkret angezeigten SPF-/DKIM-Einträge für `mail.northbound-endurance.de` ergänzen. Keine vorhandenen MX-Einträge der Hauptdomain löschen oder ersetzen; bei bereits vorhandenem SPF-Eintrag keinen zweiten SPF-TXT-Eintrag anlegen. Den bestehenden Mail-Empfang nicht umstellen.
4. In Supabase unter Authentication / SMTP Settings eintragen: Host `smtp-relay.brevo.com`, Port `587`, SMTP-Login aus Brevo, SMTP-Key als Passwort, TLS. Nicht das Brevo-Kontopasswort oder den API-Key verwenden.
5. Absenderadresse auf eine tatsächlich verifizierte Adresse der Versanddomain setzen, z. B. `noreply@mail.northbound-endurance.de`.
6. Test-E-Mail an eine externe Adresse senden und Zustellung prüfen. Das Free-Paket ist auf 300 E-Mails pro Tag begrenzt.

**Wichtig:** SMTP-Passwort/API-Key ausschließlich direkt in Supabase hinterlegen. Nicht in GitHub, App-Code oder Chat eintragen.

## 4. CAPTCHA / Anti-Abuse

Cloudflare Turnstile bietet einen kostenlosen Tarif und kann unabhängig davon verwendet werden, ob die Domain über Cloudflare proxied wird.

Erforderlich:
1. Ein Turnstile-Widget im Managed-Modus für diese Hostnames erstellen: `northbound-endurance.de` und `mitschi77.github.io`. Der Eintrag der Hauptdomain deckt auch deren Subdomains wie `www.northbound-endurance.de` ab.
2. Sitekey für die Browser-Oberfläche und Secret Key für die serverseitige Prüfung aufbewahren.
3. Turnstile in Supabase Auth als CAPTCHA-Anbieter konfigurieren.
4. Den öffentlichen Site Key in `northbound-public-config.js` bei `NORTHBOUND_TURNSTILE_SITE_KEY` eintragen. Der Site Key darf öffentlich sein.
5. Das Registrierungsformular lädt Turnstile, zeigt die Challenge und übergibt das Token an Supabase Auth `signUp({ options: { captchaToken } })`.
6. Den Secret Key ausschließlich in Supabase Auth / CAPTCHA Settings hinterlegen.
7. Mit einem echten Signup sicherstellen, dass fehlende, abgelaufene und ungültige Tokens serverseitig abgelehnt werden.

Der Secret Key darf niemals im Browser oder Repository landen. Nur ein sichtbares Widget ohne serverseitige Token-Prüfung schützt nicht.

## 5. Datenschutz und Rechtstexte

Vor dem öffentlichen Sammeln von E-Mail-Adressen müssen mindestens folgende Seiten erreichbar und mit der Registrierungsoberfläche verlinkt sein:

- Impressum mit korrektem Betreiber und Kontaktangaben.
- Datenschutzhinweise, die die tatsächliche Verarbeitung durch Supabase, Auth-E-Mails, Strava, Cloud-Synchronisierung, lokale Speicherung und Lauf-/GPS-Daten beschreiben.
- Nutzungsbedingungen, falls für das Angebot vorgesehen.

Verantwortlicher, Anschrift/Kontakt, Rechtsgrundlagen und Aufbewahrungsfristen dürfen nicht erfunden werden. Diese Angaben muss der Betreiber bestätigen; Rechtstexte müssen vor Veröffentlichung auf die tatsächliche Implementierung abgestimmt sein.

## 6. Produktiv-Release-Checkliste

- [ ] SMTP für externe Empfänger eingerichtet und getestet.
- [ ] E-Mail-Bestätigung aktiv.
- [x] Leaked Password Protection: bekannte Einschränkung bewusst akzeptiert; kein Release-Blocker.
- [ ] Turnstile-Site-Key in `northbound-public-config.js` eingetragen.
- [ ] Turnstile-Secret-Key ausschließlich in Supabase Auth hinterlegt.
- [ ] Turnstile-Widget und serverseitige Prüfung mit absichtlich ungültigem Token getestet.
- [ ] Impressum, Datenschutz und Nutzungsbedingungen verlinkt und geprüft.
- [ ] PRs #476, #477 und #478 geprüft und freigegeben.
- [ ] Migration angewendet und Edge Functions deployed.
- [ ] Registrierungsmodus in der Produktiv-App auf `approval`.
- [ ] Betreiberkonto nach Migration weiterhin `approved`.
- [ ] Betreiber legt ein eigenes Testkonto über die Produktiv-App an.
- [ ] Pending-Zugriff, manuelle Freigabe, Ablehnung und Datentrennung werden getestet.

Keine zusätzlichen Supabase-Branches oder kostenpflichtigen Testumgebungen verwenden. Das erste echte Registrierungskonto wird vom Betreiber selbst in der Produktiv-App angelegt.
