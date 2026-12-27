# Umsetzungsstand

Legende: ✅ umgesetzt und automatisiert getestet · 🟡 umgesetzt, aber mit Einschränkung oder
ohne Test gegen den echten Dienst · ⛔ nicht umgesetzt · 📎 benötigt Zulieferung

## Zulieferungen, die noch fehlen 📎

| Was | Folge, solange es fehlt |
|---|---|
| GO-SHUTTLE-Logo | Übergangsmarke in Website, App-Icons, E-Mails, PDF |
| Eigene Fahrzeugfotos und Hero-Video | derzeit lizenzfreie Symbolfotos ([Nachweise](../public/media/CREDITS.md)), keine Bilder der eigenen Flotte; kein Video |
| Firmendaten, Genehmigung, Versicherung | `[PLATZHALTER]`, Rechnungen tragen „ENTWURF“ |
| Stripe-Schlüssel | keine Online-Zahlung; nichts wird als bezahlt markiert |
| Mapbox- oder Google-Schlüssel | in Produktion jede Buchung als Angebotsanfrage |
| SMTP (optional Twilio) | es wird nichts versendet |
| Echte Tarife | Preise „auf Anfrage“ |

## Je Anforderung

| # | Bereich | Stand | Einschränkungen |
|---|---|---|---|
| 1 | Corporate Design | 🟡 📎 | Farben und Typografie stehen; Logo fehlt, Fotos sind Symbolfotos |
| 2 | Animationen | 🟡 | Motion, GSAP ScrollTrigger, Lenis; reduzierte Bewegung berücksichtigt. Video-Hero vorbereitet, kein Video |
| 3 | Startseite | ✅ 📎 | Symbolfotos |
| 4 | 13 Leistungsseiten | ✅ 📎 | Teils geteilte Symbolfotos |
| 5 | Buchungssystem | ✅ / 🟡 | Mapbox/Google (inkl. Verkehrsdaten) implementiert, **nie gegen die echten APIs getestet**. Getestet mit dem Entwicklungs-Schätzmodus. Einsatzgebiete sind Kreise, keine Polygone |
| 6 | Pricing Engine | ✅ | Gebuchte Zusatzwartezeit wird berechnet; **vom Fahrer erfasste Wartezeit wird gespeichert, aber nicht automatisch nachberechnet**; freie Wartezeit wirkt nicht rechnerisch. Parkkosten als Pauschale je Flughafen |
| 5 | Stripe | 🟡 | Webhook-Signatur und -Verarbeitung getestet; Checkout, Erstattung, Kundenportal nur mit Test-Doubles. Vor Start im Stripe-Testmodus prüfen |
| – | Rechnungen | 🟡 | PDF, lückenlose Nummern, Sammel- und Stornorechnungen. **E-Rechnung (XRechnung/ZUGFeRD) fehlt** – für B2B ab 2027/2028 Pflicht, mit Steuerberatung klären |
| 7 | Kundenportal | ✅ | Zahlungsmittel nur über Stripe; kein E-Mail-Wechsel, keine Selbstlöschung |
| 8 | Geschäftskundenportal | ✅ | Eine Person gehört zu genau einer Firma |
| 9 | Disposition | 🟡 | Tag/Woche/Monat, Drag-and-drop, Konflikte, Vorschläge. **Fahr- und Anschlusszeiten sowie ETA sind Luftlinien-Schätzungen**, kein Routing. Telefonische Buchung nur für Privatkunden. Rückkehrpflicht (§ 49 PBefG) nur als Hinweis |
| 9 | Live-Leitstelle | ✅ | Kartenkacheln erst mit `MAP_STYLE_URL`, sonst schematische Karte |
| 10 | Fahrer-PWA | 🟡 | **Keine Push-Benachrichtigungen**; Ortung nur bei geöffneter App; nicht auf echten Geräten getestet. Native Apps bräuchten zusätzlich Token-Anmeldung |
| 11 | Fuhrpark und Fahrer | 🟡 | Stammdaten, Dokumente, Fristen, Schichten, Zeiterfassung, Prüfregeln. **Keine Prüfung von Lenk-/Ruhezeiten (ArbZG)** |
| 12 | Live-Tracking | ✅ | |
| 13 | Benachrichtigungen | 🟡 | Alle Anlässe per E-Mail (DE/EN); SMS-Versand ungetestet; interne Meldungen nur deutsch |
| 14 | SEO | ✅ | Ein gemeinsames Open-Graph-Bild; Rankings nicht gemessen |
| 15 | Mehrsprachigkeit | 🟡 | DE/EN vollständig. AR/FR/TR/ES vorbereitet (inkl. RTL), **ohne Übersetzungen** |
| 16 | Architektur | ✅ | |
| 17 | Sicherheit | 🟡 | siehe [security.md](security.md); Fehlerüberwachung per Log/Webhook (kein Sentry); kein Penetrationstest |
| 18 | Rechtliches | 🟡 📎 | Pflegbare Entwürfe, **anwaltliche Prüfung nötig** |
| 19 | Qualitätssicherung | 🟡 | siehe unten; keine Last- oder Lighthouse-Messung |
| 20 | Doku, Migrationen, Deployment | ✅ | Noch nirgends ausgeliefert; DNS von go-shuttle.de unberührt |

## Tests

- **53 Unit- und Integrationstests** (`npm test`): Preisberechnung, Feiertage, Buchung, Webhooks,
  Stornierung, Rechnungen, Freigaben, Kreditlimit, Mandantentrennung, Konflikte, gleichzeitige
  Zuweisung, Prüfregeln, Statusfolge, Tracking-Berechtigungen, Dokumente, Outbox, CSV.
- **33 Browsertests** (`npm run test:e2e`): komplette Fahrt (Gastbuchung → 2FA-Anmeldung → Zuweisung →
  Fahrer mit Standort und Unterschrift → Kunden-Tracking), Firmenfreigabe und Partner-API,
  Zugriffsschutz, CSRF, Rate Limit, axe-Prüfung von 15 öffentlichen Seiten, Mobilansicht,
  Aufdecken der maskierten Fotos, Scroll-Szene (auch reduzierte Bewegung und Handy).
- Nicht automatisiert geprüft: Barrierefreiheit der Portale, Leitstelle und Fahrer-App;
  Screenreader; Safari/Firefox.

## Phasenprotokoll

| Phase | Ergebnis | Geprüft durch |
|---|---|---|
| 1 Architektur, Datenmodell | 41 Tabellen, Migration, Auth-Kern | Migration auf leere Datenbanken |
| 2 Design, Website | Website DE/EN; danach redaktionelles Redesign | Produktions-Build, Screenshots Desktop/Mobil |
| 3 Buchung, Preise | Quote, Buchung, Pricing Engine | Unit- und Integrationstests, Browserdurchlauf |
| 4 Zahlung | Stripe, Rechnungen, Outbox | Integrationstests |
| 5 Portale | Konto, Firma, Partner-API | Browsertests |
| 6 Leitstelle | Dashboard bis Audit-Log | Integrations- und Browsertests |
| 7–8 Fahrer, Tracking | PWA, Tracking, Worker | Browsertest der kompletten Fahrt |
| 9 Sicherheit, Tests | 86 Tests; dabei 5 Fehler gefunden und behoben | siehe oben |
| 10 Deployment | Docker Compose, Backup, Doku | Image gebaut, Stack gestartet, Backup wiederhergestellt |
