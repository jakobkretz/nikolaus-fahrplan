# Nikolaus-Fahrplan

Ein kleiner Routenplaner für Nikolaus-Besuche im Ort: Zweierteams (Nikolaus und Knecht Ruprecht) anlegen, Anmeldungen der Familien eintragen, und die App verteilt die Familien auf die Teams und plant für jedes Team eine Route mit Uhrzeiten.

## So sieht es aus

Alle Bilder zeigen eine Beispiel-Tour mit erfundenen Familien.

**Planung:** Die App verteilt die Familien auf die Teams und zeigt jede Route auf der Karte, mit Uhrzeit für jeden Halt.

![Planung mit Karte und Routen der drei Teams](docs/screenshots/planung.png)

**Anmeldungen:** Familien einzeln eintragen oder als Liste einfügen. Ein Haken zeigt, dass die Adresse auf der Karte gefunden wurde.

![Liste der Anmeldungen und Formular für eine neue Anmeldung](docs/screenshots/anmeldungen.png)

**Teams und Einstellungen:** Besetzung, Startadresse und Startzeit pro Team, dazu Besuchsdauer, Wunschzeiten und Standard-Ort.

![Teams mit Besetzung und Startzeit, daneben die Einstellungen](docs/screenshots/teams.png)

**Ausdruck pro Team:** alle Halte mit Uhrzeit, Hinweisen und einer Abhak-Spalte, dazu QR-Codes, die die Route in Google Maps oder Apple Karten öffnen.

![Gedrucktes Routenblatt für Team 1 mit QR-Codes](docs/screenshots/druck.png)

## Was die App kann

- **Teams:** beliebig viele Teams mit Besetzung, Startadresse und Startzeit (Standard 17:00).
- **Anmeldungen:** Familie, Adresse, Ort, Anzahl Kinder, Wunschzeit, Notiz. Der Ort kann pro Familie angegeben werden (für Touren über mehrere Orte); fehlt er, gilt der Standard-Ort aus den Einstellungen. Einzeln eintragen oder eine Liste aus Excel einfügen (Spalten: Name; Adresse; Kinder; Wunschzeit; Notiz; Ort). Adressen werden über OpenStreetMap gesucht; was nicht gefunden wird, setzt man per Klick auf der Karte.
- **Planung:**
  - Familien in derselben Straße bzw. nah beieinander kommen ins selbe Team und werden direkt nacheinander besucht. Niemand fährt zweimal in dieselbe Straße.
  - Die Teams werden gleichmäßig ausgelastet, wahlweise nach Gesamtzeit, Familien oder Kindern.
  - Wunschzeiten werden berücksichtigt, wo es passt (locker, normal oder streng einstellbar). Möglich sind z. B. `17:30`, `vor 18`, `ab 18:30` oder `17:30-18:30`. Mit dem Haken „Pflicht“ wird eine Zeit verbindlich: das Team wartet notfalls, und wenn sie nicht zu schaffen ist, zeigt die Planung eine Warnung.
  - Familien lassen sich fest einem Team zuordnen.
  - Zeiten pro Halt: Besuchsdauer (Standard 15 Min.) plus Vorbereitung, die mit der Zahl der Kinder wächst (Standard 3 Min. + 1 Min. je Kind). Alles einstellbar.
  - Familien aus dem Vorjahr bekommen möglichst wieder dasselbe Team, damit der Nikolaus jedes Jahr gleich aussieht. Klappt das nicht, wird es deutlich angezeigt.
  - Karte, Uhrzeiten, Familien per Auswahl in ein anderes Team schieben, Kartenpunkte per Ziehen korrigieren.
  - Route fürs Navi als Link für **Google Maps** und **Apple Karten**. Pro Link höchstens 10 Halte, längere Routen werden auf mehrere Links aufgeteilt. Apple Karten braucht für Routen mit mehreren Halten iOS 18.4 oder macOS 15.4.
