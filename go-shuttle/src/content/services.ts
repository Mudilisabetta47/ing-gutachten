import type { Silhouette } from '@/components/brand/vehicle-art';
import type { IconName } from '@/components/ui/icon';

type L<T = string> = { de: T; en: T };
type Pair = [string, string];

export type Service = {
  key: string;
  slug: L;
  icon: IconName;
  silhouette: Silhouette;
  motif: 'city' | 'runway' | 'office' | 'vip' | 'hotel' | 'expo' | 'event' | 'wedding' | 'highway' | 'hours' | 'commute' | 'stage' | 'custom';
  trip: 'one_way' | 'return' | 'hourly';
  /** Services that start with an enquiry rather than an instant price. */
  requestOnly?: boolean;
  title: L;
  teaser: L;
  intro: L;
  highlights: L<Pair[]>;
  occasions: L<string[]>;
  faq: L<Pair[]>;
  related: string[];
};

export const services: Service[] = [
  {
    key: 'chauffeur',
    slug: { de: 'chauffeurservice', en: 'chauffeur-service' },
    icon: 'steering',
    silhouette: 'limousine',
    motif: 'city',
    trip: 'hourly',
    title: { de: 'Chauffeurservice', en: 'Chauffeur service' },
    teaser: {
      de: 'Ein Fahrer, ein Fahrzeug, Ihr Tagesplan – für Termine, die ineinandergreifen.',
      en: 'One driver, one vehicle, your schedule – for days with back-to-back appointments.',
    },
    intro: {
      de: 'Beim Chauffeurservice buchen Sie nicht eine Strecke, sondern Zeit mit Fahrer. Sie bestimmen Reihenfolge und Wartepunkte, wir halten das Fahrzeug bereit – vom ersten Termin bis zur Rückfahrt am Abend.',
      en: 'With our chauffeur service you book time with a driver rather than a single route. You decide the order and the waiting points; we keep the car ready – from your first meeting to the drive home.',
    },
    highlights: {
      de: [
        ['Fahrzeug bleibt vor Ort', 'Unterlagen und Gepäck können während Ihrer Termine im Wagen bleiben.'],
        ['Flexible Reihenfolge', 'Ändert sich der Tag, stimmen Sie die nächste Station direkt mit Fahrer oder Disposition ab.'],
        ['Transparente Abrechnung', 'Stundenpreis mit enthaltenen Kilometern; Mehrkilometer sind vorab ausgewiesen.'],
      ],
      en: [
        ['The car stays with you', 'Documents and luggage can remain on board during your appointments.'],
        ['Flexible sequence', 'If the day changes, agree the next stop with your driver or dispatch.'],
        ['Transparent billing', 'Hourly rate including kilometres; extra kilometres are stated in advance.'],
      ],
    },
    occasions: {
      de: ['Roadshows und Investorentermine', 'Aufsichtsrats- und Gremientage', 'Standortbesichtigungen mit mehreren Stationen', 'Private Tage mit Arztterminen oder Behördengängen'],
      en: ['Roadshows and investor meetings', 'Board and committee days', 'Site visits with several stops', 'Private days with medical or official appointments'],
    },
    faq: {
      de: [
        ['Wie lange kann ich mindestens buchen?', 'Die Mindestdauer wird im Buchungsschritt angezeigt; sie ist zentral konfiguriert.'],
        ['Kann ich die Buchung vor Ort verlängern?', 'Sprechen Sie Ihren Fahrer an – die Disposition prüft, ob Fahrzeug und Fahrer anschließend frei sind.'],
      ],
      en: [
        ['What is the minimum booking time?', 'The minimum duration is shown during booking; it is configured centrally.'],
        ['Can I extend on the day?', 'Ask your driver – dispatch checks whether vehicle and driver are still free.'],
      ],
    },
    related: ['hourly', 'business', 'vip'],
  },
  {
    key: 'airport',
    slug: { de: 'flughafentransfer', en: 'airport-transfer' },
    icon: 'plane',
    silhouette: 'sedan',
    motif: 'runway',
    trip: 'one_way',
    title: { de: 'Flughafentransfer', en: 'Airport transfer' },
    teaser: {
      de: 'Zum Abflug ohne Parkplatzsuche, nach der Landung ohne Warteschlange.',
      en: 'To departures without parking, from arrivals without queuing.',
    },
    intro: {
      de: 'Ob Bremen, Hamburg oder Hannover: Wir holen Sie zu Hause, im Büro oder im Hotel ab und bringen Sie zum Terminal. Bei Ankünften hilft die Flugnummer, Verschiebungen zu berücksichtigen; optional empfängt Sie der Fahrer mit Namensschild.',
      en: 'Bremen, Hamburg or Hanover: we collect you from home, office or hotel and take you to the terminal. On arrival the flight number helps us account for delays; optionally your driver meets you with a name sign.',
    },
    highlights: {
      de: [
        ['Flugnummer hinterlegen', 'Die Disposition sieht Ihren Flug und kann die Abholung anpassen.'],
        ['Meet & Greet', 'Auf Wunsch Empfang in der Ankunftshalle statt Treffpunkt am Vorfeld.'],
        ['Gepäck einplanen', 'Die Klasse richtet sich nach Personen und Koffern – beides fragen wir vorab.'],
      ],
      en: [
        ['Add your flight number', 'Dispatch sees your flight and can adjust the pickup.'],
        ['Meet & greet', 'If you wish, we meet you in the arrivals hall instead of at the kerb.'],
        ['Plan the luggage', 'The class depends on passengers and suitcases – we ask for both up front.'],
      ],
    },
    occasions: {
      de: ['Frühe Abflüge ab Hamburg oder Bremen', 'Geschäftsreisende mit festem Terminplan', 'Familien mit Kindersitzen und Gepäck', 'Gäste, die abgeholt werden sollen'],
      en: ['Early departures from Hamburg or Bremen', 'Business travellers on a fixed schedule', 'Families with child seats and luggage', 'Guests who need to be met'],
    },
    faq: {
      de: [
        ['Was passiert bei Verspätung?', 'Geben Sie die Flugnummer an und halten Sie Ihr Telefon erreichbar. Freie Wartezeit und Konditionen stehen in den Stornierungs- und Beförderungsbedingungen.'],
        ['Fallen Flughafengebühren an?', 'Falls ja, werden sie im Preis als eigene Position ausgewiesen.'],
      ],
      en: [
        ['What if my flight is delayed?', 'Provide the flight number and keep your phone reachable. Free waiting time and terms are set out in our conditions.'],
        ['Are there airport fees?', 'If so, they appear as a separate line in your price.'],
      ],
    },
    related: ['business', 'hotel', 'long-distance'],
  },
  {
    key: 'business',
    slug: { de: 'business-transfer', en: 'business-transfer' },
    icon: 'briefcase',
    silhouette: 'sedan',
    motif: 'office',
    trip: 'one_way',
    title: { de: 'Business-Transfer', en: 'Business transfer' },
    teaser: {
      de: 'Ruhige Fahrzeit für Vorbereitung und Telefonate zwischen zwei Terminen.',
      en: 'Quiet travel time to prepare and take calls between two meetings.',
    },
    intro: {
      de: 'Der Business-Transfer verbindet Büro, Bahnhof, Flughafen und Kundentermin. Mit Firmenkonto landen Kostenstelle und Rechnung automatisch dort, wo die Buchhaltung sie braucht.',
      en: 'The business transfer links office, station, airport and client meeting. With a company account, cost centre and invoice go straight to where accounting needs them.',
    },
    highlights: {
      de: [
        ['Buchung durch die Assistenz', 'Fahrten für Kolleginnen, Kollegen und Gäste in einem Schritt.'],
        ['Kostenstellen', 'Jede Fahrt ist zugeordnet und später exportierbar.'],
        ['Sammelrechnung', 'Für freigeschaltete Unternehmen monatlich statt Einzelbelege.'],
      ],
      en: [
        ['Booked by your assistant', 'Arrange rides for colleagues and guests in one step.'],
        ['Cost centres', 'Every ride is assigned and can be exported later.'],
        ['Monthly statement', 'For approved companies, one invoice instead of many receipts.'],
      ],
    },
    occasions: {
      de: ['Kundentermine in Bremen, Hamburg und Hannover', 'Wege zwischen Werk und Verwaltung', 'Anreise von Bewerberinnen und Gästen', 'Abendtermine ohne Parkplatzfrage'],
      en: ['Client meetings in Bremen, Hamburg and Hanover', 'Between plant and head office', 'Travel for candidates and visitors', 'Evening events without parking worries'],
    },
    faq: {
      de: [
        ['Brauchen wir ein Firmenkonto?', 'Nein. Es lohnt sich aber für Kostenstellen, Freigaben und monatliche Abrechnung.'],
        ['Kann ich auf Rechnung zahlen?', 'Nach Prüfung und Freischaltung des Firmenkontos.'],
      ],
      en: [
        ['Do we need a company account?', 'No. It pays off for cost centres, approvals and monthly billing, though.'],
        ['Can we pay by invoice?', 'After the company account has been reviewed and enabled.'],
      ],
    },
    related: ['airport', 'staff-shuttle', 'trade-fair'],
  },
  {
    key: 'vip',
    slug: { de: 'vip-transfer', en: 'vip-transfer' },
    icon: 'star',
    silhouette: 'limousine',
    motif: 'vip',
    trip: 'one_way',
    title: { de: 'VIP-Transfer', en: 'VIP transfer' },
    teaser: {
      de: 'Für Gäste, bei denen Diskretion und Ablauf stimmen müssen.',
      en: 'For guests where discretion and timing have to be right.',
    },
    intro: {
      de: 'Beim VIP-Transfer stimmen wir Ablauf, Treffpunkt und Ansprechperson vorab ab. Namen erscheinen nur dort, wo sie für die Fahrt gebraucht werden; Sonderwünsche halten wir in der Buchung fest.',
      en: 'For VIP transfers we agree procedure, meeting point and contact person in advance. Names appear only where the ride requires them; special requests are recorded with the booking.',
    },
    highlights: {
      de: [
        ['First Class und VIP Van', 'Obere Klassen für Einzelgäste oder kleine Delegationen.'],
        ['Feste Ansprechperson', 'Änderungen laufen über die Disposition – nicht über den Gast.'],
        ['Diskretion', 'Zugriff auf Fahrtdaten nur für berechtigte Rollen, protokolliert im System.'],
      ],
      en: [
        ['First class and VIP van', 'Upper classes for single guests or small delegations.'],
        ['One point of contact', 'Changes go through dispatch – never through your guest.'],
        ['Discretion', 'Ride data is visible to authorised roles only, and access is logged.'],
      ],
    },
    occasions: {
      de: ['Vorstände und Delegationen', 'Ehrengäste bei Veranstaltungen', 'Persönlichkeiten aus Kultur und Sport', 'Besondere private Anlässe'],
      en: ['Executives and delegations', 'Guests of honour at events', 'People from arts and sport', 'Special private occasions'],
    },
    faq: {
      de: [
        ['Kann ein bestimmtes Fahrzeug zugesagt werden?', 'Wir sagen die Klasse verbindlich zu. Ein bestimmtes Modell nur nach ausdrücklicher Bestätigung.'],
        ['Begleitet der Fahrer mit Schild?', 'Ja, wenn Sie Meet & Greet buchen.'],
      ],
      en: [
        ['Can you guarantee a specific car?', 'We guarantee the class. A specific model only if explicitly confirmed.'],
        ['Will the driver meet with a sign?', 'Yes, if you book meet & greet.'],
      ],
    },
    related: ['artists', 'chauffeur', 'event-shuttle'],
  },
  {
    key: 'hotel',
    slug: { de: 'hoteltransfer', en: 'hotel-transfer' },
    icon: 'hotel',
    silhouette: 'van',
    motif: 'hotel',
    trip: 'one_way',
    title: { de: 'Hoteltransfer', en: 'Hotel transfer' },
    teaser: {
      de: 'Gästefahrten, die Ihre Rezeption mit wenigen Klicks anlegt.',
      en: 'Guest rides your front desk can arrange in a few clicks.',
    },
    intro: {
      de: 'Hotels buchen über das Firmenportal für ihre Gäste: Ankunft am Flughafen, Fahrt zum Bahnhof oder Abendtransfer zum Restaurant. Der Gast erhält die Fahrtinformationen, abgerechnet wird wahlweise mit dem Haus.',
      en: 'Hotels book for their guests through the company portal: airport arrivals, station runs or evening transfers to a restaurant. The guest receives the ride details; billing can go to the hotel.',
    },
    highlights: {
      de: [
        ['Buchen für Dritte', 'Gastname und Telefonnummer getrennt von der buchenden Person.'],
        ['Kosten zuordnen', 'Zimmer oder Abteilung als Kostenstelle führen.'],
        ['API möglich', 'Buchungen direkt aus dem eigenen System anlegen.'],
      ],
      en: [
        ['Book on behalf', 'Guest name and phone are kept separate from the person booking.'],
        ['Allocate costs', 'Use room or department as a cost centre.'],
        ['API available', 'Create bookings straight from your own system.'],
      ],
    },
    occasions: {
      de: ['Ankunft und Abreise internationaler Gäste', 'Tagungsgäste vom Bahnhof', 'Transfers zu Messe oder Konzerthaus', 'Kreuzfahrtgäste vor und nach der Reise'],
      en: ['Arrivals and departures of international guests', 'Conference guests from the station', 'Transfers to trade fair or concert hall', 'Cruise guests before and after their voyage'],
    },
    faq: {
      de: [
        ['Sieht der Gast den Preis?', 'Nur, wenn die Rechnung an ihn geht. Bei Abrechnung mit dem Hotel erhält er die Fahrtdaten.'],
        ['Geht das auch kurzfristig?', 'Innerhalb der angezeigten Vorlaufzeit online; darunter bitte telefonisch.'],
      ],
      en: [
        ['Does the guest see the price?', 'Only if the invoice goes to them. If billed to the hotel, they just receive the ride details.'],
        ['What about short notice?', 'Online within the shown lead time; below that, please call.'],
      ],
    },
    related: ['airport', 'business', 'vip'],
  },
  {
    key: 'trade-fair',
    slug: { de: 'messetransfer', en: 'trade-fair-transfer' },
    icon: 'expo',
    silhouette: 'van',
    motif: 'expo',
    trip: 'return',
    title: { de: 'Messetransfer', en: 'Trade fair transfer' },
    teaser: {
      de: 'An Messetagen pünktlich am richtigen Eingang – und abends zurück.',
      en: 'On fair days, at the right entrance on time – and back in the evening.',
    },
    intro: {
      de: 'Messegelände in Hannover, Hamburg oder Düsseldorf haben mehrere Eingänge und an Spitzentagen dichten Verkehr. Wir planen Puffer ein, stimmen den Zustiegspunkt ab und fahren auf Wunsch den ganzen Messezeitraum für Ihr Standteam.',
      en: 'Exhibition grounds in Hanover, Hamburg or Düsseldorf have several entrances and heavy traffic on peak days. We plan buffers, agree the pickup point and can serve your stand team for the whole fair.',
    },
    highlights: {
      de: [
        ['Hin und zurück', 'Morgens zum Stand, abends ins Hotel – als eine Buchung.'],
        ['Teamfahrten', 'Business Van für das Standteam mit Gepäck und Material.'],
        ['Kundenabholung', 'Ihre Gäste werden am Bahnhof oder Flughafen empfangen.'],
      ],
      en: [
        ['There and back', 'To the stand in the morning, to the hotel at night – one booking.'],
        ['Team rides', 'A business van for your stand team, with luggage and material.'],
        ['Client pickup', 'We meet your guests at station or airport.'],
      ],
    },
    occasions: {
      de: ['HANNOVER MESSE und Fachmessen in Laatzen', 'Messen in den Hamburger Messehallen', 'Kongresse im CCH', 'Fachmessen in Düsseldorf und Frankfurt'],
      en: ['HANNOVER MESSE and shows in Laatzen', 'Fairs at Hamburg Messe', 'Congresses at CCH', 'Trade shows in Düsseldorf and Frankfurt'],
    },
    faq: {
      de: [
        ['Sind Sie Partner der Messegesellschaften?', 'Nein. GO-SHUTTLE ist ein unabhängiger Fahrdienst; wir halten an den regulären Vorfahrten.'],
        ['Kann ich mehrere Tage buchen?', 'Ja, als einzelne Buchungen oder als individuelles Angebot.'],
      ],
      en: [
        ['Are you an official partner of the fairs?', 'No. GO-SHUTTLE is an independent ride service and uses the regular drop-off points.'],
        ['Can I book several days?', 'Yes, as separate bookings or as a tailored quote.'],
      ],
    },
    related: ['event-shuttle', 'business', 'hotel'],
  },
  {
    key: 'event-shuttle',
    slug: { de: 'event-shuttle', en: 'event-shuttle' },
    icon: 'shuttle',
    silhouette: 'van',
    motif: 'event',
    trip: 'one_way',
    requestOnly: true,
    title: { de: 'Event-Shuttle', en: 'Event shuttle' },
    teaser: {
      de: 'Taktfahrten und Gästetransfers für Veranstaltungen, geplant mit Ihrem Ablauf.',
      en: 'Scheduled runs and guest transfers, planned around your programme.',
    },
    intro: {
      de: 'Für Firmenfeiern, Kongresse und Festivals planen wir Shuttles nach Ihrem Programm: Abfahrtsfenster, Haltepunkte, Personenzahl. Sie erhalten ein Angebot, wir disponieren Fahrzeuge und Fahrer im System mit Konfliktprüfung.',
      en: 'For company events, congresses and festivals we plan shuttles around your programme: departure windows, stops, head count. You receive a quote and we schedule vehicles and drivers with conflict checks.',
    },
    highlights: {
      de: [
        ['Planung nach Programm', 'Wellen statt Einzelfahrten – passend zu Beginn und Ende.'],
        ['Ein Ansprechpunkt', 'Änderungen am Ablauf gehen direkt an die Disposition.'],
        ['Live-Überblick', 'Die Leitstelle sieht den Status jeder Fahrt während des Events.'],
      ],
      en: [
        ['Planned around your programme', 'Waves rather than single rides, matching start and finish.'],
        ['One contact', 'Changes to the programme go straight to dispatch.'],
        ['Live overview', 'Our control room sees every ride status during the event.'],
      ],
    },
    occasions: {
      de: ['Jubiläen und Firmenfeste', 'Mehrtägige Kongresse', 'Preisverleihungen und Galas', 'Werksführungen für Besuchergruppen'],
      en: ['Anniversaries and company parties', 'Multi-day congresses', 'Award ceremonies and galas', 'Factory tours for visitor groups'],
    },
    faq: {
      de: [
        ['Ab wie vielen Personen lohnt sich ein Shuttle?', 'Sobald mehr als eine Fahrt gleichzeitig nötig ist, planen wir mit Ihnen den Takt.'],
        ['Gibt es Busse?', 'Die Plattform plant Pkw und Vans. Größere Fahrzeuge nur, wenn wir sie im Angebot ausdrücklich nennen.'],
      ],
      en: [
        ['From how many people is a shuttle worthwhile?', 'As soon as more than one ride is needed at once, we plan the rotation with you.'],
        ['Do you offer coaches?', 'The platform schedules cars and vans. Larger vehicles only if explicitly named in your quote.'],
      ],
    },
    related: ['trade-fair', 'staff-shuttle', 'custom'],
  },
  {
    key: 'wedding',
    slug: { de: 'hochzeitsfahrten', en: 'wedding-rides' },
    icon: 'rings',
    silhouette: 'limousine',
    motif: 'wedding',
    trip: 'hourly',
    title: { de: 'Hochzeitsfahrten', en: 'Wedding rides' },
    teaser: {
      de: 'Ein ruhiger Moment zwischen Standesamt, Trauung und Feier.',
      en: 'A calm moment between registry office, ceremony and reception.',
    },
    intro: {
      de: 'Am Hochzeitstag zählt jeder Moment. Wir fahren das Brautpaar stundenweise oder bringen Gäste zwischen Hotel, Trauung und Feier – mit abgestimmter Route, Zeitpuffern für Fotos und Platz für das Kleid.',
      en: 'On a wedding day every moment counts. We drive the couple by the hour or move guests between hotel, ceremony and reception – with an agreed route, time for photos and room for the dress.',
    },
    highlights: {
      de: [
        ['Stundenbuchung', 'Fahrzeug und Fahrer bleiben für Fotostopps bei Ihnen.'],
        ['Gästetransfer', 'Vans für Familie und Trauzeugen.'],
        ['Absprache vorab', 'Wünsche zu Route, Ankunft und Schmuck halten wir in der Buchung fest.'],
      ],
      en: [
        ['Hourly booking', 'Car and driver stay with you for photo stops.'],
        ['Guest transfers', 'Vans for family and witnesses.'],
        ['Agreed in advance', 'Route, arrival and decoration wishes are recorded with your booking.'],
      ],
    },
    occasions: {
      de: ['Standesamtliche Trauung', 'Kirchliche oder freie Trauung', 'Fotofahrt zwischen Trauung und Feier', 'Nachtfahrt der Gäste ins Hotel'],
      en: ['Civil ceremony', 'Church or humanist ceremony', 'Photo drive before the reception', 'Late-night guest transfers'],
    },
    faq: {
      de: [
        ['Darf das Auto geschmückt werden?', 'Nach Absprache, sofern Lack und Sicht nicht beeinträchtigt werden.'],
        ['Ist ein bestimmtes Modell möglich?', 'Fragen Sie es als individuellen Wunsch an; wir bestätigen nur, was tatsächlich verfügbar ist.'],
      ],
      en: [
        ['May the car be decorated?', 'By arrangement, provided paintwork and visibility are not affected.'],
        ['Can we request a specific model?', 'Add it as a request; we only confirm what is actually available.'],
      ],
    },
    related: ['hourly', 'vip', 'event-shuttle'],
  },
  {
    key: 'long-distance',
    slug: { de: 'fernstreckentransfer', en: 'long-distance-transfer' },
    icon: 'road',
    silhouette: 'sedan',
    motif: 'highway',
    trip: 'one_way',
    title: { de: 'Fernstreckentransfer', en: 'Long-distance transfer' },
    teaser: {
      de: 'Von Bremen nach Berlin oder Frankfurt – von Tür zu Tür, ohne Umsteigen.',
      en: 'Bremen to Berlin or Frankfurt – door to door, no changes.',
    },
    intro: {
      de: 'Auf langen Strecken ist die Fahrzeit Arbeits- oder Ruhezeit. Wir planen die Route einschließlich Zwischenstopps; ab einer konfigurierten Distanz erstellt die Disposition ein individuelles Angebot.',
      en: 'On long journeys, travel time is working or resting time. We plan the route including stops; beyond a configured distance, dispatch prepares an individual quote.',
    },
    highlights: {
      de: [
        ['Tür zu Tür', 'Keine Anschlüsse, keine Gepäckwege.'],
        ['Zwischenstopps', 'Mitreisende unterwegs aufnehmen – direkt in der Buchung.'],
        ['Fahrzeitregeln', 'Die Planung berücksichtigt Pausen und Verfügbarkeit des Fahrers.'],
      ],
      en: [
        ['Door to door', 'No connections, no dragging luggage.'],
        ['Stops en route', 'Pick up fellow travellers – right in the booking.'],
        ['Driving hours', 'Planning takes breaks and driver availability into account.'],
      ],
    },
    occasions: {
      de: ['Bahnstreik oder ausgefallene Flüge', 'Termine abseits des Fernverkehrs', 'Umzug von Personen mit viel Gepäck', 'Anreise zu Kreuzfahrtterminals'],
      en: ['Rail strikes or cancelled flights', 'Destinations off the rail network', 'Relocating with plenty of luggage', 'Getting to cruise terminals'],
    },
    faq: {
      de: [
        ['Zahle ich die Rückfahrt des Fahrzeugs?', 'Leerfahrtkosten werden, falls sie anfallen, als eigene Position ausgewiesen.'],
        ['Fahren Sie ins Ausland?', 'Auf Anfrage; wir prüfen Genehmigung und Versicherung im Einzelfall.'],
      ],
      en: [
        ['Do I pay for the return leg?', 'Where empty-running costs apply, they are shown as a separate line.'],
        ['Do you travel abroad?', 'On request; we check licensing and insurance case by case.'],
      ],
    },
    related: ['airport', 'business', 'chauffeur'],
  },
  {
    key: 'hourly',
    slug: { de: 'stundenbuchung', en: 'hourly-booking' },
    icon: 'hourglass',
    silhouette: 'limousine',
    motif: 'hours',
    trip: 'hourly',
    title: { de: 'Stundenweise Fahrzeugbuchung', en: 'Book by the hour' },
    teaser: {
      de: 'Fahrzeug mit Fahrer für ein Zeitfenster – Sie bestimmen die Route.',
      en: 'A car with driver for a time window – you set the route.',
    },
    intro: {
      de: 'Sie wissen, wann Sie den Wagen brauchen, aber nicht jede Station? Dann buchen Sie Stunden. Im Preis sind Kilometer pro Stunde enthalten; die Konditionen stehen vor der Bestätigung fest.',
      en: 'You know when you need the car but not every stop? Book hours instead. A kilometre allowance per hour is included; terms are fixed before you confirm.',
    },
    highlights: {
      de: [
        ['Ab Mindestdauer', 'Stunden frei wählbar oberhalb der Mindestdauer.'],
        ['Inklusivkilometer', 'Je Stunde enthalten; Mehrkilometer zum ausgewiesenen Satz.'],
        ['Alle Klassen', 'Von Economy bis VIP Van.'],
      ],
      en: [
        ['Minimum duration', 'Choose any number of hours above the minimum.'],
        ['Included kilometres', 'Per hour; extra distance at the stated rate.'],
        ['All classes', 'From economy to VIP van.'],
      ],
    },
    occasions: {
      de: ['Einkaufs- oder Besichtigungstouren', 'Drehtage und Produktionen', 'Messetage mit wechselnden Terminen', 'Abendprogramme mit mehreren Stationen'],
      en: ['Shopping or sightseeing tours', 'Shoot days and productions', 'Fair days with changing appointments', 'Evenings with several venues'],
    },
    faq: {
      de: [['Wird angefangene Zeit berechnet?', 'Die Abrechnungsregel steht in den Beförderungsbedingungen.']],
      en: [['Are started hours charged?', 'The billing rule is set out in the conditions of carriage.']],
    },
    related: ['chauffeur', 'wedding', 'artists'],
  },
  {
    key: 'staff-shuttle',
    slug: { de: 'mitarbeitershuttle', en: 'staff-shuttle' },
    icon: 'users',
    silhouette: 'van',
    motif: 'commute',
    trip: 'one_way',
    requestOnly: true,
    title: { de: 'Mitarbeitershuttle', en: 'Staff shuttle' },
    teaser: {
      de: 'Wiederkehrende Fahrten zum Werk, zum Lager oder zwischen Standorten.',
      en: 'Recurring rides to plant, warehouse or between sites.',
    },
    intro: {
      de: 'Schichtbeginn vor dem ersten Bus, Gewerbegebiet ohne Anschluss: Wir planen wiederkehrende Fahrten mit festen Haltepunkten und rechnen über Kostenstellen ab.',
      en: 'Shifts starting before the first bus, business parks without a connection: we plan recurring rides with fixed stops and bill by cost centre.',
    },
    highlights: {
      de: [
        ['Feste Haltepunkte', 'Mehrere Zustiege in einer Fahrt.'],
        ['Wiederholbuchungen', 'Bestehende Fahrten mit neuem Datum in einem Schritt anlegen.'],
        ['Auswertung', 'Fahrten und Kosten je Kostenstelle exportieren.'],
      ],
      en: [
        ['Fixed stops', 'Several pickups in one ride.'],
        ['Repeat bookings', 'Re-create existing rides with a new date in one step.'],
        ['Reporting', 'Export rides and costs per cost centre.'],
      ],
    },
    occasions: {
      de: ['Früh- und Nachtschichten', 'Saisonkräfte', 'Standortwechsel während Umbauten', 'Anbindung an den Bahnhof'],
      en: ['Early and night shifts', 'Seasonal staff', 'Site moves during refurbishment', 'Link to the railway station'],
    },
    faq: {
      de: [['Gibt es Rahmenverträge?', 'Konditionen werden im Firmenkonto hinterlegt – inklusive Festpreisstrecken.']],
      en: [['Are framework agreements possible?', 'Terms are stored in the company account, including fixed-price routes.']],
    },
    related: ['business', 'event-shuttle', 'custom'],
  },
  {
    key: 'artists',
    slug: { de: 'kuenstler-personentransport', en: 'artist-transport' },
    icon: 'mic',
    silhouette: 'vipvan',
    motif: 'stage',
    trip: 'one_way',
    title: { de: 'Künstler- und Personentransport', en: 'Artist and crew transport' },
    teaser: {
      de: 'Abholung, Soundcheck, Bühne, Hotel – nach Ihrem Call Sheet.',
      en: 'Pickup, soundcheck, stage, hotel – following your call sheet.',
    },
    intro: {
      de: 'Für Künstlerinnen, Künstler und Produktionsteams zählen Zeiten und Zugänge. Wir fahren nach Ablaufplan, nehmen Instrumentenkoffer als Sondergepäck auf und halten Änderungen mit dem Tourmanagement abgestimmt.',
      en: 'For artists and production teams, timings and access points matter. We drive to the running order, carry instrument cases as special luggage and keep changes aligned with tour management.',
    },
    highlights: {
      de: [
        ['VIP Van mit Sichtschutz', 'Wenn die Klasse verfügbar ist, mit getönten Scheiben.'],
        ['Sondergepäck', 'Instrumente und Cases vorab angeben.'],
        ['Buchung durch Agenturen', 'Über das Firmenportal mit eigenen Kostenstellen je Produktion.'],
      ],
      en: [
        ['VIP van with privacy', 'Tinted windows where the class is available.'],
        ['Special luggage', 'Declare instruments and cases in advance.'],
        ['Agency bookings', 'Via the company portal with a cost centre per production.'],
      ],
    },
    occasions: {
      de: ['Konzerte und Festivals', 'Theater- und Filmproduktionen', 'Lesereisen und Talkshows', 'Sportteams und Delegationen'],
      en: ['Concerts and festivals', 'Theatre and film productions', 'Book tours and talk shows', 'Sports teams and delegations'],
    },
    faq: {
      de: [['Können Änderungen nachts erfolgen?', 'Die Erreichbarkeit der Disposition während Ihres Auftrags vereinbaren wir im Angebot.']],
      en: [['Can changes be made at night?', 'Dispatch availability during your job is agreed in the quote.']],
    },
    related: ['vip', 'event-shuttle', 'hourly'],
  },
  {
    key: 'custom',
    slug: { de: 'individuelle-mobilitaetsloesungen', en: 'tailored-mobility' },
    icon: 'sliders',
    silhouette: 'van',
    motif: 'custom',
    trip: 'one_way',
    requestOnly: true,
    title: { de: 'Individuelle Mobilitätslösungen', en: 'Tailored mobility solutions' },
    teaser: {
      de: 'Was in kein Formular passt, planen wir gemeinsam.',
      en: 'What does not fit a form, we plan together.',
    },
    intro: {
      de: 'Dauerhafte Fahrdienste, Kombinationen aus Transfer und Bereitschaft, besondere Anforderungen an Ablauf oder Fahrzeug: Beschreiben Sie den Bedarf, wir erstellen ein Angebot mit klaren Positionen.',
      en: 'Ongoing driving services, transfers combined with standby, special requirements for process or vehicle: describe what you need and we prepare an itemised quote.',
    },
    highlights: {
      de: [
        ['Angebot statt Pauschale', 'Jede Position nachvollziehbar.'],
        ['Rahmenkonditionen', 'Tarife und Festpreisstrecken im Firmenkonto.'],
        ['Integration', 'Buchungen und Status per API.'],
      ],
      en: [
        ['A quote, not a flat fee', 'Every line item is traceable.'],
        ['Framework terms', 'Rates and fixed routes in your company account.'],
        ['Integration', 'Bookings and status via API.'],
      ],
    },
    occasions: {
      de: ['Pendelverkehr während Projektphasen', 'Fahrdienste für Beiräte', 'Begleitfahrten mit mehreren Fahrzeugen', 'Wiederkehrende Arzt- oder Reha-Fahrten ohne medizinische Betreuung'],
      en: ['Shuttles during project phases', 'Driving services for advisory boards', 'Convoys with several vehicles', 'Recurring clinic visits without medical care'],
    },
    faq: {
      de: [['Übernehmen Sie Krankenfahrten mit Kassenabrechnung?', 'Nein, eine Abrechnung mit Krankenkassen ist nicht Teil der Plattform.']],
      en: [['Do you bill health insurers?', 'No, billing health insurers is not part of the platform.']],
    },
    related: ['staff-shuttle', 'chauffeur', 'event-shuttle'],
  },
];

export const serviceByKey = (key: string) => services.find((s) => s.key === key);
export const serviceBySlug = (slug: string, locale: 'de' | 'en') => services.find((s) => s.slug[locale] === slug);
