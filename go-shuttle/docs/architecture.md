# GO-SHUTTLE – Architektur- und Implementierungsplan

## 1. Leitentscheidungen

| Thema | Entscheidung | Begründung |
|---|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript strict | Server Components für SEO, Route Handlers als klar definierte API |
| Styling | Tailwind CSS 4 + eigene Design-Tokens | Kein Template, ein Token-System für Web, Portale und Apps |
| Datenbank | PostgreSQL 16 + Drizzle ORM | Reines TypeScript, SQL-nahe Migrationen, keine Binär-Engine |
| Asynchron | Transaktionale Outbox in Postgres + BullMQ/Redis + Worker | Keine verlorenen E-Mails: Ereignis und Versandauftrag werden in einer Transaktion gespeichert |
| Echtzeit | Server-Sent Events + Postgres `LISTEN/NOTIFY` | Funktioniert über mehrere Instanzen, ohne eigenen WebSocket-Server |
| Auth | Eigene DB-Sessions (scrypt, HttpOnly-Cookie), TOTP-2FA | Volle Kontrolle über Rollen, Mandanten, Widerruf |
| Zahlung | Stripe Checkout + signierte Webhooks | Karte, Apple Pay, Google Pay; keine Kartendaten auf unseren Servern |
| Karten | Adapter: Mapbox, Google, Entwicklungs-Gazetteer | Anbieter per ENV wählbar; ohne Anbieter entsteht eine Angebotsanfrage |
| Dateien | S3-kompatibel (Fallback: lokales Verzeichnis), AES-256-GCM | Dokumente nie öffentlich, nur über autorisierte Routen |
| Sprachen | next-intl; DE (Standard), EN; AR/FR/TR/ES vorbereitet | Typgeprüfte Vollständigkeit der Übersetzungen |

## 2. Module

```
Public Website ─┐
Customer Portal ├─► API (Route Handlers, Zod, RBAC, CSRF, Rate Limit) ─► Module
Business Portal │
Operations      │       booking ─► pricing ─► maps
Driver PWA ─────┘       payments ─► invoicing ─► notifications ─► worker
Partner-API (/api/v1)   dispatch ─► compliance ─► rides ─► tracking
                        reporting · business · audit · storage · auth
                                   │
                              PostgreSQL · Redis · S3
```

| Modul | Verzeichnis | Verantwortung |
|---|---|---|
| Booking Engine | `src/server/booking` | Angebote (Quotes), Buchungen, Storno, Freigaben |
| Pricing Engine | `src/server/pricing` | Reine, deterministische Preisberechnung (ohne I/O) |
| Payment Service | `src/server/payments` | Stripe Checkout, Webhooks, Erstattungen |
| Invoicing | `src/server/invoicing` | Lückenlose Nummern, PDF, Sammelrechnungen |
| Notification Service | `src/server/notifications` | Vorlagen, Outbox, E-Mail/SMS |
| Operations | `src/server/dispatch`, `src/server/compliance` | Konflikte, Vorschläge, Leerfahrten, Prüfregeln |
| Driver Application | `src/server/rides` | Statusmaschine, Positionen, ETA |
| Reporting Service | `src/server/reporting` | Kennzahlen, CSV/PDF-Export |

## 3. Unverrückbare Regeln

1. **Preise entstehen nur auf dem Server.** Der Client sendet eine Quote-ID und eine Fahrzeugklasse, nie einen Betrag.
2. **„Bezahlt“ setzt nur der signaturgeprüfte Webhook.** Die Rückkehrseite nach dem Checkout zeigt „wird geprüft“.
3. **Mandantentrennung:** Jede Geschäftskunden-Abfrage ist auf die `company_id` der Sitzung eingeschränkt.
4. **Keine erfundenen Fakten:** Unternehmensdaten, Genehmigungen und Fuhrpark sind Platzhalter bzw. Testdaten.
5. **Ohne externe Zugangsdaten** verhält sich die Plattform ehrlich: kein simulierter Erfolg, sondern Anfrage-Modus.

## 4. Datenmodell (Kurzfassung)

- **Identität:** `users`, `sessions`, `auth_tokens`
- **Geschäftskunden:** `companies`, `company_members`, `cost_centers`, `passengers`, `company_rates`, `api_keys`
- **Preise:** `vehicle_classes`, `pricing_settings`, `extras`, `airports`, `discount_codes`, `fixed_routes`, `holidays`, `service_areas`
- **Buchung:** `quotes`, `bookings`, `rides`, `ride_events`, `positions`
- **Finanzen:** `payments`, `stripe_events`, `invoices`, `invoice_counters`
- **Flotte/Personal:** `vehicles`, `drivers`, `shifts`, `time_entries`, `documents`, `damage_reports`, `vehicle_handovers`, `compliance_rules`
- **Betrieb:** `messages`, `support_tickets`, `notifications`, `audit_logs`, `content_pages`, `provider_settings`

Vollständig in [`src/server/db/schema.ts`](../src/server/db/schema.ts), Migrationen in `drizzle/`.

## 5. Buchungs- und Fahrtstatus

```
quote_requested ──(Angebot der Leitstelle)──► pending_payment
pending_approval ──(Freigabe im Unternehmen)──► pending_payment | confirmed
pending_payment ──(Webhook „paid“)──► confirmed ──► completed
                                          └──► cancelled

Fahrt: unassigned → assigned → accepted → en_route → arrived
       → passenger_on_board → in_progress → destination_reached → completed
```

## 6. Phasen

1. Architektur und Datenbankmodell
2. Corporate Design und öffentliche Website
3. Buchungssystem und Pricing Engine
4. Zahlungsintegration, Rechnungen, Benachrichtigungen
5. Kunden- und Geschäftskundenportal
6. Dispositionsleitstelle, Fuhrpark, Fahrer
7. Fahrer-App (PWA)
8. Live-Tracking
9. Sicherheit und automatisierte Tests
10. Deployment-Vorbereitung

Ergebnisse, Tests und offene Punkte je Phase: [`status.md`](./status.md).
