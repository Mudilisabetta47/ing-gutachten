/**
 * City pages. Each text is written for its city; none of them claims a local
 * branch. Coordinates drive the service-area map and routing suggestions.
 */
type L<T = string> = { de: T; en: T };
type Pair = [string, string];

export type City = {
  key: string;
  slug: L;
  name: L;
  lat: number;
  lng: number;
  /** Part of the Northern German focus region. */
  core: boolean;
  headline: L;
  intro: L;
  routes: L<Pair[]>;
  airports: string[];
  services: string[];
};

export const cities: City[] = [
  {
    key: 'bremen',
    slug: { de: 'bremen', en: 'bremen' },
    name: { de: 'Bremen', en: 'Bremen' },
    lat: 53.0793,
    lng: 8.8017,
    core: true,
    headline: { de: 'Chauffeurfahrten in Bremen', en: 'Chauffeur rides in Bremen' },
    intro: {
      de: 'Bremen ist kompakt – vom Flughafen in Neuenland sind es nur wenige Kilometer bis zum Marktplatz. Schwierig wird es eher bei Terminketten zwischen Überseestadt, Technologiepark an der Universität und den Werken im Osten der Stadt, oder wenn die Messehallen an der Bürgerweide gut besucht sind.',
      en: 'Bremen is compact – the airport in Neuenland is only a few kilometres from the market square. The challenge is chaining appointments between Überseestadt, the technology park by the university and the plants in the east, or busy days at the halls on Bürgerweide.',
    },
    routes: {
      de: [
        ['Innenstadt → Flughafen Bremen (BRE)', 'Kurze Fahrt, bei Frühflügen dennoch mit Puffer für die Sicherheitskontrolle planen.'],
        ['Bremen → Flughafen Hamburg (HAM)', 'Rund 120 km über die A1; Stauzeiten rund um das Buchholzer Dreieck einrechnen.'],
        ['Bremen Hbf → Überseestadt', 'Direkt vom ICE zu Büros und Veranstaltungsorten am Europahafen.'],
      ],
      en: [
        ['City centre → Bremen Airport (BRE)', 'A short drive; still allow time for security on early flights.'],
        ['Bremen → Hamburg Airport (HAM)', 'About 120 km on the A1; allow for queues around the Buchholz junction.'],
        ['Bremen main station → Überseestadt', 'Straight from the train to offices and venues at Europahafen.'],
      ],
    },
    airports: ['BRE', 'HAM', 'HAJ'],
    services: ['airport', 'business', 'chauffeur', 'trade-fair'],
  },
  {
    key: 'hamburg',
    slug: { de: 'hamburg', en: 'hamburg' },
    name: { de: 'Hamburg', en: 'Hamburg' },
    lat: 53.5511,
    lng: 9.9937,
    core: true,
    headline: { de: 'Chauffeurfahrten in Hamburg', en: 'Chauffeur rides in Hamburg' },
    intro: {
      de: 'In Hamburg entscheidet die Elbe über die Fahrzeit. Wer von der HafenCity nach Finkenwerder oder von Harburg nach Fuhlsbüttel will, plant mit Brücken, Tunnel und Baustellen. Dazu kommen Kreuzfahrtanläufe, Konzerte in der Elbphilharmonie und Kongresse im CCH.',
      en: 'In Hamburg the Elbe decides journey times. HafenCity to Finkenwerder or Harburg to Fuhlsbüttel means planning around bridges, the tunnel and roadworks. Then there are cruise calls, concerts at the Elbphilharmonie and congresses at CCH.',
    },
    routes: {
      de: [
        ['Flughafen Hamburg (HAM) → HafenCity', 'Mit Namensschild in der Ankunft, weiter zu Hotel oder Büro.'],
        ['Hotel → Kreuzfahrtterminal', 'Gepäckstarke Fahrten – Business Van oft die passende Klasse.'],
        ['Hamburg → Bremen oder Hannover', 'Direkt, wenn der Bahnfahrplan nicht zum Termin passt.'],
      ],
      en: [
        ['Hamburg Airport (HAM) → HafenCity', 'Met with a name sign, then on to hotel or office.'],
        ['Hotel → cruise terminal', 'Luggage-heavy runs – a business van is often the right class.'],
        ['Hamburg → Bremen or Hanover', 'Direct when the train timetable does not fit.'],
      ],
    },
    airports: ['HAM', 'BRE'],
    services: ['airport', 'vip', 'hotel', 'event-shuttle'],
  },
  {
    key: 'hannover',
    slug: { de: 'hannover', en: 'hanover' },
    name: { de: 'Hannover', en: 'Hanover' },
    lat: 52.3759,
    lng: 9.732,
    core: true,
    headline: { de: 'Chauffeurfahrten in Hannover', en: 'Chauffeur rides in Hanover' },
    intro: {
      de: 'Hannover hat zwei Takte: den Alltag und die Messezeit. Wenn das Gelände in Laatzen voll ist, füllen sich Messeschnellweg und Stadtbahnen; wir planen dann großzügiger und stimmen den Haltepunkt am passenden Eingang ab.',
      en: 'Hanover runs at two speeds: everyday and trade-fair time. When the grounds in Laatzen are full, the Messeschnellweg and trams fill up; we plan more generously and agree the drop-off at the right entrance.',
    },
    routes: {
      de: [
        ['Flughafen Hannover (HAJ) → Messegelände', 'Von Langenhagen quer durch die Stadt nach Laatzen.'],
        ['Hannover Hbf → ZAG Arena', 'Für Konzerte, Sport und Firmenevents.'],
        ['Hannover → Wolfsburg oder Braunschweig', 'Werks- und Forschungstermine im östlichen Niedersachsen.'],
      ],
      en: [
        ['Hanover Airport (HAJ) → exhibition grounds', 'From Langenhagen across town to Laatzen.'],
        ['Hanover main station → ZAG Arena', 'For concerts, sport and company events.'],
        ['Hanover → Wolfsburg or Braunschweig', 'Plant and research appointments in eastern Lower Saxony.'],
      ],
    },
    airports: ['HAJ', 'HAM', 'BRE'],
    services: ['trade-fair', 'airport', 'business', 'staff-shuttle'],
  },
  {
    key: 'oldenburg',
    slug: { de: 'oldenburg', en: 'oldenburg' },
    name: { de: 'Oldenburg', en: 'Oldenburg' },
    lat: 53.1435,
    lng: 8.2146,
    core: true,
    headline: { de: 'Transfers ab Oldenburg', en: 'Transfers from Oldenburg' },
    intro: {
      de: 'Oldenburg liegt ohne eigenen Linienflughafen zwischen Bremen und der Küste. Die meisten Flugreisen beginnen deshalb auf der A28 und A29 – und ein Fahrer erspart den Langzeitparkplatz. Auch Veranstaltungen in den Weser-Ems-Hallen bringen viele Gäste in die Stadt.',
      en: 'With no scheduled airport of its own, Oldenburg sits between Bremen and the coast. Most flights therefore start on the A28 and A29 – and a driver saves you long-stay parking. Events at the Weser-Ems-Hallen bring many visitors to town.',
    },
    routes: {
      de: [
        ['Oldenburg → Flughafen Bremen (BRE)', 'Etwa 50 km, typisch unter einer Stunde.'],
        ['Oldenburg → Flughafen Hamburg (HAM)', 'Langstrecke mit Puffer für den Elbraum.'],
        ['Oldenburg → Wilhelmshaven', 'Termine am Hafen und im JadeWeserPort-Umfeld.'],
      ],
      en: [
        ['Oldenburg → Bremen Airport (BRE)', 'About 50 km, usually under an hour.'],
        ['Oldenburg → Hamburg Airport (HAM)', 'A long run with a buffer for the Elbe region.'],
        ['Oldenburg → Wilhelmshaven', 'Meetings at the port and around JadeWeserPort.'],
      ],
    },
    airports: ['BRE', 'HAM'],
    services: ['airport', 'long-distance', 'event-shuttle'],
  },
  {
    key: 'bremerhaven',
    slug: { de: 'bremerhaven', en: 'bremerhaven' },
    name: { de: 'Bremerhaven', en: 'Bremerhaven' },
    lat: 53.5396,
    lng: 8.5809,
    core: true,
    headline: { de: 'Fahrten in und ab Bremerhaven', en: 'Rides in and from Bremerhaven' },
    intro: {
      de: 'Bremerhaven lebt vom Meer: An Anlauftagen am Columbus Cruise Center reisen viele Gäste gleichzeitig an und ab. Mit Koffern und festen Einschiffungszeiten ist eine vorab gebuchte Fahrt entspannter als jede spontane Lösung.',
      en: 'Bremerhaven lives from the sea: on call days at the Columbus Cruise Center many guests arrive and leave at once. With suitcases and fixed boarding windows, a pre-booked ride beats any last-minute option.',
    },
    routes: {
      de: [
        ['Bremerhaven Kreuzfahrtterminal → Bremen Hbf', 'Rund 60 km über die A27.'],
        ['Flughafen Hamburg (HAM) → Columbuskaje', 'Für Gäste, die zum Einschiffen anreisen.'],
        ['Havenwelten → Fischereihafen', 'Kurze Wege für Tagungsgäste.'],
      ],
      en: [
        ['Bremerhaven cruise terminal → Bremen main station', 'About 60 km via the A27.'],
        ['Hamburg Airport (HAM) → Columbuskaje', 'For guests flying in to board.'],
        ['Havenwelten → Fischereihafen', 'Short hops for conference guests.'],
      ],
    },
    airports: ['BRE', 'HAM'],
    services: ['airport', 'long-distance', 'hotel'],
  },
  {
    key: 'osnabrueck',
    slug: { de: 'osnabrueck', en: 'osnabrueck' },
    name: { de: 'Osnabrück', en: 'Osnabrück' },
    lat: 52.2799,
    lng: 8.0472,
    core: true,
    headline: { de: 'Transfers ab Osnabrück', en: 'Transfers from Osnabrück' },
    intro: {
      de: 'Zwischen Teutoburger Wald und Wiehengebirge verbindet Osnabrück Logistik, Industrie und Hochschule. Der nächste Flughafen ist der FMO bei Greven; für Interkontinentalflüge geht es oft weiter nach Hannover oder Düsseldorf.',
      en: 'Between the Teutoburg Forest and the Wiehen hills, Osnabrück combines logistics, industry and academia. The nearest airport is FMO near Greven; long-haul travellers often head on to Hanover or Düsseldorf.',
    },
    routes: {
      de: [
        ['Osnabrück → Flughafen Münster/Osnabrück (FMO)', 'Kurzer Weg über die A1.'],
        ['Osnabrück → Flughafen Düsseldorf (DUS)', 'Fernstrecke ins Rheinland.'],
        ['Osnabrück Hbf → OsnabrückHalle', 'Anreise zu Tagungen und Kultur.'],
      ],
      en: [
        ['Osnabrück → Münster/Osnabrück Airport (FMO)', 'A short run on the A1.'],
        ['Osnabrück → Düsseldorf Airport (DUS)', 'Long-distance to the Rhineland.'],
        ['Osnabrück main station → OsnabrückHalle', 'For conferences and culture.'],
      ],
    },
    airports: ['FMO', 'HAJ', 'DUS'],
    services: ['airport', 'business', 'staff-shuttle'],
  },
  {
    key: 'kiel',
    slug: { de: 'kiel', en: 'kiel' },
    name: { de: 'Kiel', en: 'Kiel' },
    lat: 54.3233,
    lng: 10.1228,
    core: true,
    headline: { de: 'Transfers ab Kiel', en: 'Transfers from Kiel' },
    intro: {
      de: 'Fähren nach Skandinavien, Kreuzfahrten an der Förde, die Kieler Woche: In Kiel treffen Hafenfahrpläne auf Stadtverkehr. Für Flüge führt der Weg fast immer nach Hamburg.',
      en: 'Ferries to Scandinavia, cruises on the fjord and Kiel Week: port timetables meet city traffic. For flights, the way almost always leads to Hamburg.',
    },
    routes: {
      de: [
        ['Kiel → Flughafen Hamburg (HAM)', 'Rund 100 km über die A7.'],
        ['Kiel Hbf → Kreuzfahrtterminal Ostseekai', 'Kurz, aber mit viel Gepäck.'],
        ['Kiel → Lübeck', 'Quer durch das östliche Holstein.'],
      ],
      en: [
        ['Kiel → Hamburg Airport (HAM)', 'About 100 km on the A7.'],
        ['Kiel main station → Ostseekai cruise terminal', 'Short, but with plenty of luggage.'],
        ['Kiel → Lübeck', 'Across eastern Holstein.'],
      ],
    },
    airports: ['HAM'],
    services: ['airport', 'event-shuttle', 'long-distance'],
  },
  {
    key: 'luebeck',
    slug: { de: 'luebeck', en: 'luebeck' },
    name: { de: 'Lübeck', en: 'Lübeck' },
    lat: 53.8655,
    lng: 10.6866,
    core: true,
    headline: { de: 'Fahrten in und ab Lübeck', en: 'Rides in and from Lübeck' },
    intro: {
      de: 'Die Altstadt auf der Insel ist schön, aber eng – Haltepunkte sollten vorher feststehen. Von hier geht es zu den Fähren in Travemünde, an die Strände der Lübecker Bucht oder zum Flughafen Hamburg.',
      en: 'The old town on its island is lovely but narrow – agree the stopping point in advance. From here you head to the Travemünde ferries, the Bay of Lübeck beaches or Hamburg Airport.',
    },
    routes: {
      de: [
        ['Lübeck → Flughafen Hamburg (HAM)', 'Etwa 70 km über die A1.'],
        ['Lübeck Hbf → Travemünde Skandinavienkai', 'Anschluss an die Fähren.'],
        ['Altstadt → Timmendorfer Strand', 'Für Tagungen an der Küste.'],
      ],
      en: [
        ['Lübeck → Hamburg Airport (HAM)', 'About 70 km on the A1.'],
        ['Lübeck main station → Travemünde Skandinavienkai', 'Connecting to the ferries.'],
        ['Old town → Timmendorfer Strand', 'For conferences by the sea.'],
      ],
    },
    airports: ['HAM'],
    services: ['airport', 'wedding', 'hotel'],
  },
  {
    key: 'wolfsburg',
    slug: { de: 'wolfsburg', en: 'wolfsburg' },
    name: { de: 'Wolfsburg', en: 'Wolfsburg' },
    lat: 52.4227,
    lng: 10.7865,
    core: true,
    headline: { de: 'Business-Transfers in Wolfsburg', en: 'Business transfers in Wolfsburg' },
    intro: {
      de: 'In Wolfsburg bestimmt das Volkswagenwerk den Rhythmus: Lieferanten, Beratungen und Gäste reisen mit engen Terminfenstern an, oft per ICE. Die Autostadt zieht zusätzlich Besuchergruppen an.',
      en: 'In Wolfsburg the Volkswagen plant sets the rhythm: suppliers, consultants and guests arrive on tight schedules, often by ICE train. The Autostadt adds visitor groups.',
    },
    routes: {
      de: [
        ['Wolfsburg Hbf → Werk und Tore', 'Zustiegspunkt und Tor vorab angeben.'],
        ['Wolfsburg → Flughafen Hannover (HAJ)', 'Rund 90 km über A39 und A2.'],
        ['Wolfsburg → Braunschweig', 'Kurze Strecke zu Forschung und Zulieferern.'],
      ],
      en: [
        ['Wolfsburg station → plant gates', 'Tell us the gate and meeting point.'],
        ['Wolfsburg → Hanover Airport (HAJ)', 'About 90 km via A39 and A2.'],
        ['Wolfsburg → Braunschweig', 'A short drive to research and suppliers.'],
      ],
    },
    airports: ['HAJ', 'BER'],
    services: ['business', 'airport', 'staff-shuttle'],
  },
  {
    key: 'braunschweig',
    slug: { de: 'braunschweig', en: 'braunschweig' },
    name: { de: 'Braunschweig', en: 'Braunschweig' },
    lat: 52.2689,
    lng: 10.5268,
    core: true,
    headline: { de: 'Fahrten ab Braunschweig', en: 'Rides from Braunschweig' },
    intro: {
      de: 'Braunschweig ist Forschungsstadt – mit Luftfahrtforschung am Forschungsflughafen und der Physikalisch-Technischen Bundesanstalt. Wissenschaftliche Gäste reisen häufig über Hannover oder Berlin an.',
      en: 'Braunschweig is a research city – aviation research at the research airport and the national metrology institute. Visiting scientists often arrive via Hanover or Berlin.',
    },
    routes: {
      de: [
        ['Flughafen Hannover (HAJ) → Braunschweig', 'Rund 75 km über die A2.'],
        ['Braunschweig Hbf → Forschungsflughafen', 'Direkt zu Instituten im Norden.'],
        ['Braunschweig → Berlin', 'Fernstrecke für Gremien und Ministerien.'],
      ],
      en: [
        ['Hanover Airport (HAJ) → Braunschweig', 'About 75 km on the A2.'],
        ['Braunschweig station → research airport', 'Straight to institutes in the north.'],
        ['Braunschweig → Berlin', 'Long distance for committees and ministries.'],
      ],
    },
    airports: ['HAJ', 'BER'],
    services: ['airport', 'business', 'hotel'],
  },
  {
    key: 'berlin',
    slug: { de: 'berlin', en: 'berlin' },
    name: { de: 'Berlin', en: 'Berlin' },
    lat: 52.52,
    lng: 13.405,
    core: false,
    headline: { de: 'Fahrten nach und in Berlin auf Anfrage', en: 'Rides to and in Berlin on request' },
    intro: {
      de: 'Berlin liegt außerhalb unserer Schwerpunktregion. Fahrten aus dem Norden in die Hauptstadt – zu Ministerien, Verbänden oder zur Messe in Charlottenburg – planen wir als Fernstrecke. Fahrten innerhalb Berlins prüfen wir einzeln.',
      en: 'Berlin lies outside our core region. We plan rides from the north to the capital – ministries, associations or the fairgrounds in Charlottenburg – as long-distance trips. Rides within Berlin are checked individually.',
    },
    routes: {
      de: [
        ['Hamburg → Berlin Mitte', 'Rund 290 km über die A24.'],
        ['Hannover → Messe Berlin', 'Über die A2 mit Puffer für den Berliner Ring.'],
        ['Flughafen BER → Regierungsviertel', 'Nach Prüfung der Verfügbarkeit.'],
      ],
      en: [
        ['Hamburg → central Berlin', 'About 290 km on the A24.'],
        ['Hanover → Messe Berlin', 'Via the A2 with a buffer for the orbital motorway.'],
        ['BER airport → government quarter', 'Subject to availability.'],
      ],
    },
    airports: ['BER'],
    services: ['long-distance', 'vip', 'trade-fair'],
  },
  {
    key: 'duesseldorf',
    slug: { de: 'duesseldorf', en: 'dusseldorf' },
    name: { de: 'Düsseldorf', en: 'Düsseldorf' },
    lat: 51.2277,
    lng: 6.7735,
    core: false,
    headline: { de: 'Düsseldorf: Messe und Fernstrecke', en: 'Düsseldorf: trade fairs and long distance' },
    intro: {
      de: 'Düsseldorf steht für große Leitmessen am Rhein in Stockum. Für Ausstellerteams aus Norddeutschland organisieren wir Anreise oder Transfers auf Anfrage, wenn Material und Zeitplan gegen die Bahn sprechen.',
      en: 'Düsseldorf means major trade shows by the Rhine in Stockum. For exhibitor teams from the north we arrange travel or transfers on request when material and timing rule out the train.',
    },
    routes: {
      de: [
        ['Bremen → Messe Düsseldorf', 'Über die A1, mit Puffer für das Ruhrgebiet.'],
        ['Osnabrück → Flughafen Düsseldorf', 'Zubringer für Langstreckenflüge.'],
        ['Messe → Königsallee', 'Abendtermine nach dem Messetag.'],
      ],
      en: [
        ['Bremen → Messe Düsseldorf', 'On the A1, allowing for Ruhr traffic.'],
        ['Osnabrück → Düsseldorf Airport', 'Feeder for long-haul flights.'],
        ['Fairgrounds → Königsallee', 'Evening meetings after the show.'],
      ],
    },
    airports: ['DUS'],
    services: ['trade-fair', 'long-distance', 'business'],
  },
  {
    key: 'frankfurt',
    slug: { de: 'frankfurt', en: 'frankfurt' },
    name: { de: 'Frankfurt am Main', en: 'Frankfurt' },
    lat: 50.1109,
    lng: 8.6821,
    core: false,
    headline: { de: 'Frankfurt: Fernfahrten und Messetage', en: 'Frankfurt: long-distance and fair days' },
    intro: {
      de: 'Drehkreuz, Bankenviertel, Buchmesse: Nach Frankfurt fahren wir aus dem Norden auf Anfrage, etwa wenn ein Langstreckenflug oder ein Termin in den Türmen ansteht und Umstiege ausgeschlossen sein sollen.',
      en: 'Hub airport, banking district, book fair: we drive from the north to Frankfurt on request, for instance when a long-haul flight or a tower meeting leaves no room for changes.',
    },
    routes: {
      de: [
        ['Hannover → Flughafen Frankfurt (FRA)', 'Rund 340 km über die A7.'],
        ['Flughafen FRA → Bankenviertel', 'Nach Prüfung der Verfügbarkeit.'],
        ['Bremen → Messe Frankfurt', 'Fernstrecke mit Zwischenstopp möglich.'],
      ],
      en: [
        ['Hanover → Frankfurt Airport (FRA)', 'About 340 km on the A7.'],
        ['FRA airport → banking district', 'Subject to availability.'],
        ['Bremen → Messe Frankfurt', 'Long distance, stops possible.'],
      ],
    },
    airports: ['FRA'],
    services: ['long-distance', 'airport', 'business'],
  },
  {
    key: 'muenchen',
    slug: { de: 'muenchen', en: 'munich' },
    name: { de: 'München', en: 'Munich' },
    lat: 48.1372,
    lng: 11.5755,
    core: false,
    headline: { de: 'München: Fahrten auf Anfrage', en: 'Munich: rides on request' },
    intro: {
      de: 'Zwischen Norddeutschland und München liegen rund 750 Kilometer – meist fliegt man. Sinnvoll ist eine Fahrt bei Gruppen mit viel Ausrüstung, bei Veranstaltungsreisen oder wenn vor Ort mehrere Termine verbunden werden sollen.',
      en: 'Around 750 kilometres separate Northern Germany from Munich – most people fly. A drive makes sense for groups with lots of equipment, event tours or when several appointments are to be linked.',
    },
    routes: {
      de: [
        ['Hamburg → München', 'Mehrstündige Fernstrecke, als Angebot kalkuliert.'],
        ['Flughafen MUC → Messe München', 'Nach Prüfung der Verfügbarkeit.'],
        ['Hannover → München', 'Mit geplanten Pausen für Fahrer und Gäste.'],
      ],
      en: [
        ['Hamburg → Munich', 'A long journey, priced as a quote.'],
        ['MUC airport → Messe München', 'Subject to availability.'],
        ['Hanover → Munich', 'With planned breaks for driver and guests.'],
      ],
    },
    airports: ['MUC'],
    services: ['long-distance', 'artists', 'event-shuttle'],
  },
];

