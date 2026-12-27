# Sicherheit und Datenschutz

| Thema | Umsetzung |
|---|---|
| Rollen | Zentrale Matrix (`server/auth/permissions.ts`): Kunde, Firma (4 Firmenrollen), Fahrer, Disposition, Admin. Jede Route und Seite prüft serverseitig. |
| 2FA | TOTP mit Wiederholschutz und Einmal-Wiederherstellungscodes; für Admin und Disposition in Produktion Pflicht. |
| Sitzungen | Zufallstoken, nur als Hash gespeichert; Cookie HttpOnly, Secure, SameSite=Lax; Widerruf bei Passwortwechsel und Deaktivierung. |
| Passwörter | scrypt, Mindeststärke, Sperre nach 8 Fehlversuchen, gleiche Antwortzeit für unbekannte Konten. |
| Eingaben | Zod auf allen Schreibzugriffen. |
| XSS / Clickjacking | React-Escaping, CSP mit Nonce, `frame-ancestors 'none'`, kein Roh-HTML in pflegbaren Texten. |
| CSRF | Origin-/Fetch-Metadata-Prüfung zusätzlich zu SameSite. |
| SQL-Injection | Ausschließlich parametrisierte Abfragen (Drizzle). |
| Rate Limiting | Redis (Fallback: je Instanz) für Login, Registrierung, Angebote, Buchung, Tracking, Uploads, API. |
| Zahlungen | Webhook-Signaturprüfung, idempotente Verarbeitung, Betragsabgleich. |
| Mandanten | Alle Firmenabfragen über die `company_id` der Sitzung bzw. des API-Schlüssels. |
| Verschlüsselung | AES-256-GCM für Ausweisnummern, TOTP-Geheimnisse, Unterschriften und alle Dateien. |
| Dokumente | Nur über autorisierte Route, Typprüfung am Inhalt, Zugriff protokolliert. |
| Audit | Sicherheits- und geschäftsrelevante Änderungen in `audit_logs`, Geheimnisse geschwärzt. |

## Betriebsvoraussetzungen

- Die Anwendung muss hinter einem Reverse-Proxy laufen, der `X-Forwarded-For`
  selbst setzt (Caddy tut das). Direkt exponiert ließe sich die IP fälschen und
  damit das Rate Limit umgehen.
- `ENCRYPTION_KEY`-Rotation ist noch nicht automatisiert.
- Es gab keinen externen Penetrationstest.

## Datenschutz

- Standort nur während aktiver Fahrten, nur nach Zustimmung in der App, Löschung nach `LOCATION_RETENTION_DAYS`.
- Tracking-Links: signiert, zeitlich begrenzt (24 h vor Abholung bis 2 h nach Abschluss), widerrufbar, ohne Kontaktdaten und Preise.
- Nur technisch notwendige Cookies.
- Betroffenenanfragen (Auskunft, Löschung) sind noch manuell über die Datenbank zu bearbeiten.
