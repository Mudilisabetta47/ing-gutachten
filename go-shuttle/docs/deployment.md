# Deployment

## Variante A: ein Server mit Docker Compose

Voraussetzungen: Linux-Server, Docker, DNS-Einträge `go-shuttle.de` und `www` auf den Server, Ports 80/443 offen.

1. Ordner auf den Server bringen, `.env` aus `.env.example` erzeugen. Pflicht:
   `DOMAIN`, `APP_URL`, `POSTGRES_PASSWORD`, `APP_SECRET`, `ENCRYPTION_KEY`, `BACKUP_PASSPHRASE`.

   ```bash
   openssl rand -base64 32
   ```

2. Starten (baut das Image, migriert, startet Web, Worker, Datenbank, Redis, Backup, HTTPS-Proxy):

   ```bash
   docker compose up -d --build
   ```

3. Basisdaten und erstes Admin-Konto:

   ```bash
   docker compose run --rm web npx tsx scripts/seed.ts
   ```

   ```bash
   docker compose run --rm web npx tsx scripts/create-admin.ts admin@ihre-domain.de Vorname Nachname
   ```

4. Anmelden unter `/auth/login`, 2FA einrichten, Wiederherstellungscodes sichern.
5. Prüfen: `https://go-shuttle.de/api/health` zeigt Datenbank, Redis und konfigurierte Dienste.

## Variante B: Plattformbetrieb (z. B. Vercel + verwaltete Dienste)

Web auf der Plattform, PostgreSQL und Redis verwaltet, S3-Bucket für Dateien
(`S3_BUCKET` ist dann Pflicht, das Dateisystem ist flüchtig). Der **Worker** und
die **SSE-Verbindungen** brauchen einen dauerhaft laufenden Prozess – auf reinen
Serverless-Plattformen den Worker separat betreiben und Laufzeitlimits für
`/api/*/events` beachten.

## Externe Dienste einrichten

| Dienst | Schritte |
|---|---|
| Stripe | Konto verifizieren, `STRIPE_SECRET_KEY` setzen. Webhook `https://<domain>/api/webhooks/stripe` mit den Ereignissen `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`; Secret als `STRIPE_WEBHOOK_SECRET`. Apple Pay/Google Pay in den Zahlungsmethoden aktivieren. Customer Portal aktivieren. |
| Karten | `MAPBOX_TOKEN` **oder** `GOOGLE_MAPS_API_KEY` (Places API New, Routes API). Für Kacheln zusätzlich `MAP_STYLE_URL` und `MAP_CSP_HOSTS`. |
| E-Mail | `SMTP_URL`, `MAIL_FROM`; SPF, DKIM, DMARC für die Domain. |
| SMS (optional) | `TWILIO_*`. |

Danach **im Testmodus** eine echte Testbuchung mit Testkarte durchspielen, bevor Live-Schlüssel gesetzt werden.

## Betrieb

- **Updates:** `docker compose up -d --build` (Migrationen laufen automatisch vor dem Start).
- **Backups:** täglich verschlüsselt nach `./backups` (30 Tage). Zusätzlich extern kopieren,
  Dateiablage (Volume `appdata` bzw. S3) mitsichern und `ENCRYPTION_KEY` getrennt aufbewahren.
- **Wiederherstellung** (vorher in eine leere Datenbank testen):

  ```bash
  DATABASE_URL=postgres://… BACKUP_PASSPHRASE=… ./scripts/restore.sh backups/<datei>.dump.enc
  ```

- **Überwachung:** `/api/health` abfragen; Fehler erscheinen als JSON-Zeilen im Log und optional an `ERROR_WEBHOOK_URL`.

## Checkliste vor dem Start

- [ ] Personenbeförderungsgenehmigung, Versicherungen und Angaben unter Leitstelle → Inhalte eingetragen
- [ ] Impressum, Datenschutz, AGB, Beförderungs- und Stornobedingungen anwaltlich geprüft
- [ ] Steuersätze mit der Steuerberatung abgestimmt, Rechnungslayout geprüft
- [ ] Echte Tarife hinterlegt (keine Testdaten), Testkonten nicht vorhanden
- [ ] Logo, Fotos (mit Lizenznachweis) eingesetzt
- [ ] Stripe, Karten, E-Mail im Testbetrieb geprüft
- [ ] Standortverarbeitung der Fahrer datenschutzrechtlich geregelt (Information, ggf. Mitbestimmung)
- [ ] Fahrer-App auf echten iOS- und Android-Geräten getestet
- [ ] Backup-Wiederherstellung geprobt