- **Ausdruck und Export:** pro Team ein Blatt (oder PDF über den Druckdialog) mit allen Namen, Uhrzeiten, Kindern, Namen der Kinder und Hinweisen, einer Abhak-Spalte und QR-Codes, die die Route direkt in Google Maps oder Apple Karten öffnen; Excel-Export (CSV) aller Routen, mit Passwort verschlüsselt.
- **Anmerkungen nach dem Besuch:** pro Familie ein internes Feld (z. B. „Tür nicht geöffnet“), direkt in der Planung eintragbar. Mehrere Handys können gleichzeitig Anmerkungen eintragen. Bei schlechtem Netz schickt die App eine Anmerkung so lange erneut, bis sie angekommen ist (solange die Seite offen bleibt); gespeichert wird dabei nichts auf dem Handy. Ohne Netz ist der Ausdruck die Rückfallebene. In späteren Touren erscheinen frühere Anmerkungen automatisch, wenn dieselbe Familie (Name und Adresse) wieder angemeldet ist: in Anmeldungen, Planung und im Ausdruck. Jede frühere Anmerkung lässt sich dort mit „löschen“ endgültig entfernen.
- **Touren-Archiv:** jede Tour (z. B. „Nikolaus 2027“) wird in einer SQLite-Datenbank gespeichert. Eine neue Tour kann Teams, Einstellungen und Familien der letzten übernehmen. Bearbeiten zwei Leute dieselbe Tour gleichzeitig, wird nichts still überschrieben: die App meldet den Konflikt und lädt den aktuellen Stand.

## Starten mit Docker

Ein Passwort ist Pflicht (mindestens 10 Zeichen). Es steht in der Datei `.env` neben `docker-compose.yml`, die nie committet wird:

```bash
git clone https://github.com/jakobkretz/nikolaus-fahrplan.git
cd nikolaus-fahrplan
echo "APP_PASSWORD=$(openssl rand -base64 18)" > .env
docker compose up -d --build
```

Danach läuft die App auf Port 3000. Benutzername beliebig, Passwort aus `.env`. Die Datenbank liegt im Docker-Volume `nikolaus-data` und bleibt bei Updates erhalten.

Wer die App vorher mit `npm start` betrieben hat und denselben Datenordner samt Zertifikat weiter nutzen will, ergänzt in `.env` (vorher `npm start` beenden, beide gleichzeitig gehen nicht):

```bash
DATA_PATH=./data
TLS_CERT_IN_CONTAINER=/data/tls/cert.pem
TLS_KEY_IN_CONTAINER=/data/tls/key.pem
```

Dann läuft die App unter https://localhost:3000. Stoppen mit `docker compose down`, Logs mit `docker compose logs -f`. Im Netz bitte nur über HTTPS anbieten: entweder hinter einem Reverse Proxy (Caddy, Traefik) oder mit eigenem Zertifikat über `TLS_CERT_IN_CONTAINER` und `TLS_KEY_IN_CONTAINER` (Pfade im Container, z. B. `/data/tls/cert.pem`).

Ohne Compose:

```bash
docker build -t nikolaus-fahrplan .
docker run -d -p 3000:3000 -v nikolaus-data:/data -e APP_PASSWORD=ein-langes-passwort nikolaus-fahrplan
```

