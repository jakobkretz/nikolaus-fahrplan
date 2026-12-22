# Nikolaus-Fahrplan

[![CI](https://github.com/jakobkretz/nikolaus-fahrplan/actions/workflows/ci.yml/badge.svg)](https://github.com/jakobkretz/nikolaus-fahrplan/actions/workflows/ci.yml)

Ein kleiner Routenplaner für Nikolaus-Besuche im Ort. Man legt Zweierteams (Nikolaus und Knecht Ruprecht) an und trägt die Anmeldungen der Familien ein. Die App verteilt die Familien auf die Teams und plant für jedes Team eine Route mit Uhrzeiten, zum Ausdrucken und fürs Navi.

Gedacht für Pfarreien, Vereine und Nachbarschaften, die jedes Jahr ein paar Dutzend Familien besuchen. Die App läuft auf einem eigenen Rechner oder Server, ist mit einem Passwort geschützt und braucht kein Konto bei irgendeinem Dienst.

**Inhalt:** [So sieht es aus](#so-sieht-es-aus) · [So läuft der Abend](#so-läuft-der-abend) · [Was die App kann](#was-die-app-kann) · [Datenschutz](#datenschutz) · [Daten sichern](#daten-sichern) · [Installation](#installation) · [Einstellungen](#einstellungen-umgebungsvariablen) · [Update](#update) · [Wenn etwas nicht klappt](#wenn-etwas-nicht-klappt) · [Technik und Tests](#technik-und-tests) · [Lizenz](#lizenz)

## So sieht es aus

Alle Bilder zeigen eine Beispiel-Tour in Idstein (Taunus): echte Karte und Straßen, aber erfundene Familien. Sie erscheinen hell oder dunkel, passend zu deiner Einstellung auf GitHub.

**Planung:** Die App verteilt die Familien auf die Teams und zeigt jede Route auf der Karte, mit Uhrzeit für jeden Halt. Die Übersicht oben zeigt den ganzen Abend als Zeitleiste: ein Block pro Besuch, dazwischen die Fahrt. Pfeile zeigen die Fahrtrichtung, das dunkle Feld mit „S“ ist der Startpunkt. Eine Straße, die hin und zurück gefahren wird, zeigt zwei Spuren. Rot umrandete Blöcke in der Zeitleiste verfehlen ihre Wunschzeit; ein Klick auf einen Block oder Kartenpunkt springt zur Familie.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/planung-dunkel.png"><img alt="Planung mit Karte und Routen der drei Teams" src="docs/screenshots/planung.png"></picture>

**Routen entlang der Straßen:** Mit dem Umschalter „Straßen“ folgen die Linien den echten Straßen, und die Fahrzeiten im Zeitplan kommen aus der Straßenroute. Fahren zwei Teams dieselbe Straße, liegen ihre Linien nebeneinander. Standard ist die Luftlinie.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/planung-strassen-dunkel.png"><img alt="Planung mit Routen entlang der Straßen und Umschalter Luftlinie/Straßen" src="docs/screenshots/planung-strassen.png"></picture>

**Anmeldungen:** Familien einzeln eintragen oder als Liste einfügen. Ein Haken zeigt, dass die Adresse auf der Karte gefunden wurde.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/anmeldungen-dunkel.png"><img alt="Liste der Anmeldungen und Formular für eine neue Anmeldung" src="docs/screenshots/anmeldungen.png"></picture>

**Teams und Einstellungen:** Besetzung, Startadresse und Startzeit pro Team, dazu Besuchsdauer, Wunschzeiten und Standard-Ort.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/teams-dunkel.png"><img alt="Teams mit Besetzung und Startzeit, daneben die Einstellungen" src="docs/screenshots/teams.png"></picture>

**Ausdruck pro Team** (A4 hoch, auch in Schwarz-Weiß gut lesbar, links Platz zum Abheften): alle Halte mit großer Uhrzeit, Hinweisen, Notizzeile und Kästchen zum Abhaken, dazu QR-Codes, die die Route in Google Maps oder Apple Karten öffnen.

![Gedrucktes Routenblatt für Team 1 mit QR-Codes](docs/screenshots/druck.png)

**Dunkles Design:** Es folgt der Einstellung am Gerät. Im Dorf wird es dann Nacht, und die Laterne leuchtet.

![Kopf der App im dunklen Design: Pixel-Dorf bei Nacht mit leuchtender Laterne](docs/screenshots/dunkel.png)

## So läuft der Abend

1. **Anmeldungen sammeln.** Die Familien füllen den Zettel aus der [Vorlage](docs/anmeldung-datenschutz.html) aus (Anmeldung, Datenschutzhinweis, Einwilligung).
2. **Teams anlegen** (Tab „Teams“): Name, Besetzung, Startadresse, Startzeit. Ein Klick auf den farbigen Kreis ändert die Teamfarbe für Karte und Zeitplan. Rechts die Einstellungen, vor allem der **Standard-Ort**, z. B. „12345 Musterdorf“.
3. **Familien eintragen** (Tab „Anmeldungen“): einzeln oder als Liste aus Excel einfügen. Beim ersten Start sind Beispielfamilien aus einem erfundenen Musterdorf drin. Sie verschwinden mit der ersten eigenen Anmeldung oder mit „Beispiel löschen und leer anfangen“.
4. **Planen** (Tab „Planung“): „Routen neu planen“. Danach lassen sich Familien mit „Team ändern“ in ein anderes Team schieben und Kartenpunkte per Ziehen korrigieren.
5. **Drucken:** „Alle Routen drucken“ (am Handy unter „Drucken, Export“) gibt jedem Team ein Blatt mit QR-Codes fürs Navi. Der Ausdruck ist auch die Rückfallebene, wenn unterwegs kein Netz da ist.
6. **Am Abend:** Die Teams öffnen die Route per QR-Code in Google Maps oder Apple Karten. Oben in der Planung lässt sich ein Team auswählen, dann zeigt das Gerät nur dessen Route und den nächsten Halt mit „Navi starten“ und „Erledigt“. Die Häkchen gelten nur auf diesem Gerät. Wer will, trägt nach jedem Besuch über „Anmerkung“ eine kurze Notiz ein (z. B. „nicht angetroffen“), auch auf dem Handy.
7. **Danach:** Backup ziehen und die Tour löschen, wenn die Löschfrist aus dem Datenschutzhinweis erreicht ist. Fürs nächste Jahr eine neue Tour anlegen, die Teams und Einstellungen übernimmt.

## Was die App kann

- **Teams:** beliebig viele Teams mit Besetzung, Startadresse und Startzeit (Standard 17:00).
- **Anmeldungen:**
  - Familie, Adresse, Ort, Anzahl Kinder, Wunschzeit, Namen der Kinder und Hinweise.
  - Der Ort kann pro Familie angegeben werden, für Touren über mehrere Orte. Fehlt er, gilt der Standard-Ort aus den Einstellungen.
  - Einzeln eintragen oder eine Liste aus Excel einfügen. Spalten in dieser Reihenfolge: Name; Adresse; Kinder; Wunschzeit; Notiz; Ort. Eine Kopfzeile mit Spaltennamen (z. B. „Familie; Adresse; Kinder“) wird erkannt, die Reihenfolge ist dann egal.
  - Adressen werden über OpenStreetMap gesucht. Was nicht gefunden wird, setzt man per Klick auf der Karte.
- **Planung:**
  - Familien in derselben Straße bzw. nah beieinander kommen ins selbe Team und werden direkt nacheinander besucht. Niemand fährt zweimal in dieselbe Straße.
  - Die Teams werden gleichmäßig ausgelastet, wahlweise nach Gesamtzeit, Familien oder Kindern.
  - Wunschzeiten werden berücksichtigt, wo es passt (locker, normal oder streng einstellbar). Möglich sind z. B. `17:30`, `vor 18`, `ab 18:30` oder `17:30-18:30`. Mit dem Haken „Pflicht“ wird eine Zeit verbindlich: Das Team wartet notfalls. Ist die Zeit nicht zu schaffen, zeigt die Planung eine Warnung.
  - Familien lassen sich fest einem Team zuordnen.
  - Zeit pro Halt: Besuchsdauer (Standard 15 Min.) plus Vorbereitung, die mit der Zahl der Kinder wächst (Standard 3 Min. + 1 Min. je Kind). Alles einstellbar.
  - Familien aus dem Vorjahr bekommen möglichst wieder dasselbe Team, damit der Nikolaus jedes Jahr gleich aussieht. Klappt das nicht, zeigt die App es deutlich an.
  - Linien auf der Karte wahlweise als **Luftlinie** (Standard) oder entlang der **Straßen**. Mit „Straßen“ kommen auch die Fahrzeiten der fertigen Route aus der Straßenroute (Zeitplan, Ausdruck, Export); die Verteilung auf die Teams und die Reihenfolge rechnet weiter mit der Schätzung über das Fahrtempo. Liegt ein Haus an einer Gasse ohne Autozufahrt, endet die Linie an der nächsten Straße und eine gepunktete Linie zeigt die letzten Meter. Ist der Routing-Dienst nicht erreichbar, zeigt die Karte gestrichelt die Luftlinie und geschätzte Zeiten.
  - Route fürs Navi als Link für **Google Maps** und **Apple Karten**. Pro Link höchstens 10 Halte, längere Routen werden auf mehrere Links aufgeteilt. Apple Karten braucht für Routen mit mehreren Halten iOS 18.4 oder macOS 15.4.
- **Ausdruck und Export:**
  - Pro Team ein Blatt (oder PDF über den Druckdialog) mit allen Namen, Uhrzeiten, Kindern, Namen der Kinder und Hinweisen, einer Abhak-Spalte und QR-Codes, die die Route direkt in Google Maps oder Apple Karten öffnen.
  - Excel-Export (CSV) aller Routen, mit Passwort verschlüsselt. Öffnen lässt er sich in der App unter „Planung“ mit „Export öffnen“.
- **Anmerkungen nach dem Besuch:**
  - Pro Familie ein internes Feld (z. B. „Tür nicht geöffnet“), direkt in der Planung eintragbar. Mehrere Handys können gleichzeitig Anmerkungen eintragen.
  - Bei schlechtem Netz schickt die App eine Anmerkung so lange erneut, bis sie angekommen ist, solange die Seite offen bleibt. Auf dem Handy wird dabei nichts gespeichert.
  - In späteren Touren erscheinen frühere Anmerkungen automatisch, wenn dieselbe Familie (Name und Adresse) wieder angemeldet ist: in Anmeldungen, Planung und im Ausdruck. Berücksichtigt werden die letzten fünf Touren mit Anmerkungen. Jede frühere Anmerkung lässt sich dort mit „löschen“ endgültig entfernen.
- **Touren-Archiv:**
  - Jede Tour (z. B. „Nikolaus 2027“) wird in einer SQLite-Datenbank gespeichert.
  - Eine neue Tour übernimmt auf Wunsch Teams und Einstellungen (voreingestellt) sowie Familien (nicht voreingestellt) aus der gerade geöffneten Tour.
  - Bearbeiten zwei Leute dieselbe Tour gleichzeitig, wird nichts still überschrieben. Die App meldet den Konflikt und bietet „Aktuellen Stand laden“ an. Die eigenen, noch nicht gespeicherten Änderungen gehen dabei verloren und müssen neu eingetragen werden.
- **Bedienung:** am Handy und am Rechner, hell und dunkel, auch mit der Tastatur. Die Routenliste enthält alles, was die Karte zeigt.
- **Weihnachtlich:** Im Kopf stehen Nikolaus und Knecht Ruprecht in einem verschneiten Pixel-Dorf, bei hellem Design am Tag, bei dunklem in der Nacht. Dann leuchten mehr Fenster, Straßenlampen, der Christbaum und Ruprechts Laterne. Im Dezember leuchtet jede Nacht ein Fenster mehr, wie im Adventskalender; tagsüber sind nur wenige an. Die Kirchturmuhr zeigt immer die aktuelle Uhrzeit, und die beiden hinterlassen Fußspuren im Schnee, die langsam verblassen. Mäntel, Bärte und Laterne bewegen sich im Wind, und beim Gehen schwingt der freie Arm vom Nikolaus mit. „Bild anhalten“ stoppt die Bewegung. Dazu gibt es ein paar versteckte Überraschungen (Tipp: dreimal auf den Titel klicken). Wer am Gerät „Bewegung reduzieren“ eingestellt hat, sieht keine Animationen.

## Datenschutz

In der App stehen Namen und Adressen von Familien mit Kindern. Deshalb:

- **Was gespeichert wird:** Name, Adresse, Ort, Zahl und Namen der Kinder, Wunschzeit, Hinweise, Anmerkungen nach dem Besuch und die Team-Zuordnung des Vorjahres. Alles liegt in einer Datenbankdatei auf dem eigenen Server. Die Datei selbst ist nicht verschlüsselt; Server und Datenordner gehören deshalb in vertrauenswürdige Hände.
- **Wer zugreifen kann:** nur wer das Passwort kennt. Nach 10 falschen Versuchen wird die Adresse 15 Minuten gesperrt. Im Netz die App nur über HTTPS anbieten (siehe [Installation](#installation)), sonst gehen Passwort und Daten unverschlüsselt durchs Netz.
- **Was nach außen geht:**
  - Adressen (ohne Namen) gehen zur Suche an OpenStreetMap (Nominatim). Die Ergebnisse werden lokal zwischengespeichert, damit jede Adresse nur einmal angefragt wird.
  - Kartenkacheln kommen von tile.openstreetmap.org. Dabei sieht OpenStreetMap die IP-Adresse des Geräts, das die Karte anzeigt, aber keine Familiendaten.
  - Die Navi-Links und QR-Codes übergeben beim Öffnen die Stationen der Route (Koordinaten oder Adressen, keine Namen) an Google Maps bzw. Apple Karten.
  - Nur wenn jemand in der Planung auf „Straßen“ umschaltet, schickt der Server die Koordinaten der Halte einer Route (Startadresse des Teams und Familien in Besuchsreihenfolge, keine Namen oder Adressen) an den Routing-Dienst, standardmäßig den OSRM-Server des FOSSGIS e.V. in Deutschland (Nutzungsbedingungen: nur leichte Nutzung, höchstens eine Anfrage pro Sekunde; der Dienst speichert Anfragen in seinen Server-Logs). Die Koordinaten liegen praktisch auf den Häusern der Familien. Wer das vermeiden will, betreibt ein eigenes OSRM und setzt `ROUTING_URL` darauf (ohne HTTPS nur auf demselben Rechner oder im selben Docker-Netz), oder schaltet mit `ROUTING_URL=off` ab. Berechnete Routen werden höchstens 30 Tage zwischengespeichert und nicht ins Backup übernommen.
  - Schriften und Kartenbibliothek liefert die App selbst aus, es gehen keine Anfragen an Google Fonts oder andere fremde Server.
- **Schutz im Browser:** Eine Content-Security-Policy erlaubt nur eigene Skripte und Kartenkacheln von OpenStreetMap. Die Seite lässt sich nicht in fremde Seiten einbetten. Änderungen nimmt der Server nur an, wenn sie von der App selbst kommen; so kann eine fremde Webseite das im Browser gespeicherte Passwort nicht ausnutzen. Der Docker-Container läuft ohne Zusatzrechte mit schreibgeschütztem System, nur `/data` ist beschreibbar.
- **Verschlüsselung:** Backups und Excel-Exporte werden im Browser mit einem Passwort verschlüsselt (AES-256-GCM, Schlüssel per PBKDF2 aus dem Passwort). AES mit 256-Bit-Schlüssel gilt auch gegen Quantencomputer als sicher; entscheidend ist ein langes Passwort. Eine entschlüsselte CSV-Datei ist ungeschützt, nach Gebrauch löschen. Ausdrucke und PDFs aus dem Druckdialog sind nicht verschlüsselt.
- **Löschen:** Einzelne Familien in „Anmeldungen“ entfernen, ganze Touren in „Touren“ löschen. Mit einer Tour verschwinden ihre Anmerkungen, alle Suchergebnisse, die keine andere Tour mehr braucht, und alle zwischengespeicherten Straßenrouten. Ältere Backup-Dateien enthalten gelöschte Daten weiter; die also ebenfalls löschen, wenn die Frist abgelaufen ist.
- **Anmerkungen** sind Daten über Personen: nur sachlich und knapp formulieren (z. B. „nicht geöffnet“), nichts, was man der Familie nicht auch selbst sagen würde. Familien haben nach der DSGVO ein Recht auf Auskunft und Löschung.
- **Vorlage für die Familien:** [`docs/anmeldung-datenschutz.html`](docs/anmeldung-datenschutz.html) im Browser öffnen, rot markierte Stellen ausfüllen, drucken. Sie enthält Anmeldung, Datenschutzhinweis und Einwilligung. Das ist eine Vorlage, keine Rechtsberatung.

## Daten sichern

Im Tab **Touren** unter „Backup“:

- **„Backup verschlüsselt herunterladen“** speichert alle Touren als eine mit Passwort verschlüsselte Datei (`.enc`). Der Server gibt Backups nur an die App heraus, die sie vor dem Speichern verschlüsselt.
- **Erinnerung:** Dort steht auch, wann das letzte Backup war und ob sich seitdem etwas geändert hat. Ist es über eine Woche alt und es gab Änderungen, erscheint ein kleines Quadrat am Tab „Touren“. Die App merkt sich dafür nur den Zeitpunkt. Ob die Datei wirklich auf dem Gerät liegt, kann sie nicht prüfen.
- **„Backup einspielen“** stellt sie wieder her und ersetzt dabei den aktuellen Stand. Ohne das Backup-Passwort lässt sich ein Backup nicht wiederherstellen. Es ist ein anderes Passwort als das für den Zugang zur App.

Alternativ lässt sich der ganze Datenordner kopieren. Weil die Datenbank im WAL-Modus läuft, den Container dafür kurz anhalten:

```bash
docker compose stop
docker cp nikolaus-fahrplan:/data ./nikolaus-sicherung   # unverschlüsselt, sicher aufbewahren
docker compose start
```

## Installation

Die App ist ein Node.js-Server ohne weitere Pakete. Am einfachsten läuft sie mit Docker.

### Schnellstart mit Docker (auf dem eigenen Rechner)

Ein Passwort ist Pflicht (mindestens 10 Zeichen). Es steht in der Datei `.env` neben `docker-compose.yml`; diese Datei wird nie committet.

```bash
git clone https://github.com/jakobkretz/nikolaus-fahrplan.git
cd nikolaus-fahrplan
printf 'APP_PASSWORD=%s\nPUBLISH=127.0.0.1:3000\n' "$(openssl rand -base64 18)" > .env
docker compose up -d --build
```

Danach läuft die App unter http://localhost:3000, nur auf diesem Rechner erreichbar. Benutzername beliebig, Passwort aus `.env`. Die Datenbank liegt im Docker-Volume `nikolaus-data` und bleibt bei Updates erhalten.

### Im Netz anbieten (HTTPS)

Ohne HTTPS gehen Passwort und Familiendaten im Klartext durchs Netz. Zwei Wege:

**a) Hinter einem Reverse Proxy** (Caddy, Traefik, nginx), der das Zertifikat besorgt. Die App bleibt nur lokal erreichbar, der Proxy leitet weiter. In `.env`:

```bash
PUBLISH=127.0.0.1:3000
TRUST_PROXY=1
```

`TRUST_PROXY=1` sorgt dafür, dass die Sperre nach falschen Passwörtern pro Gerät gilt und nicht für den Proxy und damit für alle. Beispiel für Caddy (`Caddyfile`; Caddy holt das Zertifikat selbst):

```
nikolaus.example.org {
    reverse_proxy 127.0.0.1:3000
}
```

**b) Mit eigenem Zertifikat** direkt in der App. Zertifikat und Schlüssel in den Datenordner legen und in `.env` eintragen:

```bash
DATA_PATH=./data
TLS_CERT_IN_CONTAINER=/data/tls/cert.pem
TLS_KEY_IN_CONTAINER=/data/tls/key.pem
```

`PUBLISH` dann weglassen (Port 3000 auf allen Schnittstellen) oder z. B. `PUBLISH=443:3000` setzen. Die App spricht dann nur TLS 1.3, mit hybridem Post-Quanten-Schlüsselaustausch (X25519MLKEM768).

Mit `DATA_PATH=./data` nutzt der Container denselben Ordner wie `npm start`. Wer vorher mit `npm start` gearbeitet hat, übernimmt so seine Daten; vorher `npm start` beenden, beide gleichzeitig gehen nicht. Der Ordner muss dem Benutzer mit der UID 1000 gehören (unter Linux: `sudo chown -R 1000:1000 data`).

### Ohne Compose

```bash
docker build -t nikolaus-fahrplan .
docker run -d -p 127.0.0.1:3000:3000 -v nikolaus-data:/data -e APP_PASSWORD=ein-langes-passwort nikolaus-fahrplan
```

### Ohne Docker

Node.js 22.13 oder neuer, für den Post-Quanten-Schlüsselaustausch eine Version mit OpenSSL 3.5 (z. B. Node.js 24). Keine weiteren Pakete nötig. `npm start` liest die Datei `.env`. Für HTTPS auf dem eigenen Rechner ein Zertifikat für `localhost` erzeugen; der Browser warnt beim ersten Aufruf, weil es selbst ausgestellt ist (mit [mkcert](https://github.com/FiloSottile/mkcert) entfällt die Warnung):

```bash
mkdir -p data/tls
openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" -keyout data/tls/key.pem -out data/tls/cert.pem
printf 'APP_PASSWORD=%s\nDATA_DIR=./data\nTLS_CERT=./data/tls/cert.pem\nTLS_KEY=./data/tls/key.pem\n' "$(openssl rand -base64 18)" > .env
npm start
```

Danach läuft die App unter https://localhost:3000.

## Einstellungen (Umgebungsvariablen)

Alle Werte stehen in `.env`. Spalte „Docker“ gilt für `docker compose`, „npm“ für `npm start`.

| Variable | Bedeutung | Standard Docker | Standard npm |
|---|---|---|---|
| `APP_PASSWORD` | Passwort für den Zugang (Benutzername beliebig), mindestens 10 Zeichen. Pflicht, ohne startet die App nicht. | – | – |
| `PUBLISH` | Nur Compose: wo Port 3000 veröffentlicht wird. `127.0.0.1:3000` = nur dieser Rechner bzw. Reverse Proxy. | `3000` (alle Schnittstellen) | – |
| `TLS_CERT_IN_CONTAINER`, `TLS_KEY_IN_CONTAINER` | Nur Compose: Pfad zu Zertifikat und Schlüssel im Container, z. B. `/data/tls/cert.pem`. | leer (HTTP) | – |
| `TLS_CERT`, `TLS_KEY` | Nur npm: Pfad zu Zertifikat und Schlüssel (PEM). Gesetzt: HTTPS, nur TLS 1.3, X25519MLKEM768 mit Fallback X25519, P-256, P-384. Leer: HTTP, nur lokal oder hinter einem Reverse Proxy verwenden. | – | leer (HTTP) |
| `DATA_PATH` | Nur Compose: Datenordner auf dem Rechner statt Docker-Volume, z. B. `./data`. | Volume `nikolaus-data` | – |
| `DATA_DIR` | Nur npm: Ordner für die Datenbank. | `/data` (fest) | `./data` |
| `TRUST_PROXY` | `1` hinter einem Reverse Proxy: Sperre nach falschen Passwörtern pro Gerät (Adresse aus `X-Forwarded-For`). Nur zusammen mit `PUBLISH=127.0.0.1:3000`, sonst ließe sich die Adresse fälschen. HSTS sendet dann der Proxy. | leer | leer |
| `NOMINATIM_CONTACT` | E-Mail oder URL, die bei der Adresssuche mitgeschickt wird (wünscht sich OpenStreetMap). | leer | leer |
| `PORT` | Nur npm: Port des Servers. | `3000` (fest) | `3000` |
| `NOMINATIM_URL` | Nur npm: eigener Nominatim-Server statt des öffentlichen. | – | `https://nominatim.openstreetmap.org` |
| `ROUTING_URL` | Routing-Dienst für „Straßen“ auf der Karte (OSRM-Schnittstelle, Profil Auto), z. B. ein selbst gehostetes OSRM wie `http://osrm:5000`. `off` schaltet Straßenrouten ab; der Umschalter verschwindet dann. | `https://routing.openstreetmap.de/routed-car` (FOSSGIS e.V.) | wie Docker |

Nach einer Änderung an `.env`: `docker compose up -d` (nicht `restart`, das liest `.env` nicht neu) bzw. `npm start` neu starten.

## Update

```bash
cd nikolaus-fahrplan
git pull
docker compose up -d --build
```

Vorher in der App ein Backup ziehen. Die Daten im Volume bleiben erhalten. **Vorsicht:** `docker compose down` behält die Daten, `docker compose down -v` löscht das Volume samt allen Touren.

## Wenn etwas nicht klappt

| Problem | Lösung |
|---|---|
| Browser warnt vor dem Zertifikat | Selbst ausgestelltes Zertifikat: einmal als Ausnahme bestätigen oder mit [mkcert](https://github.com/FiloSottile/mkcert) ein lokal vertrautes erzeugen. Hinter einem Reverse Proxy mit echtem Zertifikat entfällt die Warnung. |
| „Zu viele falsche Passwörter“ | 15 Minuten warten. Hinter einem Reverse Proxy ohne `TRUST_PROXY=1` trifft die Sperre alle gleichzeitig, siehe [Einstellungen](#einstellungen-umgebungsvariablen). |
| Passwort vergessen oder ändern | In `.env` ein neues `APP_PASSWORD` eintragen, dann `docker compose up -d`. Der Browser merkt sich das alte Passwort bis zum Schließen. Das Passwort eines Backups lässt sich nicht wiederherstellen. |
| Port 3000 schon belegt | In `.env` z. B. `PUBLISH=127.0.0.1:3001` (Docker) bzw. `PORT=3001` (npm). |
| „Datenbank … kann nicht geöffnet werden“ | Der Datenordner ist für den Container nicht beschreibbar. Unter Linux: `sudo chown -R 1000:1000 data`. |
| Container ist „unhealthy“ | `docker compose logs` ansehen. Meist fehlt das Passwort oder der Zertifikatspfad stimmt nicht. |
| „Adresssuche gerade nicht erreichbar“ | OpenStreetMap ist kurz nicht erreichbar oder ausgelastet; die App versucht es nach 15 Sekunden erneut. Notfalls den Punkt per Klick auf der Karte setzen. |
| Adresse nicht gefunden | Schreibweise prüfen (Straße und Hausnummer, Ort). Sonst in „Anmeldungen“ auf „Ändern“ und den Punkt auf der Karte setzen. |
| „Diese Tour wurde inzwischen an einem anderen Gerät geändert“ | Jemand anderes hat gleichzeitig gespeichert. „Aktuellen Stand laden“ und die eigenen letzten Änderungen neu eintragen. |
| „Speichern fehlgeschlagen“ | Die App versucht es selbst erneut. Die Seite erst schließen, wenn „Gespeichert.“ erscheint. |

## Technik und Tests

- `server.js`: Node.js-Server ohne Abhängigkeiten, SQLite über das eingebaute `node:sqlite`, Adresssuche über Nominatim mit Cache und höchstens einer Anfrage pro Sekunde.
- `public/index.html`: die komplette Oberfläche in einer Datei; Karte mit [Leaflet](https://leafletjs.com), QR-Codes mit [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (beide unter `public/vendor`).
- `test/server.test.js`: Tests für den Server ohne Abhängigkeiten (`node:test`), mit leerem Testordner, Wegwerf-Passwort und einer Attrappe statt Nominatim. Starten mit `npm test`, dauert wenige Sekunden. Geprüft werden u. a. Passwort und Sperre, Sicherheits-Header und CSP, Schutz gegen fremde Seiten, Konflikte beim Speichern, Anmerkungen, Backup und Wiederherstellung, Löschen samt Adress-Cache und die Übernahme alter Touren.
- CI (GitHub Actions): Bei jedem Pull Request laufen die Tests auf Node.js 22 und 24, dazu ein Docker-Build, der den Container gehärtet startet und `/api/health` abfragt.
- Kartendaten © OpenStreetMap-Mitwirkende.

## Lizenz

[PolyForm Noncommercial 1.0.0](LICENSE): Der Code ist öffentlich und darf für nicht-kommerzielle Zwecke frei genutzt, verändert und weitergegeben werden, z. B. privat, von Vereinen, Kirchengemeinden, Schulen oder Gemeinden. Kommerzielle Nutzung, etwa der Verkauf der App oder ein bezahlter Dienst darauf, ist nicht erlaubt. Wer die App kommerziell nutzen möchte, fragt bitte vorher nach.

Weil kommerzielle Nutzung ausgeschlossen ist, ist das eine „Source-available“-Lizenz und keine Open-Source-Lizenz im Sinne der OSI.

Die mitgelieferten Bibliotheken in `public/vendor` behalten ihre eigenen Lizenzen (Leaflet: BSD-2-Clause, qrcode-generator: MIT, Schriften Figtree und Grenze Gotisch: SIL Open Font License).
