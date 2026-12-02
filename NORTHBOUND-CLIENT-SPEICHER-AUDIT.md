# NORTHBOUND – Client-Speicher- und Drittanbieter-Audit

**Stand:** 1. Dezember 2026  
**Status: Technische Teilprüfung – keine rechtliche Freigabe**

## Geprüfte Dateien

Die Prüfung erfolgte lesend auf dem Entwicklungszweig `feature/northbound-manual-approval-ui`. Die große `index.html` (ca. 1,28 MB) konnte über die verfügbare GitHub-Dateiansicht nicht vollständig ausgelesen werden. Dieses Audit ist deshalb ausdrücklich keine vollständige Code- oder Browserprüfung.

## Festgestellte Speichermechanismen

### 1. Local Storage

In `accommodation-documents.js` werden mindestens folgende Schlüssel direkt in `localStorage` geschrieben bzw. gelesen:

- `trailPrivateBookingDocuments`: lokale Zuordnung privater Buchungsunterlagen zu Event und Aufenthalt, einschließlich Storage-Pfad und Dateimetadaten.
- `trailPrivateBookings`: Buchungsdaten und Aufenthaltsinformationen.

Die Datei versucht beim Lesen zunächst `window.readPrivatePlannerObject(KEY)`, fällt bei Fehlern aber auf `localStorage.getItem(KEY)` zurück. Beim Speichern wird `localStorage.setItem` verwendet und anschließend – sofern verfügbar – `queuePlannerCloudSave()` aufgerufen.

**Folgerung:** Die Datenschutzhinweise dürfen nicht behaupten, dass NORTHBOUND keine lokale Speicherung einsetzt. Es muss noch geprüft werden, welche weiteren Schlüssel in der Hauptanwendung verwendet werden, wie lange sie bestehen bleiben und ob sie sensible oder personenbezogene Daten enthalten.

### 2. Service Worker und Cache Storage

In `sw.js` ist ein Service Worker vorhanden. Er verwendet die Cache-Storage-API:

- App-Shell-Dateien werden bei Installation unter einem versionierten Cache-Namen gespeichert.
- Bei Aktivierung werden ältere Caches mit dem Präfix `trail-event-planner-` gelöscht.
- JavaScript-, CSS-, HTML- und Web-App-Dateien werden für Offline-/Fallback-Verhalten gecacht.
- `event-dates.json` wird separat gecacht.
- Weitere gleich-origin GET-Antworten können ebenfalls im Cache landen.
- Für App-Code wird zunächst mit `cache: 'no-store'` abgerufen und eine erfolgreiche Antwort anschließend in Cache Storage geschrieben.

Der Service Worker behandelt Push-Nachrichten und öffnet bei Klick auf eine Benachrichtigung die hinterlegte URL.

**Folgerung:** Cache Storage ist ein tatsächlicher lokaler Speichermechanismus. Es ist noch zu prüfen, ob darin ausschließlich öffentliche App-Ressourcen und Eventdaten oder auch nutzerbezogene Antworten landen können. Die bisherige Implementierung beschränkt den allgemeinen Cache-Fallback auf gleich-origin GET-Anfragen; eine Laufzeitprüfung der konkreten Requests steht aus.

### 3. Cookies und IndexedDB

In den geprüften Dateien `sw.js`, `accommodation-documents.js`, `community.js`, `startup-splash.js` und `northbound-public-config.js` wurde kein direkter Zugriff auf `document.cookie` oder IndexedDB festgestellt.

Das ist kein Nachweis, dass die gesamte Anwendung oder eingebundene Bibliotheken keine Cookies oder IndexedDB verwenden. Die vollständige Hauptdatei `index.html`, weitere Module und das Verhalten im Browser müssen noch untersucht werden.

## Drittanbieter und externe Ressourcen

### Leaflet über unpkg

`community.js` lädt Leaflet CSS und JavaScript dynamisch von:

- `https://unpkg.com/leaflet@1.9.4/dist/leaflet.css`
- `https://unpkg.com/leaflet@1.9.4/dist/leaflet.js`

Beim Laden dieser Ressourcen wird eine Verbindung zum CDN hergestellt. Der konkrete datenschutzrechtliche Informationsbedarf und die Frage einer lokalen Einbindung sind zu prüfen.

### OpenStreetMap-Kacheln

`community.js` verwendet für Karten die Tile-Adresse:

- `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`

Beim Anzeigen entsprechender Karten werden Kartendaten extern nachgeladen. Die dabei anfallenden Verbindungsdaten sowie die einschlägigen Nutzungs- und Datenschutzhinweise des konkreten Tile-Dienstes müssen in der Datenschutzerklärung berücksichtigt werden.

### Turnstile

`northbound-public-config.js` enthält weiterhin den Platzhalter:

`REPLACE_WITH_TURNSTILE_SITE_KEY`

Eine produktive Turnstile-Konfiguration ist damit anhand dieser Datei nicht nachgewiesen. Turnstile darf in Rechtstexten nicht als aktiv beschrieben werden, bevor Site Key, Secret, Supabase-CAPTCHA-Aktivierung und tatsächlicher Request-Fluss geprüft wurden.

## Vor Veröffentlichung noch erforderlich

1. Vollständige Suche in der Hauptanwendung nach allen Local-Storage-Schlüsseln und deren Inhalten.
2. Prüfen, ob Supabase Auth Sitzungsdaten in Local Storage, Cookies oder einem anderen Speicher ablegt und welche Optionen konfiguriert sind.
3. Im Browser prüfen, welche Requests in Cache Storage landen; nutzerbezogene oder private Antworten dürfen nicht unbeabsichtigt gecacht werden.
4. Cookies, IndexedDB und externe Skripte einschließlich möglicher Drittanbieter-Abhängigkeiten zur Laufzeit prüfen.
5. Karten- und CDN-Aufrufe in den Datenschutzhinweisen korrekt beschreiben und rechtliche Anforderungen an Einwilligung bzw. notwendige Speichertechnologien prüfen.
6. Den tatsächlichen Lösch- und Aufbewahrungsablauf für lokale Daten beim Logout, Kontowechsel und Kontolöschen prüfen.
7. Keine Aussagen zu „cookiefrei“, „trackingfrei“ oder „keine lokale Speicherung“ treffen, solange die Gesamtprüfung nicht abgeschlossen ist.
