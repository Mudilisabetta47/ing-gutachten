# GO-SHUTTLE

Chauffeur- und Transferplattform: öffentliche Website, Buchung mit serverseitiger
Preisberechnung, Zahlung, Kunden- und Firmenportal, Dispositionsleitstelle,
Fahrer-PWA und Live-Tracking. Next.js 16 · TypeScript (strict) · PostgreSQL ·
Drizzle · Redis/BullMQ · Stripe · Mapbox/Google · S3.

> **Stand ehrlich:** Was fertig, teilweise oder offen ist, steht in
> [`docs/status.md`](docs/status.md). Vor dem Produktivstart zwingend lesen.

## Lokal starten

### Am einfachsten: mit Docker

Voraussetzung: [Docker Desktop](https://www.docker.com/products/docker-desktop/) läuft. Im Ordner `go-shuttle`:

```bash
docker compose -f docker-compose.local.yml up --build
```

Dann http://localhost:3000 öffnen. Testdaten und Testlogins (unten) sind geladen. Kunde, Fahrer und
Firma melden sich direkt an; Admin und Disposition richten beim ersten Mal eine Authenticator-App ein.
Beenden mit `Strg+C`, alles samt Daten entfernen mit `docker compose -f docker-compose.local.yml down -v`.

### Ohne Docker (für die Entwicklung)

Voraussetzungen: Node 22.12+, PostgreSQL 16, Redis (optional).

```bash
npm install
```

```bash
createuser goshuttle --pwprompt   # Passwort: goshuttle
createdb -O goshuttle goshuttle
```

```bash
cp .env.example .env              # für lokal: APP_URL=http://localhost:3000, STAFF_REQUIRE_2FA=false
```

```bash
npm run db:migrate
npm run db:seed -- --demo         # TESTDATEN inkl. Preise und Logins
npm run dev
```

In einem zweiten Terminal (E-Mails, Erinnerungen, Sammelrechnungen):

```bash
npm run worker
```

Ohne `SMTP_URL` landen E-Mails im Entwicklungsmodus als HTML in `.data/mail/`.

### Test-Logins (nur mit `--demo`, Passwort `Test-Passwort-2026`)

| Rolle | E-Mail | Einstieg |
|---|---|---|
| Admin | admin@test.go-shuttle.invalid | `/ops` |
| Disposition | dispo@test.go-shuttle.invalid | `/ops` |
| Fahrer | fahrer@test.go-shuttle.invalid | `/driver` |
| Privatkunde | kunde@test.go-shuttle.invalid | `/account` |
| Firma (Inhaber) | firma@test.go-shuttle.invalid | `/business` |
| Firma (Reisende, mit Freigabepflicht) | mitarbeiter@test.go-shuttle.invalid | `/business` |

## Skripte

| Befehl | Zweck |
|---|---|
| `npm run dev` / `build` / `start` | Entwicklung / Produktions-Build / Server |
| `npm run worker` | Hintergrundjobs |
| `npm run db:generate` | Migration aus dem Schema erzeugen |
| `npm run db:migrate` / `db:seed` | Migrationen / Basisdaten (ohne Preise) |
| `npm run admin:create -- mail@… Vorname Nachname` | erstes Admin-Konto |
| `npm run lint` / `typecheck` | statische Prüfungen |
| `npm test` | Unit- und Integrationstests (DB `goshuttle_test`) |
| `npm run build && npm run test:e2e` | Browsertests (DB `goshuttle_e2e`, Redis-DB 3) |

## Aufbau

```
src/app/[locale]/(site)   öffentliche Website und Buchung
src/app/[locale]/account  Kundenportal        business/  Firmenportal
src/app/[locale]/ops      Leitstelle          driver/    Fahrer-PWA
src/app/api               JSON-API, Partner-API (/api/v1), Stripe-Webhook
src/server                Geschäftslogik je Modul (booking, pricing, dispatch, rides …)
src/content               Texte der Leistungs-, Städte- und Flughafenseiten (DE/EN)
src/i18n/messages         Oberflächentexte (typgeprüft vollständig)
drizzle/                  SQL-Migrationen
tests/                    unit · integration · e2e
```

## Inhalte pflegen

- **Fotos/Video:** Dateien nach `public/media/` legen, siehe [`public/media/README.md`](public/media/README.md).
- **Logo:** `src/components/brand/logo.tsx` und `public/icons/` (derzeit Übergangsmarke).
- **Preise, Zuschläge, Rabatte, Festpreise, Flughafengebühren:** Leitstelle → Preise.
  Ohne hinterlegte Tarife erzeugt jede Buchung eine Angebotsanfrage.
- **Rechtstexte und Anbieterdaten:** Leitstelle → Inhalte. Platzhalter `[IN KLAMMERN]` sind sichtbar markiert.

## Weitere Dokumentation

- [Architektur](docs/architecture.md)
- [Deployment](docs/deployment.md)
- [Sicherheit und Datenschutz](docs/security.md)
- [Partner-API](docs/api.md)
- [Umsetzungsstand](docs/status.md)
