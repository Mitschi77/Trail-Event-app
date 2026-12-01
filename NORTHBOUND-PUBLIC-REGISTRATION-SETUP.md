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

- E-Mail-Provider aktiv.
- E-Mail-Signups aktiv.
- **Confirm email eingeschaltet lassen.**
- Kein Auto-Confirm für öffentliche Registrierungen.
- Passwort-Mindestlänge mindestens 12 Zeichen.
- Supabase Leaked Password Protection aktivieren (der aktuelle Security Advisor meldet sie derzeit als deaktiviert).
- CAPTCHA-Schutz aktivieren, sobald Frontend-Sitekey und Secret konfiguriert sind.

Die Freigabe-Edge-Function akzeptiert nur Konten mit bestätigter E-Mail-Adresse und dem serverseitigen Status `pending`.

## 3. SMTP – keine kostenpflichtige Supabase-Planänderung

Das Projekt nutzt den Supabase-Free-Tarif. Der eingebaute Supabase-Maildienst ist für öffentliche Registrierung ungeeignet: Er sendet nur an Organisations-Teamadressen und ist derzeit auf 2 E-Mails pro Stunde begrenzt.

Ein eigener SMTP-Anbieter ist deshalb erforderlich. Eine mögliche kostenfreie Variante ist der Resend-Free-Tarif (laut Anbieter: 3.000 E-Mails pro Monat, maximal 100 pro Tag). Vor Nutzung die aktuellen Limits prüfen und kostenpflichtige Überziehungen deaktiviert lassen.

Einrichtung:
1. Beim SMTP-Anbieter ein Konto anlegen.
2. Die eigene Absenderdomain verifizieren und die verlangten DNS-Einträge (SPF/DKIM, ggf. DMARC) setzen.
3. SMTP-Zugangsdaten im Supabase-Dashboard unter Authentication / SMTP Settings eintragen.
4. Absenderadresse auf eine tatsächlich verifizierte Adresse der Domain setzen.
5. Test-E-Mail an eine externe Adresse senden und Zustellung prüfen.

**Wichtig:** SMTP-Passwort/API-Key ausschließlich direkt in Supabase hinterlegen. Nicht in GitHub, App-Code oder Chat eintragen.

## 4. CAPTCHA / Anti-Abuse

Cloudflare Turnstile bietet einen kostenlosen Tarif und kann unabhängig davon verwendet werden, ob die Domain über Cloudflare proxied wird.

Erforderlich:
1. Turnstile-Widget für die tatsächlich genutzten App-Hostnames erstellen.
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
- [ ] Leaked Password Protection aktiv.
- [ ] Turnstile-Site-Key in `northbound-public-config.js` eingetragen.
- [ ] Turnstile-Secret-Key ausschließlich in Supabase Auth hinterlegt.
- [ ] Turnstile-Widget und serverseitige Prüfung mit absichtlich ungültigem Token getestet.
- [ ] Impressum, Datenschutz und Nutzungsbedingungen verlinkt und geprüft.
- [ ] PRs #476, #477, #478 und #480 geprüft und freigegeben.
- [ ] Migration angewendet und Edge Functions deployed.
- [ ] Registrierungsmodus in der Produktiv-App auf `approval`.
- [ ] Betreiberkonto nach Migration weiterhin `approved`.
- [ ] Betreiber legt ein eigenes Testkonto über die Produktiv-App an.
- [ ] Pending-Zugriff, manuelle Freigabe, Ablehnung und Datentrennung werden getestet.

Keine zusätzlichen Supabase-Branches oder kostenpflichtigen Testumgebungen verwenden. Das erste echte Registrierungskonto wird vom Betreiber selbst in der Produktiv-App angelegt.
