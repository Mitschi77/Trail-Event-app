# NORTHBOUND – Datenschutzhinweise (Arbeitsentwurf)

**Status: NICHT VERÖFFENTLICHEN – Angaben und Rechtsgrundlagen noch zu prüfen**  
**Stand:** 1. Dezember 2026  
**Verantwortlicher laut Betreiberangaben:** Michael Schilder, Steinstraße 14, 83308 Trostberg, Deutschland  
**Kontakt:** Northboundendurance@icloud.com

Dieser Entwurf ist eine Arbeitsgrundlage. Er darf erst nach Prüfung der offenen Punkte am Ende als Datenschutzerklärung veröffentlicht werden. Insbesondere Anbieter-Verträge, Drittlandübermittlungen, lokale Speichermechanismen, Speicherfristen und Rechtsgrundlagen sind noch nicht vollständig verifiziert.

## 1. Verantwortlicher

Verantwortlich für die Verarbeitung personenbezogener Daten im Zusammenhang mit NORTHBOUND ist:

Michael Schilder  
Steinstraße 14  
83308 Trostberg  
Deutschland

E-Mail: [Northboundendurance@icloud.com](mailto:Northboundendurance@icloud.com)

Ein Datenschutzbeauftragter wurde vom Betreiber nicht gesondert benannt. Ob eine gesetzliche Benennungspflicht besteht, ist vor Veröffentlichung anhand der tatsächlichen Verarbeitung und Organisation zu prüfen.

## 2. Welche Daten verarbeitet NORTHBOUND?

Je nach Nutzung können folgende Daten verarbeitet werden:

### 2.1 Konto und Anmeldung
- E-Mail-Adresse und Authentifizierungsdaten;
- Bestätigungs-, Wiederherstellungs- und Sitzungsinformationen;
- Status eines Zugangsantrags (z. B. ausstehend, freigegeben oder abgelehnt);
- Zeitpunkte und technische Informationen zur Anmeldung und Kontoverwaltung.

Passwörter werden über Supabase Auth verarbeitet und nicht von NORTHBOUND im Klartext in der eigenen Anwendungsdatenbank gespeichert.

### 2.2 Persönliche Laufplanung und Laufhistorie
- geplante Veranstaltungen und Strecken;
- persönliche Planungsnotizen, Ziele und Prioritäten;
- Laufdaten, Ergebnisse und Bewertungen;
- importierte Aktivitätsdateien (z. B. GPX, FIT oder TCX);
- je nach importierter Datei GPS-Positionen, Höhenwerte, Zeit- und Leistungsdaten.

### 2.3 Strava-Verbindung
Wenn du Strava freiwillig verbindest, kann NORTHBOUND über die Strava-Schnittstelle insbesondere folgende Informationen verarbeiten:
- Strava-Konto-/Athletenkennung und erteilte Berechtigungen;
- Aktivitätsnamen, Sportarten, Startzeitpunkte, Distanzen, Bewegungs- und Gesamtzeiten sowie Höhengewinn;
- bei Abruf von Aktivitätsdetails weitere Werte wie Geschwindigkeit, Herzfrequenz, Leistung, Kalorien, Karten-/Routeninformationen, Start-/Endkoordinaten und Datenreihen zu GPS, Höhe, Zeit, Herzfrequenz, Kadenz, Watt oder Steigung.

Die tatsächlich abgerufenen Detaildaten und deren weitere Speicherung müssen vor Veröffentlichung anhand des vollständigen Datenflusses geprüft werden. Strava-Zugriffstoken werden laut implementiertem Servercode verschlüsselt gespeichert. Du kannst die Verbindung in NORTHBOUND trennen; zusätzlich ist ein Widerruf in deinem Strava-Konto möglich. Die genaue Wirkung des Widerrufs auf bereits importierte Daten ist noch festzulegen und zu dokumentieren.

### 2.4 Community-Funktionen
Wenn du Community-Funktionen nutzt, können verarbeitet werden:
- Profilname, Kurzbeschreibung und Avatar;
- veröffentlichte oder private Trail-Beschreibungen und Streckeninformationen;
- optionale Startkoordinaten und Regionen;
- Bilder, GPX-Dateien und Höhenprofile;
- Favoriten, Bewertungen, Kommentare und Meldungen.

