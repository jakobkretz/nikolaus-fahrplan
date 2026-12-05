# Nikolaus-Fahrplan

Ein kleiner Routenplaner für Nikolaus-Besuche im Ort: Zweierteams (Nikolaus und Knecht Ruprecht) anlegen, Anmeldungen der Familien eintragen, und die App verteilt die Familien auf die Teams und plant für jedes Team eine Route mit Uhrzeiten.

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
- **Ausdruck und Export:** pro Team ein Blatt (oder PDF über den Druckdialog) mit allen Namen, Uhrzeiten, Kindern, Namen der Kinder und Hinweisen, einer Abhak-Spalte und QR-Codes, die die Route direkt in Google Maps oder Apple Karten öffnen; Excel-Export (CSV) aller Routen.
- **Anmerkungen nach dem Besuch:** pro Familie ein internes Feld (z. B. „Tür nicht geöffnet“), direkt in der Planung eintragbar. Mehrere Handys können gleichzeitig Anmerkungen eintragen. In späteren Touren erscheinen frühere Anmerkungen automatisch, wenn dieselbe Familie (Name und Adresse) wieder angemeldet ist: in Anmeldungen, Planung und im Ausdruck. Jede frühere Anmerkung lässt sich dort mit „löschen“ endgültig entfernen.
- **Touren-Archiv:** jede Tour (z. B. „Nikolaus 2027“) wird in einer SQLite-Datenbank gespeichert. Eine neue Tour kann Teams, Einstellungen und Familien der letzten übernehmen. Bearbeiten zwei Leute dieselbe Tour gleichzeitig, wird nichts still überschrieben: die App meldet den Konflikt und lädt den aktuellen Stand.

## Starten mit Docker

```bash
git clone https://github.com/jakobkretz/nikolaus-fahrplan.git
cd nikolaus-fahrplan
docker compose up -d --build
```

Danach läuft die App auf http://localhost:3000. Die Datenbank liegt im Docker-Volume `nikolaus-data` und bleibt bei Updates erhalten.

Ohne Compose:

```bash
docker build -t nikolaus-fahrplan .
docker run -d -p 3000:3000 -v nikolaus-data:/data -e APP_PASSWORD=geheim nikolaus-fahrplan
```

Ohne Docker (Node.js 22.13 oder neuer, keine weiteren Pakete nötig):

```bash
npm start
```

## Einstellungen (Umgebungsvariablen)

| Variable | Bedeutung | Standard |
|---|---|---|
| `APP_PASSWORD` | Passwort für den Zugang (Benutzername beliebig). Leer = kein Passwort. | leer |
| `PORT` | Port des Servers | `3000` |
| `DATA_DIR` | Ordner für die Datenbank | `/data` |
| `NOMINATIM_CONTACT` | E-Mail oder URL, die bei der Adresssuche mitgeschickt wird (wünscht sich OpenStreetMap) | leer |
| `NOMINATIM_URL` | Eigener Nominatim-Server statt des öffentlichen | `https://nominatim.openstreetmap.org` |

## Datenschutz

In der Datenbank stehen Namen und Adressen von Familien mit Kindern. Bitte:

- immer ein `APP_PASSWORD` setzen, wenn die App aus dem Internet erreichbar ist, und sie nur über HTTPS anbieten (z. B. hinter einem Reverse Proxy wie Caddy oder Traefik);
- alte Touren löschen, wenn sie nicht mehr gebraucht werden;
- Anmerkungen nach dem Besuch sind Daten über Personen: nur sachlich und knapp formulieren (z. B. „nicht geöffnet“), keine Wertungen, die man der Familie nicht auch selbst sagen würde. Familien haben nach der DSGVO ein Recht auf Auskunft und Löschung. Berücksichtigt werden nur die letzten fünf Touren mit Anmerkungen; mit „löschen“ wird eine Anmerkung endgültig entfernt.
- Adressen werden zur Suche an OpenStreetMap (Nominatim) geschickt, Namen nicht. Kartenkacheln kommen von tile.openstreetmap.org. Schriften und Kartenbibliothek liefert der Container selbst aus, es gehen keine Anfragen an Google. Die Ergebnisse werden lokal zwischengespeichert, damit jede Adresse nur einmal angefragt wird.

## Daten sichern

Am einfachsten im Tab **Touren** unter „Backup“: „Backup herunterladen“ speichert alle Touren als eine Datei, „Backup einspielen“ stellt sie wieder her (ersetzt dabei den aktuellen Stand).

Alternativ ist die ganze Datenbank eine Datei: `nikolaus.db` im Volume. Sichern z. B. mit

```bash
docker cp nikolaus-fahrplan:/data/nikolaus.db ./nikolaus-backup.db
```

## Technik

- `server.js`: Node.js-Server ohne Abhängigkeiten, SQLite über das eingebaute `node:sqlite`, Adresssuche über Nominatim mit Cache und höchstens einer Anfrage pro Sekunde.
- `public/index.html`: die komplette Oberfläche in einer Datei; Karte mit [Leaflet](https://leafletjs.com), QR-Codes mit [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (beide unter `public/vendor`).
- Kartendaten © OpenStreetMap-Mitwirkende.

## Lizenz

MIT