Ohne Docker (Node.js 22.13 oder neuer, für den Post-Quanten-Schlüsselaustausch eine Version mit OpenSSL 3.5, z. B. Node.js 24; keine weiteren Pakete nötig). `npm start` liest die Datei `.env`. Für HTTPS auf dem eigenen Rechner ein Zertifikat für `localhost` erzeugen; der Browser warnt beim ersten Aufruf, weil es selbst ausgestellt ist (mit [mkcert](https://github.com/FiloSottile/mkcert) entfällt die Warnung):

```bash
mkdir -p data/tls
openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" -keyout data/tls/key.pem -out data/tls/cert.pem
printf 'APP_PASSWORD=%s\nDATA_DIR=./data\nTLS_CERT=./data/tls/cert.pem\nTLS_KEY=./data/tls/key.pem\n' "$(openssl rand -base64 18)" > .env
npm start
```

Danach läuft die App auf https://localhost:3000.

## Einstellungen (Umgebungsvariablen)

| Variable | Bedeutung | Standard |
|---|---|---|
| `APP_PASSWORD` | Passwort für den Zugang (Benutzername beliebig), mindestens 10 Zeichen. Pflicht, ohne startet die App nicht. Nach 10 falschen Versuchen wird die Adresse 15 Minuten gesperrt. | – |
| `TLS_CERT`, `TLS_KEY` | Zertifikat und Schlüssel (PEM-Dateien). Gesetzt: die App spricht HTTPS, nur TLS 1.3, mit hybridem Post-Quanten-Schlüsselaustausch (X25519MLKEM768, Fallback X25519 und P-256). Leer: HTTP, nur hinter einem Reverse Proxy mit HTTPS verwenden. | leer |
| `TRUST_PROXY` | `1` hinter einem Reverse Proxy: die Sperre nach falschen Passwörtern gilt dann pro Gerät (Adresse aus `X-Forwarded-For`) statt für den Proxy und damit für alle. Nur nutzen, wenn Port 3000 allein für den Proxy erreichbar ist (mit Compose `PUBLISH=127.0.0.1:3000` in `.env`), sonst ließe sich die Adresse fälschen. Ohne Proxy leer lassen. HSTS sendet dann der Proxy, nicht die App. | leer |
| `PUBLISH` | Nur Compose: wo Port 3000 veröffentlicht wird, z. B. `127.0.0.1:3000` hinter einem Reverse Proxy auf demselben Rechner. | `3000` |
| `PORT` | Port des Servers | `3000` |
| `DATA_DIR` | Ordner für die Datenbank | `/data` |
| `NOMINATIM_CONTACT` | E-Mail oder URL, die bei der Adresssuche mitgeschickt wird (wünscht sich OpenStreetMap) | leer |
| `NOMINATIM_URL` | Eigener Nominatim-Server statt des öffentlichen | `https://nominatim.openstreetmap.org` |

## Datenschutz

In der Datenbank stehen Namen und Adressen von Familien mit Kindern. Bitte:

- die App nur über HTTPS anbieten (eigenes Zertifikat oder Reverse Proxy wie Caddy oder Traefik); ein Passwort ist immer gesetzt;
- die App schützt sich zusätzlich im Browser: eine Content-Security-Policy erlaubt nur eigene Skripte und Kartenkacheln von OpenStreetMap, die Seite lässt sich nicht in fremde Seiten einbetten, und Änderungen werden nur angenommen, wenn sie von der App selbst kommen (Schutz davor, dass eine fremde Webseite das im Browser gespeicherte Passwort ausnutzt). Der Docker-Container läuft ohne Zusatzrechte mit schreibgeschütztem System, nur `/data` ist beschreibbar;
- Backups und Excel-Exporte werden im Browser mit einem Passwort verschlüsselt (AES-256-GCM, Schlüssel per PBKDF2 aus dem Passwort). AES mit 256-Bit-Schlüssel gilt auch gegen Quantencomputer als sicher; entscheidend ist ein langes Passwort. Öffnen lassen sie sich nur in der App: Backups unter „Touren“ einspielen, Exporte unter „Planung“ mit „Export öffnen“. Eine entschlüsselte CSV-Datei ist ungeschützt, nach Gebrauch löschen. Ausdrucke und PDFs aus dem Druckdialog sind nicht verschlüsselt;
- für die Familien gibt es eine Vorlage für Anmeldung, Datenschutzhinweis und Einwilligung zum Ausdrucken: [`docs/anmeldung-datenschutz.html`](docs/anmeldung-datenschutz.html) im Browser öffnen, rot markierte Stellen ausfüllen, drucken;
- alte Touren löschen, wenn sie nicht mehr gebraucht werden;
- Anmerkungen nach dem Besuch sind Daten über Personen: nur sachlich und knapp formulieren (z. B. „nicht geöffnet“), keine Wertungen, die man der Familie nicht auch selbst sagen würde. Familien haben nach der DSGVO ein Recht auf Auskunft und Löschung. Berücksichtigt werden nur die letzten fünf Touren mit Anmerkungen; mit „löschen“ wird eine Anmerkung endgültig entfernt.
- Adressen werden zur Suche an OpenStreetMap (Nominatim) geschickt, Namen nicht. Kartenkacheln kommen von tile.openstreetmap.org. Die Navi-Links und QR-Codes übergeben beim Öffnen die Stationen der Route (Koordinaten oder Adressen, keine Namen) an Google Maps bzw. Apple Karten. Schriften und Kartenbibliothek liefert der Container selbst aus, es gehen keine Anfragen an Google. Die Ergebnisse werden lokal zwischengespeichert, damit jede Adresse nur einmal angefragt wird. Wird eine Tour gelöscht, verschwinden auch alle Suchergebnisse, die keine andere Tour mehr braucht.

## Daten sichern

Im Tab **Touren** unter „Backup“ (der Server gibt Backups nur an die App heraus, die sie vor dem Speichern verschlüsselt): „Backup verschlüsselt herunterladen“ speichert alle Touren als eine mit Passwort verschlüsselte Datei (`.enc`), „Backup einspielen“ stellt sie wieder her (ersetzt dabei den aktuellen Stand). Ohne das Passwort lässt sich ein Backup nicht wiederherstellen.

Alternativ ist die ganze Datenbank eine Datei: `nikolaus.db` im Volume. Sichern z. B. mit

```bash
docker cp nikolaus-fahrplan:/data/nikolaus.db ./nikolaus-backup.db   # unverschlüsselt, sicher aufbewahren
```

## Technik

- `server.js`: Node.js-Server ohne Abhängigkeiten, SQLite über das eingebaute `node:sqlite`, Adresssuche über Nominatim mit Cache und höchstens einer Anfrage pro Sekunde.
- `public/index.html`: die komplette Oberfläche in einer Datei; Karte mit [Leaflet](https://leafletjs.com), QR-Codes mit [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (beide unter `public/vendor`).
- `test/server.test.js`: Tests für den Server ohne Abhängigkeiten (`node:test`), mit leerem Testordner, Wegwerf-Passwort und einer Attrappe statt Nominatim. Starten mit `npm test`, dauert wenige Sekunden. Geprüft werden u. a. Passwort und Sperre, Sicherheits-Header und CSP, Schutz gegen fremde Seiten, Konflikte beim Speichern, Anmerkungen, Backup und Wiederherstellung, Löschen samt Adress-Cache und die Übernahme alter Touren.
- Kartendaten © OpenStreetMap-Mitwirkende.

## Lizenz

[PolyForm Noncommercial 1.0.0](LICENSE): Der Code ist öffentlich und darf für nicht-kommerzielle Zwecke frei genutzt, verändert und weitergegeben werden, z. B. privat, von Vereinen, Kirchengemeinden, Schulen oder Gemeinden. Kommerzielle Nutzung, etwa der Verkauf der App oder ein bezahlter Dienst darauf, ist nicht erlaubt. Wer die App kommerziell nutzen möchte, fragt bitte vorher nach.

Weil kommerzielle Nutzung ausgeschlossen ist, ist das eine „Source-available“-Lizenz und keine Open-Source-Lizenz im Sinne der OSI.

Die mitgelieferten Bibliotheken in `public/vendor` behalten ihre eigenen Lizenzen (Leaflet: BSD-2-Clause, qrcode-generator: MIT, Schriften Figtree und Grenze Gotisch: SIL Open Font License).