Die Sichtbarkeit richtet sich nach den jeweiligen Einstellungen und dem aktuellen Funktionsumfang. Private Inhalte dürfen nicht ohne deine entsprechende Freigabe öffentlich angezeigt werden.

### 2.5 Buchungs- und private Dokumente
Wenn du Buchungsbestätigungen oder E-Mail-Belege in NORTHBOUND speicherst, werden die hochgeladenen Dateien und ihre Metadaten in einem privaten Speicherbereich abgelegt. Solche Dokumente können selbst personenbezogene Daten und Angaben zu Reise- oder Aufenthaltsbuchungen enthalten.

### 2.6 Push-Mitteilungen
Wenn du Push-Mitteilungen aktivierst, können technische Push-Endpunktdaten und die zugehörigen Browser-Schlüssel sowie Geräte-/Browserinformationen verarbeitet werden, um Mitteilungen zuzustellen.

## 3. Zwecke der Verarbeitung

Die Daten werden – abhängig von der tatsächlich genutzten Funktion – insbesondere zu folgenden Zwecken verarbeitet:
- Einrichtung und Sicherung deines Nutzerkontos;
- Prüfung und manuelle Freigabe von Zugangsanträgen;
- Bereitstellung persönlicher Laufplanung, Laufhistorie und Synchronisierung;
- Import und Darstellung von Trainings- und Streckendaten;
- Bereitstellung freiwilliger Strava- und Community-Funktionen;
- Speicherung von Buchungsunterlagen, die du selbst hochlädst;
- Versand von Push-Mitteilungen, sofern du diese aktivierst;
- Schutz vor Missbrauch, Fehleranalyse und Sicherstellung des sicheren Betriebs.

## 4. Rechtsgrundlagen

**Vor Veröffentlichung rechtlich zu vervollständigen.** Die konkrete Rechtsgrundlage hängt vom jeweiligen Zweck und der tatsächlichen Ausgestaltung ab. In Betracht kommen insbesondere:
- Art. 6 Abs. 1 lit. b DSGVO für Verarbeitungen, die zur Bereitstellung ausdrücklich angeforderter Konten- und App-Funktionen erforderlich sind;
- Art. 6 Abs. 1 lit. a DSGVO, soweit eine wirksame Einwilligung für optionale Funktionen oder Datenverarbeitungen eingeholt wird;
- Art. 6 Abs. 1 lit. f DSGVO für erforderliche Sicherheits-, Missbrauchsabwehr- und Betriebsinteressen, nach dokumentierter Interessenabwägung;
- bei Daten, die Gesundheitsdaten im Sinne von Art. 9 DSGVO darstellen können, zusätzlich eine einschlägige Ausnahme nach Art. 9 Abs. 2 DSGVO, sofern solche Daten tatsächlich verarbeitet werden.

Diese Aufzählung ist keine abschließende Festlegung. Vor dem Livegang müssen Rechtsgrundlagen für jede Datenkategorie und Funktion einzeln geprüft werden. Eine bloße Nutzung der App darf nicht als pauschale Einwilligung in optionale Datenverarbeitungen behandelt werden.

## 5. Empfänger und eingesetzte Dienste

### 5.1 Supabase
NORTHBOUND verwendet Supabase für Authentifizierung, Datenbank, Dateispeicher und serverseitige Funktionen. Die aktuell geprüfte Projektregion ist EU West (Irland, eu-west-1).

Vor Veröffentlichung sind der Auftragsverarbeitungsvertrag, die Unterauftragsverarbeiter, mögliche Drittlandverarbeitungen, Supportzugriffe und Speicher-/Backupfristen anhand der für das Projekt geltenden Vertragsunterlagen zu ergänzen.

### 5.2 GitHub Pages und Checkdomain
Die Web-App wird über GitHub Pages bereitgestellt. Die Domain northbound-endurance.de und deren DNS-Konfiguration werden über Checkdomain verwaltet.

Vor Veröffentlichung sind die jeweils tatsächlich genutzten Produkte, Logdaten, Anbieterrollen, Vertragsgrundlagen und möglichen Drittlandübermittlungen zu prüfen. Die reine EU-Region der Datenbank bedeutet nicht automatisch, dass sämtliche Verarbeitungsvorgänge aller Anbieter ausschließlich in der EU stattfinden.

