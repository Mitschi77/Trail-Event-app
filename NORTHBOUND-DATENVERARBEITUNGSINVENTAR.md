# NORTHBOUND – internes Datenverarbeitungsinventar

**Stand:** 1. Dezember 2026  
**Zweck:** Technische Bestandsaufnahme als Arbeitsgrundlage für Datenschutzhinweise und Nutzungsbedingungen.  
**Wichtig:** Dieses Dokument ist kein veröffentlichter Rechtstext und ersetzt keine rechtliche Prüfung. Unbestätigte Angaben werden ausdrücklich als offen markiert.

## 1. Verantwortlicher

- Verantwortlicher: Michael Schilder
- Anschrift: Steinstraße 14, 83308 Trostberg, Deutschland
- Kontakt: Northboundendurance@icloud.com
- Gesonderter Datenschutzbeauftragter: vom Betreiber nicht benannt. Ob eine gesetzliche Benennungspflicht besteht, ist anhand der tatsächlichen Betriebsorganisation und Verarbeitung zu prüfen.

## 2. Infrastruktur und Anbieter

| Dienst | Technisch festgestellter Zweck / Status | Noch zu klären |
|---|---|---|
| GitHub Pages | Bereitstellung der statischen Web-App; bestehende App wird über GitHub Pages veröffentlicht | Hosting-/Datenschutzinformationen des Anbieters, Server-/Logdaten und Vertragsgrundlage für den konkreten Account prüfen |
| Checkdomain | Domainregistrierung und DNS-Verwaltung für northbound-endurance.de laut bestehender Einrichtungsdokumentation | Vertragspartner, konkrete Domain-/DNS-Produkte und Auftragsverarbeitungsbedingungen |
| Supabase | Authentifizierung, PostgreSQL-Datenbank, Storage und Edge Functions | Auftragsverarbeitungsvertrag, Unterauftragsverarbeiter, Backup-/Log-Aufbewahrung und konkrete Auth-Einstellungen |
| Supabase-Region | Projektregion live über die Supabase-Projektverwaltung bestätigt: eu-west-1 (Irland) | Region und eventuelle globale Verarbeitung durch Unterauftragsverarbeiter in Anbieterunterlagen abgleichen |
| Strava | OAuth-Verbindung, Aktivitätssynchronisierung und Abruf von Aktivitätsdetails sind in der produktiven Supabase-Umgebung vorhanden | Strava-API-Berechtigungen, Datenschutzhinweise und Löschung/Widerruf vollständig prüfen |
| Garmin Connect | In der App ist Dateiimport (FIT/TCX/GPX) vorhanden; eine direkte Garmin-Connect-API-Anbindung ist nicht nachgewiesen | Keine direkte Garmin-API als aktiv beschreiben, solange sie nicht technisch nachgewiesen ist |
| Brevo | Als geplanter SMTP-Anbieter in der Einrichtungsanleitung dokumentiert; keine aktive Konfiguration nachgewiesen | Brevo-Konto, Vertrags-/AVV-Status, Versanddomain, SMTP-Aktivierung und tatsächliche Versandlogs |
| Cloudflare Turnstile | Frontend-Konfigurationsdatei enthält noch REPLACE_WITH_TURNSTILE_SITE_KEY; kein aktiver Site Key nachgewiesen | Widget, Site Key, Secret und Supabase-CAPTCHA-Aktivierung |
| Leaflet / unpkg | Leaflet-JavaScript wird in der App über unpkg geladen | CDN-Anbieter, Zugriffsdaten und Datenschutzhinweise prüfen |
| OpenStreetMap | Kartenmaterial wird bei Kartenaufruf nachgeladen | Tatsächlicher Tile-Endpunkt, Nutzungsbedingungen und Zugriffsdaten prüfen |

## 3. Datenkategorien in Supabase

Die aktuelle Datenbankstruktur wurde lesend über Supabase geprüft. Die folgenden Tabellen sind vorhanden:

### Authentifizierung und persönliche Planung
- Supabase Auth-Benutzerkonto (insbesondere E-Mail-Adresse und Authentifizierungs-/Sitzungsdaten; Passwortverarbeitung durch Supabase Auth).
- planner_data: benutzerbezogener JSONB-Datensatz für persönliche Planungsdaten.
- event_change_proposals: Vorschläge, deren Ersteller, Inhalte/Payload, Status, Prüfnotizen und Zeitpunkte.