export type Airport = {
  iata: string;
  slug: L;
  name: L;
  city: string;
  lat: number;
  lng: number;
  intro: L;
  meeting: L;
  destinations: string[];
};

export const airportPages: Airport[] = [
  {
    iata: 'BRE',
    slug: { de: 'bremen-bre', en: 'bremen-bre' },
    name: { de: 'Flughafen Bremen', en: 'Bremen Airport' },
    city: 'bremen',
    lat: 53.0475,
    lng: 8.7867,
    intro: {
      de: 'Kurze Wege sind die Stärke des Bremer Flughafens: Er liegt nah an der Innenstadt und ist schnell durchlaufen. Ein Transfer lohnt sich besonders bei frühen Abflügen und für Gäste aus dem Umland – von Oldenburg bis Verden.',
      en: 'Bremen airport’s strength is short distances: close to the city centre and quick to get through. A transfer pays off for early departures and for travellers from the surrounding area – from Oldenburg to Verden.',
    },
    meeting: {
      de: 'Mit Meet & Greet erwartet Sie der Fahrer im Ankunftsbereich mit Namensschild; ohne Meet & Greet stimmen wir den Treffpunkt an der Vorfahrt ab.',
      en: 'With meet & greet your driver waits in arrivals with a name sign; otherwise we agree a meeting point at the kerb.',
    },
    destinations: ['Bremen', 'Oldenburg', 'Bremerhaven', 'Verden', 'Delmenhorst'],
  },
  {
    iata: 'HAM',
    slug: { de: 'hamburg-ham', en: 'hamburg-ham' },
    name: { de: 'Flughafen Hamburg', en: 'Hamburg Airport' },
    city: 'hamburg',
    lat: 53.6304,
    lng: 9.9882,
    intro: {
      de: 'Hamburg-Fuhlsbüttel ist das Drehkreuz des Nordens. Aus Bremen, Lübeck oder Kiel führt der Weg über Autobahnen, die morgens und freitags dicht sein können – Pufferzeit gehört zur Planung.',
      en: 'Hamburg-Fuhlsbüttel is the north’s main hub. From Bremen, Lübeck or Kiel the route uses motorways that can be busy in the mornings and on Fridays – buffer time is part of the plan.',
    },
    meeting: {
      de: 'Ankunft Terminal 1 oder 2: Geben Sie die Flugnummer an; bei Meet & Greet steht Ihr Fahrer am Ausgang des Ankunftsbereichs.',
      en: 'Terminal 1 or 2 arrivals: add your flight number; with meet & greet your driver waits at the arrivals exit.',
    },
    destinations: ['Hamburg', 'Bremen', 'Lübeck', 'Kiel', 'Lüneburg'],
  },
  {
    iata: 'HAJ',
    slug: { de: 'hannover-haj', en: 'hanover-haj' },
    name: { de: 'Flughafen Hannover', en: 'Hanover Airport' },
    city: 'hannover',
    lat: 52.4611,
    lng: 9.685,
    intro: {
      de: 'Der Flughafen in Langenhagen ist Tor zu Messe und Industrie im südlichen Niedersachsen. In Messewochen sind Fahrzeuge früh gefragt – buchen Sie rechtzeitig.',
      en: 'The airport in Langenhagen is the gateway to fairs and industry in southern Lower Saxony. During trade fairs demand is high – book early.',
    },
    meeting: {
      de: 'Die Terminals A bis C liegen nebeneinander. Nennen Sie die Flugnummer, damit der Fahrer am richtigen Terminal wartet.',
      en: 'Terminals A to C sit side by side. Give your flight number so the driver waits at the right one.',
    },
    destinations: ['Hannover', 'Messegelände', 'Wolfsburg', 'Braunschweig', 'Hildesheim'],
  },
  {
    iata: 'FMO',
    slug: { de: 'muenster-osnabrueck-fmo', en: 'muenster-osnabrueck-fmo' },
    name: { de: 'Flughafen Münster/Osnabrück', en: 'Münster/Osnabrück Airport' },
    city: 'osnabrueck',
    lat: 52.1346,
    lng: 7.6848,
    intro: {
      de: 'Der FMO bei Greven bedient die Region zwischen Münsterland und Osnabrücker Land. Seine überschaubare Größe macht den Umstieg vom Fahrzeug ins Flugzeug kurz.',
      en: 'FMO near Greven serves the region between Münsterland and Osnabrück. Its manageable size keeps the step from car to plane short.',
    },
    meeting: { de: 'Treffpunkt ist die Vorfahrt vor dem Terminal oder mit Namensschild in der Ankunft.', en: 'We meet at the terminal forecourt or with a name sign in arrivals.' },
    destinations: ['Osnabrück', 'Münster', 'Ibbenbüren', 'Lengerich'],
  },
  {
    iata: 'BER',
    slug: { de: 'berlin-ber', en: 'berlin-ber' },
    name: { de: 'Flughafen Berlin Brandenburg', en: 'Berlin Brandenburg Airport' },
    city: 'berlin',
    lat: 52.3667,
    lng: 13.5033,
    intro: {
      de: 'Transfers zum BER aus Norddeutschland sind Fernfahrten: Wir planen sie mit Zeitpuffer für die Ringautobahn. Transfers innerhalb Berlins nur nach Prüfung der Verfügbarkeit.',
      en: 'Transfers to BER from the north are long-distance rides: we plan a buffer for the orbital motorway. Transfers within Berlin subject to availability.',
    },
    meeting: { de: 'Der Treffpunkt wird mit der Bestätigung mitgeteilt.', en: 'The meeting point is sent with your confirmation.' },
    destinations: ['Berlin', 'Hamburg', 'Hannover', 'Wolfsburg'],
  },
  {
    iata: 'DUS',
    slug: { de: 'duesseldorf-dus', en: 'dusseldorf-dus' },
    name: { de: 'Flughafen Düsseldorf', en: 'Düsseldorf Airport' },
    city: 'duesseldorf',
    lat: 51.2895,
    lng: 6.7668,
    intro: {
      de: 'Für viele aus dem Osnabrücker und Emsland ist Düsseldorf der Abflugort für die Langstrecke. Die Anfahrt durch das Ruhrgebiet verlangt großzügige Planung.',
      en: 'For many around Osnabrück and Emsland, Düsseldorf is the long-haul departure point. Crossing the Ruhr calls for generous planning.',
    },
    meeting: { de: 'Treffpunkt an der Ankunftsebene, Details mit der Bestätigung.', en: 'We meet on the arrivals level; details come with your confirmation.' },
    destinations: ['Osnabrück', 'Münster', 'Messe Düsseldorf'],
  },
  {
    iata: 'FRA',
    slug: { de: 'frankfurt-fra', en: 'frankfurt-fra' },
    name: { de: 'Flughafen Frankfurt', en: 'Frankfurt Airport' },
    city: 'frankfurt',
    lat: 50.0379,
    lng: 8.5622,
    intro: {
      de: 'Frankfurt ist Deutschlands größtes Drehkreuz. Fahrten aus Niedersachsen planen wir als Fernstrecke mit Angaben zu Terminal und Abflugzeit.',
      en: 'Frankfurt is Germany’s largest hub. Rides from Lower Saxony are planned as long-distance trips with terminal and departure time.',
    },
    meeting: { de: 'Bitte Terminal angeben; der genaue Treffpunkt folgt mit der Bestätigung.', en: 'Please tell us the terminal; the exact meeting point follows with confirmation.' },
    destinations: ['Hannover', 'Kassel', 'Göttingen', 'Frankfurt'],
  },
  {
    iata: 'MUC',
    slug: { de: 'muenchen-muc', en: 'munich-muc' },
    name: { de: 'Flughafen München', en: 'Munich Airport' },
    city: 'muenchen',
    lat: 48.3537,
    lng: 11.775,
    intro: {
      de: 'Der Münchner Flughafen liegt weit außerhalb der Stadt im Erdinger Moos. Transfers dort bieten wir nur nach Verfügbarkeitsprüfung als individuelles Angebot an.',
      en: 'Munich airport lies well outside the city. We offer transfers there only as individual quotes after checking availability.',
    },
    meeting: { de: 'Treffpunkt wird im Angebot vereinbart.', en: 'The meeting point is agreed in the quote.' },
    destinations: ['München', 'Messe München'],
  },
];

export const cityBySlug = (slug: string, locale: 'de' | 'en') => cities.find((c) => c.slug[locale] === slug);
export const airportBySlug = (slug: string, locale: 'de' | 'en') => airportPages.find((a) => a.slug[locale] === slug);