### 5.3 Strava
Bei freiwilliger Verbindung werden Daten über die Strava-API abgerufen. Dabei gelten zusätzlich die Datenschutzinformationen und Bedingungen von Strava. Die konkreten Berechtigungen und die in der App angezeigten Datenkategorien sind vor Veröffentlichung abzugleichen.

### 5.4 Karten und externe Bibliotheken
Die App lädt die Kartenbibliothek Leaflet derzeit über das CDN unpkg. Kartendaten werden bei Kartenaufruf von einem OpenStreetMap-Dienst bzw. dem im Client konfigurierten Kartenkachel-Anbieter geladen.

Der genaue Kachel-Endpunkt, dessen Betreiber, übermittelte Verbindungsdaten und die anwendbaren Nutzungs-/Datenschutzhinweise müssen vor Veröffentlichung technisch verifiziert werden.

### 5.5 Noch nicht als aktiv bestätigt
- Brevo ist als möglicher SMTP-Anbieter dokumentiert, aber die aktive Konfiguration ist nicht nachgewiesen.
- Cloudflare Turnstile ist vorbereitet, aber ein echter Site Key und die serverseitige Aktivierung sind noch nicht nachgewiesen.
- Eine direkte Garmin-Connect-API-Anbindung ist nicht nachgewiesen; aktuell ist Dateiimport vorgesehen.

Diese Dienste dürfen in der endgültigen Erklärung nur dann als tatsächlich eingesetzte Empfänger/Verarbeiter genannt werden, wenn sie produktiv aktiviert wurden.

## 6. Drittlandübermittlungen

Ob personenbezogene Daten in Staaten außerhalb der EU/des EWR übermittelt oder dort zugänglich werden können, muss für jeden eingesetzten Anbieter anhand der tatsächlichen Verträge, Unterauftragsverarbeiter und Support-/Telemetrieprozesse geprüft werden.

Vor Veröffentlichung sind gegebenenfalls Angemessenheitsbeschlüsse, Standardvertragsklauseln und ergänzende Schutzmaßnahmen zu benennen. Eine Aussage „alle Daten bleiben in der EU“ darf ohne entsprechenden Nachweis nicht verwendet werden.

## 7. Speicherdauer

Die konkreten Speicherfristen sind noch festzulegen und anhand der tatsächlichen Systemkonfiguration zu prüfen.

Zu definieren sind insbesondere:
- Kontodaten und Zugangsanträge;
- persönliche Planungs- und Laufhistoriedaten;
- Strava-Aktivitäten, Detaildaten und OAuth-Token;
- Community-Profile, Beiträge, Kommentare und Meldungen;
- private Buchungs- und E-Mail-Belege;
- Push-Endpunkte;
- Server-, Sicherheits- und Fehlerprotokolle;
- Backups und technisch bedingte Restkopien.

Daten sollen nur so lange gespeichert werden, wie sie für den jeweiligen Zweck erforderlich sind oder gesetzliche Pflichten eine längere Aufbewahrung verlangen. Für jede Kategorie ist eine konkrete Frist oder ein nachvollziehbares Löschkriterium festzulegen.

## 8. Kontolöschung und Datenexport

NORTHBOUND sieht eine Funktion zur Löschung des Nutzerkontos vor. Die Löschfunktion wird technisch weiter geprüft. Sie soll private Dokumente, Community-Dateien, zugehörige Metadaten, Strava-Wettkampfzuordnungen und persönliche Kontodaten erfassen.

Die Korrektur der Kontolöschung befindet sich derzeit in nicht veröffentlichten Entwicklungs-PRs. Bis die Funktion in der Produktivumgebung bereitgestellt und mit Testkonten nachgewiesen wurde, darf die Erklärung keine vollständig verifizierte sofortige Löschung sämtlicher Sicherungs- und Restkopien versprechen.

Ein Verfahren zur Bereitstellung eines vollständigen Datenexports ist vor Veröffentlichung ebenfalls zu prüfen und zu beschreiben.

## 9. Cookies, lokale Speicherung und ähnliche Technologien

NORTHBOUND verwendet für den Betrieb der App notwendigerweise lokale Browser-/Gerätespeichermechanismen. Welche Schlüssel, Datenbanken, Cache- und Service-Worker-Daten im jeweiligen Release tatsächlich eingesetzt werden, ist noch vollständig zu inventarisieren.