### Strava
- strava_connections: Strava-Athleten-ID, OAuth-Scope, Ablauf-/Verbindungs-/Synchronisationszeitpunkte und verschlüsselte Access-/Refresh-Token samt Initialisierungsvektoren.
- strava_activities: Provider-Aktivitäts-ID, Aktivitätsname, Sportart, Startzeit, Distanz, Bewegungszeit, Gesamtzeit, Höhengewinn und Aktivitätskategorie.
- strava_race_activity_links: Zuordnung importierter Aktivitäten zu Lauf-/Wettkampfdatensätzen.
- strava_oauth_states: gehashter OAuth-State, Benutzerzuordnung, Ablauf- und Verbrauchszeitpunkt.
- Die Synchronisationsfunktion importiert Aktivitätsübersichten und speichert die oben genannten Basisfelder.
- Die Detailfunktion kann auf Abruf zusätzliche Strava-Daten zurückgeben, darunter Beschreibung, Durchschnitts-/Maximalgeschwindigkeit, Herzfrequenz, Leistung, Kalorien, Karten-Polylinien, Start-/Endkoordinaten sowie Streams für GPS-Koordinaten, Höhe, Distanz, Zeit, Herzfrequenz, Kadenz, Watt und geglättete Steigung. Ob und wie die Oberfläche diese Detaildaten lokal weiter speichert, muss noch geprüft werden.
- OAuth-Tokens werden laut Code serverseitig mit AES-GCM verschlüsselt.

### Community
- community_profiles: Anzeigename, Kurzbiografie, Avatar-Pfad und Sichtbarkeit.
- community_trails: Titel, Beschreibung, Sichtbarkeit, Streckenkennzahlen, Region/Land und optionale Startkoordinaten.
- community_trail_assets: Metadaten zu Bildern, GPX-Dateien und Höhenprofilen.
- community_trail_comments, community_trail_reviews, community_trail_favorites: Kommentare, Bewertungen, Favoriten.
- community_reports: Meldungen zu Trails, Assets, Bewertungen, Kommentaren oder Profilen.

### Push-Mitteilungen und private Dateien
- event_push_subscriptions: Push-Endpunkt, Browser-Schlüssel (p256dh/auth), User-Agent und Zeitstempel.
- event_push_rate_limits: technische Versand-/Rate-Limit-Zeitpunkte und Caller-ID.
- Storage-Bucket trail-private-documents: private Buchungs- und E-Mail-Belege.
- Storage-Bucket community-trail-assets: private gespeicherte Community-Dateien (Bilder, GPX und Höhenprofile).

## 4. Lokal gespeicherte Daten / Cookies / Tracking

Noch nicht abschließend verifiziert. Die Datenschutzerklärung darf nicht behaupten, dass keine Cookies oder Trackingtechnologien eingesetzt werden, bevor der vollständige Client-Code und die Browser-Speichermechanismen geprüft wurden.

Zu untersuchen:
- localStorage, sessionStorage und IndexedDB einschließlich Backup-/Sync-Daten;
- Service Worker und Cache Storage;
- notwendige Auth-Sitzungsspeicherung;
- externe Skripte und CDNs (insbesondere Leaflet/unpkg);
- Kartenabrufe an OpenStreetMap bzw. den konkret verwendeten Tile-Anbieter;
- Analyse-, Werbe- oder sonstige Tracking-Skripte;
- Push-Subscription und Browser-/Betriebssystem-Push-Dienste.

## 5. Kontolöschung – technischer Prüfhinweis

Die bisherige Funktion delete-own-account entfernte private Dokumente aus trail-private-documents, berücksichtigte aber nicht vollständig Community-Storage-Dateien und die RESTRICT-Verknüpfung strava_race_activity_links. Außerdem bestehen Referenzen event_change_proposals.decided_by und published_by ohne automatische Löschung.

Eine Korrektur ist in den Draft-PRs #477 und #478 vorbereitet:
- persönliche Dokumente und Community-Dateien entfernen;
- Community-Dateimetadaten entfernen;
- Strava-Wettkampfzuordnungen vor Löschung des Kontos entfernen;
- Prüf-/Veröffentlichungsverweise auf den gelöschten Benutzer anonymisieren;
- Konto erst danach löschen.

Diese Korrektur ist noch nicht produktiv deployed und muss die automatisierten Prüfungen erfolgreich durchlaufen.

## 6. Noch offene Fakten vor Erstellung der finalen Datenschutzhinweise

1. Supabase-Auftragsverarbeitungsvertrag und Unterauftragsverarbeiter prüfen.
2. GitHub Pages-/Checkdomain-Dienst- und Logdaten konkretisieren.
3. Brevo erst nach Kontoanlage und SMTP-Test als tatsächlich eingesetzten E-Mail-Dienst beschreiben.
4. Turnstile erst nach Einrichtung und erfolgreicher Serverprüfung als aktiv beschreiben.
5. Vollständigen Client-Code auf Cookies, Local Storage, IndexedDB, Service Worker, Cache und Tracking prüfen.
6. Strava-Datenfluss einschließlich Detail-Streams, Widerruf und Löschung vollständig prüfen.
7. Kontolöschung einschließlich Storage und abhängiger Tabellen mit Testkonto nachweisen.
8. Für jede Datenkategorie Zweck, Rechtsgrundlage, Empfänger, Speicherfrist und Betroffenenrechte rechtlich abstimmen.

Keine Anbieter-, Regions-, Rechtsgrundlagen-, Einwilligungs- oder Aufbewahrungsangaben erfinden. Keine unfertigen Rechtstexte als vollständig oder geprüft kennzeichnen.
