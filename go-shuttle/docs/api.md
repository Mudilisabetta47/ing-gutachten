# Partner-API (v1)

Authentifizierung: `Authorization: Bearer gs_live_…` (Firmenportal → API). 120 Anfragen pro Minute.
Buchungen werden nach den Firmenkonditionen **auf Rechnung** abgerechnet; dafür muss die
Rechnungszahlung freigeschaltet sein.

| Methode | Pfad | Zweck |
|---|---|---|
| POST | `/api/v1/quotes` | Angebot berechnen |
| POST | `/api/v1/bookings` | Buchen |
| GET | `/api/v1/bookings` | Buchungen der Firma (max. 200) |
| GET | `/api/v1/bookings/{reference}` | Einzelne Buchung |
| POST | `/api/v1/bookings/{reference}/cancel` | Stornieren (`{"reason": "…"}`) |
| GET | `/api/v1/invoices` | Rechnungen |

## Angebot

Zeiten sind Ortszeit Europe/Berlin ohne Zeitzone.

```json
{
  "tripType": "one_way",
  "pickup": { "address": "Bahnhofsplatz 15, 28195 Bremen", "lat": 53.0831, "lng": 8.8138 },
  "dropoff": { "address": "Flughafen Bremen (BRE)", "lat": 53.0475, "lng": 8.7867 },
  "pickupAt": "2027-03-10T09:30",
  "passengers": 2,
  "luggage": 2
}
```

Antwort: `quoteId`, `expiresAt`, `prices[]` je Fahrzeugklasse in Cent (brutto) oder `onRequestReason`.

## Buchung

```json
{
  "quoteId": "…",
  "vehicleClass": "business",
  "contactName": "Erika Beispiel",
  "contactEmail": "erika@example.com",
  "contactPhone": "+49 170 0000000",
  "acceptTerms": true,
  "idempotencyKey": "ihre-eindeutige-kennung-0001"
}
```

Fehler: `{"error": "<code>"}` mit passendem HTTP-Status, z. B. `quote_expired`,
`price_changed`, `capacity_exceeded`, `credit_limit_exceeded`, `invoice_not_allowed`, `validation`.