Vor Veröffentlichung ist insbesondere zu prüfen:
- localStorage und sessionStorage;
- IndexedDB und Cache Storage;
- Service Worker und Offline-Funktionen;
- Authentifizierungs- und Sitzungsspeicherung;
- Push-Mitteilungen;
- externe Skripte und Kartenabrufe;
- Analyse-, Werbe- oder Tracking-Technologien.

Erst nach dieser Prüfung kann entschieden werden, ob ein Einwilligungsdialog erforderlich ist und welche Speicher-/Zugriffsvorgänge unter § 25 TDDDG fallen. Es darf nicht pauschal behauptet werden, dass NORTHBOUND keine Cookies oder vergleichbaren Technologien einsetzt.

## 10. Deine Rechte

Nach Maßgabe der gesetzlichen Voraussetzungen hast du insbesondere Rechte auf:
- Auskunft über die verarbeiteten personenbezogenen Daten;
- Berichtigung unrichtiger Daten;
- Löschung und Einschränkung der Verarbeitung;
- Datenübertragbarkeit;
- Widerspruch gegen bestimmte Verarbeitungen;
- Widerruf einer Einwilligung mit Wirkung für die Zukunft;
- Beschwerde bei einer zuständigen Datenschutzaufsichtsbehörde.

Zur Ausübung deiner Rechte kannst du dich an die oben genannte Kontaktadresse wenden. Die Identität kann, soweit erforderlich und verhältnismäßig, geprüft werden.

## 11. Sicherheit

NORTHBOUND verwendet technische und organisatorische Schutzmaßnahmen, die dem jeweiligen Risiko angepasst werden sollen. Nach dem geprüften Implementierungsstand werden Strava-OAuth-Token serverseitig verschlüsselt gespeichert. Persönliche Datenbereiche werden über benutzerbezogene Datenbank- und Storage-Regeln geschützt; die Zugangssperre für nicht freigegebene Konten wird in Entwicklungs-PRs umgesetzt und getestet.

Die konkrete Beschreibung der produktiven Sicherheitsmaßnahmen ist vor Veröffentlichung mit dem tatsächlich ausgerollten Stand abzugleichen. Es wird keine absolute Sicherheit versprochen.

## 12. Änderungen dieser Datenschutzhinweise

Die Datenschutzhinweise müssen aktualisiert werden, wenn sich Datenverarbeitungen, Anbieter, Integrationen, Rechtsgrundlagen oder Speicherfristen wesentlich ändern. Das Aktualisierungsdatum ist bei jeder veröffentlichten Fassung anzugeben.

---

## Interne Freigabe-Checkliste – vor Veröffentlichung vollständig abarbeiten

- [ ] Verantwortlicher, Anschrift und E-Mail-Adresse nochmals bestätigen.
- [ ] Prüfen, ob eine Datenschutzbeauftragtenpflicht besteht.
- [ ] Supabase-AVV, Unterauftragsverarbeiter, Drittlandzugriffe und Backupfristen dokumentieren.
- [ ] GitHub Pages und Checkdomain als Anbieter/Empfänger anhand der tatsächlichen Verträge prüfen.
- [ ] Strava-Scopes, Detailabrufe, Datenhaltung, Widerruf und Löschung vollständig verifizieren.
- [ ] Garmin-Direktanbindung nicht als aktiv darstellen, solange nicht implementiert.
- [ ] Exakten Kartenkachel-Anbieter und Leaflet-CDN-Datenfluss feststellen.
- [ ] Brevo erst nach erfolgreicher SMTP-Einrichtung aufnehmen.
- [ ] Turnstile erst nach erfolgreicher Aktivierung aufnehmen.
- [ ] Cookies, Local Storage, IndexedDB, Service Worker, Cache und Tracking vollständig prüfen.
- [ ] Speicherfristen und Löschroutinen pro Datenkategorie festlegen.
- [ ] Kontolöschung und Datenexport in der Produktivumgebung mit separaten Testkonten nachweisen.
- [ ] Rechtsgrundlagen einschließlich möglicher besonderer Kategorien personenbezogener Daten prüfen.
- [ ] Datenschutzhinweise mit dem tatsächlichen Release abgleichen und rechtlich prüfen lassen.
- [ ] Erst danach eine öffentliche HTML-Fassung erstellen und in der App verlinken.
