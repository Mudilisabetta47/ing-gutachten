/**
 * Draft legal texts with clearly marked [PLACEHOLDERS]. They are a starting
 * structure, not legal advice, and must be reviewed by a lawyer before launch.
 * Administrators override them under Operations → Content.
 */
import type { ProviderSettingsData } from '../db/schema';

export const legalSlugs = ['imprint', 'privacy', 'terms', 'carriage', 'cancellation', 'provider', 'licensing'] as const;
export type LegalSlug = (typeof legalSlugs)[number];

const draft = {
  de: '**Entwurf – vor Veröffentlichung rechtlich prüfen.** Markierte Angaben in [KLAMMERN] sind noch zu ergänzen.',
  en: '**Draft – have this reviewed legally before publication.** Items marked in [BRACKETS] still need to be completed. The German version is authoritative.',
};

export function legalDefaults(slug: LegalSlug, locale: 'de' | 'en', p: ProviderSettingsData): { title: string; body: string } {
  const de = locale === 'de';
  const address = `${p.legalName}\n${p.street}\n${p.zip} ${p.city}\n${p.country}`;
  const contact = `${de ? 'Telefon' : 'Phone'}: ${p.phone}\n${de ? 'E-Mail' : 'Email'}: ${p.email}`;
  const pages: Record<LegalSlug, { title: string; body: string }> = {
    imprint: {
      title: de ? 'Impressum' : 'Imprint',
      body: de
        ? `## Angaben gemäß § 5 DDG\n\n${address}\n\n## Vertreten durch\n\n${p.managingDirector}\n\n## Kontakt\n\n${contact}\n\n## Registereintrag\n\nRegistergericht: ${p.registerCourt}\nRegisternummer: ${p.registerNumber}\n\n## Umsatzsteuer\n\nUmsatzsteuer-Identifikationsnummer: ${p.vatId}\n\n## Aufsichts- und Genehmigungsbehörde\n\n${p.approvalAuthority}\n\n## Verbraucherstreitbeilegung\n\n[ANGABE ZUR TEILNAHME AN SCHLICHTUNGSVERFAHREN]`
        : `## Provider\n\n${address}\n\n## Represented by\n\n${p.managingDirector}\n\n## Contact\n\n${contact}\n\n## Register\n\nCourt: ${p.registerCourt}\nNumber: ${p.registerNumber}\n\n## VAT\n\nVAT ID: ${p.vatId}\n\n## Licensing authority\n\n${p.approvalAuthority}`,
    },
    privacy: {
      title: de ? 'Datenschutzerklärung' : 'Privacy policy',
      body: de
        ? `## Verantwortlicher\n\n${address}\n\n${contact}\n\n## Welche Daten wir verarbeiten\n\n- Kontakt- und Buchungsdaten (Name, Adressen, Zeiten, Flugnummer, Wünsche)\n- Fahrgastdaten, wenn Sie für andere buchen\n- Zahlungsstatus (Kartendaten verarbeitet ausschließlich der Zahlungsdienstleister)\n- Kontodaten bei Registrierung\n- Standortdaten unserer Fahrer während aktiver Fahrten\n\n## Zwecke und Rechtsgrundlagen\n\nVertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO), gesetzliche Aufbewahrungspflichten (lit. c), berechtigte Interessen an sicherem Betrieb (lit. f).\n\n## Empfänger\n\n- Zahlungsdienstleister Stripe\n- Kartendienst [MAPBOX oder GOOGLE MAPS]\n- E-Mail- und ggf. SMS-Versand [DIENSTLEISTER]\n- Hosting [DIENSTLEISTER]\n\n## Speicherdauer\n\nStandortpositionen werden nach [ANZAHL] Tagen gelöscht, Rechnungsdaten nach Ablauf der gesetzlichen Fristen.\n\n## Ihre Rechte\n\nAuskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit, Widerspruch und Beschwerde bei einer Aufsichtsbehörde.\n\n## Cookies\n\nWir verwenden ausschließlich technisch notwendige Cookies. Details unter [Cookie-Einstellungen](/cookies).`
        : `## Controller\n\n${address}\n\n${contact}\n\n## Data we process\n\n- Contact and booking data (name, addresses, times, flight number, requests)\n- Passenger data if you book for others\n- Payment status (card data is processed by the payment provider only)\n- Account data if you register\n- Driver location during active rides\n\n## Purposes and legal bases\n\nPerformance of a contract (Art. 6(1)(b) GDPR), legal retention duties (c), legitimate interest in secure operations (f).\n\n## Recipients\n\n- Payment provider Stripe\n- Map service [MAPBOX or GOOGLE MAPS]\n- Email and SMS delivery [PROVIDER]\n- Hosting [PROVIDER]\n\n## Retention\n\nLocation points are deleted after [NUMBER] days, invoice data after statutory periods.\n\n## Your rights\n\nAccess, rectification, erasure, restriction, portability, objection and complaint to a supervisory authority.\n\n## Cookies\n\nWe use technically necessary cookies only, see [cookie settings](/en/cookies).`,
    },
    terms: {
      title: de ? 'Allgemeine Geschäftsbedingungen' : 'Terms and conditions',
      body: de
        ? `## 1. Geltungsbereich\n\nDiese Bedingungen gelten für Buchungen bei ${p.legalName} über die Website, Portale und Schnittstellen.\n\n## 2. Vertragsschluss\n\nMit der Buchung geben Sie ein Angebot ab. Der Vertrag kommt mit unserer Buchungsbestätigung zustande; bei Online-Zahlung nach bestätigter Zahlung.\n\n## 3. Preise und Zahlung\n\nEs gelten die bei Buchung angezeigten Preise inklusive Umsatzsteuer. Zahlung online oder, für freigeschaltete Geschäftskunden, auf Rechnung mit Zahlungsziel [TAGE].\n\n## 4. Haftung\n\n[HAFTUNGSREGELUNG]\n\n## 5. Schlussbestimmungen\n\nEs gilt deutsches Recht. [GERICHTSSTAND]`
        : `## 1. Scope\n\nThese terms apply to bookings with ${p.legalName} via website, portals and interfaces.\n\n## 2. Contract\n\nA booking is your offer. The contract is concluded with our confirmation; for online payment once the payment is confirmed.\n\n## 3. Prices and payment\n\nPrices shown at booking apply, including VAT. Payment online or, for approved business customers, on invoice with a term of [DAYS].\n\n## 4. Liability\n\n[LIABILITY CLAUSE]\n\n## 5. Final provisions\n\nGerman law applies. [PLACE OF JURISDICTION]`,
    },
    carriage: {
      title: de ? 'Beförderungsbedingungen' : 'Conditions of carriage',
      body: de
        ? `## Fahrgäste und Gepäck\n\nEs gelten die Kapazitäten der gebuchten Fahrzeugklasse. Zusätzliche Personen oder Gepäck können eine andere Klasse erfordern.\n\n## Kindersicherung\n\nKinder werden nur mit geeigneter Sicherung befördert. Bitte buchen Sie Kindersitze vorab.\n\n## Wartezeiten\n\nFreie Wartezeit ab vereinbarter Abholzeit: [MINUTEN], an Flughäfen [MINUTEN]. Darüber hinaus wird der hinterlegte Minutensatz berechnet.\n\n## Stundenbuchung\n\nAbrechnung je angefangene [EINHEIT].\n\n## Verhalten an Bord\n\nRauchverbot. Der Fahrer darf die Beförderung bei Gefährdung der Sicherheit ablehnen.`
        : `## Passengers and luggage\n\nThe capacities of the booked class apply. Extra people or luggage may require another class.\n\n## Child safety\n\nChildren travel only with a suitable restraint. Please book child seats in advance.\n\n## Waiting time\n\nFree waiting from the agreed pickup time: [MINUTES], at airports [MINUTES]. Beyond that the configured per-minute rate applies.\n\n## Hourly bookings\n\nBilled per started [UNIT].\n\n## On board\n\nNo smoking. The driver may refuse carriage if safety is at risk.`,
    },
    cancellation: {
      title: de ? 'Stornierungsbedingungen' : 'Cancellation policy',
      body: de
        ? `## Fristen\n\nDie bei Buchung angezeigte Frist für die kostenfreie Stornierung ist maßgeblich. Bei späterer Stornierung kann die ausgewiesene Gebühr anfallen.\n\n## Ablauf\n\nStornieren Sie im Kundenkonto oder über den Link in Ihrer Bestätigung. Wir bestätigen die Stornierung per E-Mail; Erstattungen erfolgen auf das ursprüngliche Zahlungsmittel.\n\n## Widerrufsrecht\n\n[HINWEIS ZUM WIDERRUFSRECHT BEI TERMINGEBUNDENEN BEFÖRDERUNGSLEISTUNGEN, § 312g Abs. 2 Nr. 9 BGB – rechtlich prüfen]`
        : `## Deadlines\n\nThe free cancellation period shown at booking applies. Later cancellations may incur the stated fee.\n\n## How to cancel\n\nCancel in your account or via the link in your confirmation. We confirm by email; refunds go to the original payment method.\n\n## Right of withdrawal\n\n[NOTE ON WITHDRAWAL FOR DATE-SPECIFIC TRANSPORT SERVICES – legal review required]`,
    },
    provider: {
      title: de ? 'Anbieterinformationen' : 'Provider information',
      body: `## ${p.brandName}\n\n${address}\n\n${contact}\n\n${de ? 'Geschäftsführung' : 'Management'}: ${p.managingDirector}`,
    },
    licensing: {
      title: de ? 'Genehmigung und Versicherung' : 'Licensing and insurance',
      body: de
        ? `## Genehmigung nach Personenbeförderungsgesetz\n\nGenehmigungsbehörde: ${p.approvalAuthority}\nGenehmigungsnummer: ${p.approvalNumber}\n\n## Versicherung\n\n${p.insuranceNote}\n\nSolange diese Angaben Platzhalter sind, liegt hierzu kein veröffentlichter Nachweis vor.`
        : `## Licence under the German Passenger Transport Act\n\nAuthority: ${p.approvalAuthority}\nNumber: ${p.approvalNumber}\n\n## Insurance\n\n${p.insuranceNote}\n\nWhile these are placeholders, no evidence has been published.`,
    },
  };
  const page = pages[slug];
  return { title: page.title, body: `${draft[locale]}\n\n${page.body}` };
}
