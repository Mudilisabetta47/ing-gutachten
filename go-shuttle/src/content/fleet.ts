/**
 * Editorial content of the vehicle class pages. Names, descriptions, capacities,
 * photographs and prices come from the admin area; this adds what each class is
 * typically used for. Nothing here promises a particular vehicle.
 */
type L<T = string> = { de: T; en: T };

export type FleetPage = {
  slug: L;
  headline: L;
  occasions: L<string[]>;
  comfort: L<[string, string][]>;
  /** Keys of related service pages. */
  services: string[];
};

const booking: L<[string, string]> = {
  de: ['Preis vor der Buchung', 'Sie sehen den Endpreis inklusive Umsatzsteuer, bevor Sie verbindlich buchen.'],
  en: ['Price before booking', 'You see the final price including VAT before you commit.'],
};
const tracking: L<[string, string]> = {
  de: ['Fahrt live verfolgen', 'Ihr persönlicher Link zeigt Status und Position – auch für Ihre Gäste.'],
  en: ['Follow your ride', 'Your personal link shows status and position – for your guests, too.'],
};

const comfort = (de: [string, string][], en: [string, string][]): L<[string, string][]> => ({ de: [...de, booking.de, tracking.de], en: [...en, booking.en, tracking.en] });

const PAGES: Record<string, FleetPage> = {
  business: {
    slug: { de: 'business-class', en: 'business-class' },
    headline: { de: 'Arbeiten, während Sie fahren.', en: 'Work while you travel.' },
    occasions: {
      de: ['Termine und Geschäftsreisen', 'Flughafentransfer für bis zu drei Personen', 'Hotel- und Messefahrten'],
      en: ['Meetings and business trips', 'Airport transfers for up to three', 'Hotel and trade fair rides'],
    },
    comfort: comfort([['Ruhe für Gespräche', 'Telefonieren, Unterlagen durchgehen, ankommen.']], [['Quiet for calls', 'Take calls, go through papers, arrive ready.']]),
    services: ['business', 'airport', 'hotel'],
  },
  first: {
    slug: { de: 'first-class', en: 'first-class' },
    headline: { de: 'Wenn jeder Eindruck zählt.', en: 'When every impression counts.' },
    occasions: {
      de: ['Vorstände, Investoren und Ehrengäste', 'Hochzeiten und besondere Anlässe', 'Roadshows'],
      en: ['Executives, investors and guests of honour', 'Weddings and special occasions', 'Roadshows'],
    },
    comfort: comfort([['Platz auf der Rückbank', 'Oberklasse mit großzügiger Beinfreiheit.']], [['Room in the back', 'Flagship saloons with generous legroom.']]),
    services: ['vip', 'wedding', 'chauffeur'],
  },
  business_van: {
    slug: { de: 'business-van', en: 'business-van' },
    headline: { de: 'Ein Wagen für das ganze Team.', en: 'One vehicle for the whole team.' },
    occasions: {
      de: ['Teams auf dem Weg zur Messe', 'Familien mit viel Gepäck', 'Kleine Delegationen'],
      en: ['Teams on the way to a fair', 'Families with plenty of luggage', 'Small delegations'],
    },
    comfort: comfort([['Gemeinsam ankommen', 'Alle im selben Fahrzeug, Gepäck inklusive.']], [['Arrive together', 'Everyone in one vehicle, luggage included.']]),
    services: ['trade-fair', 'airport', 'event-shuttle'],
  },
  premium_shuttle: {
    slug: { de: 'premium-shuttle', en: 'premium-shuttle' },
    headline: { de: 'Für acht, die zusammengehören.', en: 'For eight who travel together.' },
    occasions: {
      de: ['Shuttle zwischen Hotel und Veranstaltung', 'Flughafentransfer für Gruppen', 'Werks- und Mitarbeiterfahrten'],
      en: ['Shuttles between hotel and venue', 'Airport transfers for groups', 'Plant and staff rides'],
    },
    comfort: comfort([['Ein Ansprechpartner', 'Abholzeiten und Treffpunkte für die ganze Gruppe abgestimmt.']], [['One point of contact', 'Pickup times and meeting points coordinated for the group.']]),
    services: ['event-shuttle', 'staff-shuttle', 'airport'],
  },
  group: {
    slug: { de: 'gruppentransfer', en: 'group-transfer' },
    headline: { de: 'Viele Gäste. Ein Plan.', en: 'Many guests. One plan.' },
    occasions: {
      de: ['Konferenzen und Firmenveranstaltungen', 'Hochzeitsgesellschaften', 'Mehrere Fahrzeuge im Pendelverkehr'],
      en: ['Conferences and company events', 'Wedding parties', 'Several vehicles on a shuttle rota'],
    },
    comfort: {
      de: [
        ['Festes Angebot', 'Wir planen Fahrzeuge und Zeiten und senden Ihnen einen verbindlichen Preis.'],
        ['Disposition aus einer Hand', 'Eine Leitstelle koordiniert alle Fahrzeuge Ihrer Gruppe.'],
        tracking.de,
      ],
      en: [
        ['Fixed quote', 'We plan vehicles and timings and send you a binding price.'],
        ['One control room', 'One team coordinates every vehicle of your group.'],
        tracking.en,
      ],
    },
    services: ['event-shuttle', 'wedding', 'custom'],
  },
  vip_van: {
    slug: { de: 'vip-event', en: 'vip-events' },
    headline: { de: 'Diskret durch den Veranstaltungstag.', en: 'Discreetly through event day.' },
    occasions: {
      de: ['VIP-Gäste und Künstler', 'Delegationen und Gala-Abende', 'Veranstaltungen mit engem Zeitplan'],
      en: ['VIP guests and artists', 'Delegations and gala evenings', 'Events on a tight schedule'],
    },
    comfort: comfort([['Sichtschutz', 'Getönte Scheiben und Raum, um sich zu sammeln.']], [['Privacy', 'Tinted glass and room to gather your thoughts.']]),
    services: ['vip', 'artists', 'event-shuttle'],
  },
  economy: {
    slug: { de: 'economy-class', en: 'economy-class' },
    headline: { de: 'Verlässlich für jeden Tag.', en: 'Dependable every day.' },
    occasions: { de: ['Alltagsfahrten und kurze Transfers'], en: ['Everyday rides and short transfers'] },
    comfort: comfort([], []),
    services: ['airport'],
  },
};

const fallbackSlug = (code: string) => code.replace(/_/g, '-');

export const fleetSlug = (code: string, locale: 'de' | 'en') => PAGES[code]?.slug[locale] ?? fallbackSlug(code);

export function fleetPageFor(code: string): FleetPage {
  return (
    PAGES[code] ?? {
      slug: { de: fallbackSlug(code), en: fallbackSlug(code) },
      headline: { de: 'Ihre Fahrt nach Maß.', en: 'Your ride, your way.' },
      occasions: { de: [], en: [] },
      comfort: comfort([], []),
      services: [],
    }
  );
}

export const codeForSlug = (slug: string, codes: string[], locale: 'de' | 'en') => codes.find((code) => fleetSlug(code, locale) === slug) ?? null;
