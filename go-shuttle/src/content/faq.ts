type L = { de: string; en: string };
export const faqs: { q: L; a: L }[] = [
  {
    q: { de: 'Wie entsteht der Preis?', en: 'How is the price calculated?' },
    a: {
      de: 'Aus Fahrzeugklasse, Strecke bzw. Stunden und gewählten Zusatzleistungen, ggf. mit Nacht-, Wochenend- oder Feiertagszuschlägen. Die Berechnung erfolgt auf unserem Server und wird vor der Buchung vollständig aufgeschlüsselt.',
      en: 'From vehicle class, distance or hours and chosen extras, plus night, weekend or holiday surcharges where applicable. It is calculated on our server and itemised before you book.',
    },
  },
  {
    q: { de: 'Muss ich ein Konto anlegen?', en: 'Do I need an account?' },
    a: {
      de: 'Nein, Sie können als Gast buchen. Mit Konto sehen Sie vergangene Fahrten, Rechnungen und gespeicherte Adressen.',
      en: 'No, you can book as a guest. An account adds past rides, invoices and saved addresses.',
    },
  },
  {
    q: { de: 'Wie kann ich bezahlen?', en: 'How can I pay?' },
    a: {
      de: 'Per Kreditkarte, Apple Pay oder Google Pay über unseren Zahlungsanbieter Stripe. Freigeschaltete Geschäftskunden können auf Rechnung buchen.',
      en: 'By credit card, Apple Pay or Google Pay through our payment provider Stripe. Approved business customers can book on invoice.',
    },
  },
  {
    q: { de: 'Kann ich stornieren?', en: 'Can I cancel?' },
    a: {
      de: 'Ja. Die Fristen und eine mögliche Gebühr werden vor der Buchung angezeigt und stehen in den Stornierungsbedingungen.',
      en: 'Yes. Deadlines and any fee are shown before booking and set out in the cancellation policy.',
    },
  },
  {
    q: { de: 'Was ist, wenn mein Flug Verspätung hat?', en: 'What if my flight is late?' },
    a: {
      de: 'Geben Sie bei der Buchung die Flugnummer an. Die Disposition kann die Abholzeit anpassen; bitte bleiben Sie telefonisch erreichbar.',
      en: 'Add your flight number when booking. Dispatch can adjust the pickup; please keep your phone reachable.',
    },
  },
  {
    q: { de: 'Sind Kindersitze möglich?', en: 'Are child seats available?' },
    a: {
      de: 'Ja, als Zusatzleistung. Bitte nennen Sie Alter oder Größe des Kindes im Wunschfeld.',
      en: 'Yes, as an extra. Please note the child’s age or height in the requests field.',
    },
  },
  {
    q: { de: 'Fahren Sie auch außerhalb Norddeutschlands?', en: 'Do you travel outside Northern Germany?' },
    a: {
      de: 'Fahrten in ganz Deutschland sind möglich; außerhalb des Einsatzgebiets erstellen wir ein individuelles Angebot.',
      en: 'Journeys across Germany are possible; outside our service area we prepare an individual quote.',
    },
  },
  {
    q: { de: 'Wie verfolge ich meine Fahrt?', en: 'How do I track my ride?' },
    a: {
      de: 'Sobald ein Fahrer zugewiesen ist, erhalten Sie einen zeitlich begrenzten Tracking-Link mit Status, Fahrzeug und – während der Anfahrt und Fahrt – der Position.',
      en: 'Once a driver is assigned you receive a time-limited tracking link with status, vehicle and – while approaching and driving – the position.',
    },
  },
];
