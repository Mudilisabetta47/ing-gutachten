/** Responsive, table-based e-mail templates in the corporate design (DE/EN). */
export type TemplateName =
  | 'verify_email'
  | 'reset_password'
  | 'invite'
  | 'contact_received'
  | 'staff_alert'
  | 'booking_received'
  | 'quote_offer'
  | 'approval_required'
  | 'payment_received'
  | 'booking_confirmed'
  | 'driver_assigned'
  | 'ride_en_route'
  | 'driver_arrived'
  | 'ride_completed'
  | 'invoice_issued'
  | 'booking_cancelled'
  | 'delay_warning'
  | 'document_expiring'
  | 'company_approved'
  | 'price_adjusted'
  | 'change_received'
  | 'change_decided';

type Data = Record<string, unknown>;
type Content = { subject: string; heading: string; text: string; cta?: { label: string; url: string }; facts?: [string, string][]; sms?: string };

const s = (d: Data, key: string) => String(d[key] ?? '');

const facts = (d: Data, locale: string): [string, string][] => {
  const de = locale === 'de';
  const rows: [string, string][] = [
    [de ? 'Buchungsnummer' : 'Booking reference', s(d, 'reference')],
    [de ? 'Abholung' : 'Pickup', s(d, 'when')],
    [de ? 'Von' : 'From', s(d, 'from')],
    [de ? 'Nach' : 'To', s(d, 'to')],
    [de ? 'Fahrzeugklasse' : 'Vehicle class', s(d, 'vehicleClass')],
    [de ? 'Gesamtpreis' : 'Total price', s(d, 'price')],
    [de ? 'Fahrer' : 'Driver', s(d, 'driver')],
    [de ? 'Fahrzeug' : 'Vehicle', s(d, 'vehicle')],
  ];
  return rows.filter(([, v]) => v);
};

function content(name: TemplateName, locale: string, d: Data): Content {
  const de = locale === 'de';
  const l = <T,>(a: T, b: T) => (de ? a : b);
  const hello = d.name ? `${l('Guten Tag', 'Hello')} ${s(d, 'name')},\n\n` : '';
  const view = d.url ? { label: l('Buchung ansehen', 'View booking'), url: s(d, 'url') } : undefined;
  const track = d.trackingUrl ? { label: l('Fahrt live verfolgen', 'Track your ride'), url: s(d, 'trackingUrl') } : view;
  const ref = s(d, 'reference');

  switch (name) {
    case 'verify_email':
      return { subject: l('Bitte bestätigen Sie Ihre E-Mail-Adresse', 'Please confirm your email address'), heading: l('Fast geschafft', 'Almost there'), text: hello + l('bestätigen Sie mit einem Klick Ihre E-Mail-Adresse. Der Link gilt 48 Stunden.', 'confirm your email address with one click. The link is valid for 48 hours.'), cta: { label: l('E-Mail bestätigen', 'Confirm email'), url: s(d, 'url') } };
    case 'reset_password':
      return { subject: l('Passwort zurücksetzen', 'Reset your password'), heading: l('Neues Passwort', 'New password'), text: hello + l('über den Link legen Sie ein neues Passwort fest. Er gilt 2 Stunden. Wenn Sie das nicht angefordert haben, ignorieren Sie diese E-Mail.', 'use the link to set a new password. It is valid for 2 hours. If you did not request this, ignore this email.'), cta: { label: l('Passwort festlegen', 'Set password'), url: s(d, 'url') } };
    case 'invite':
      return { subject: l(`Einladung zu GO-SHUTTLE`, 'Invitation to GO-SHUTTLE'), heading: l('Ihr Zugang ist bereit', 'Your access is ready'), text: hello + l(`für Sie wurde ein Zugang${d.company ? ` bei ${s(d, 'company')}` : ''} angelegt. Legen Sie Ihr Passwort fest (Link 7 Tage gültig).`, `an account${d.company ? ` for ${s(d, 'company')}` : ''} has been created for you. Set your password (link valid for 7 days).`), cta: { label: l('Zugang aktivieren', 'Activate access'), url: s(d, 'url') } };
    case 'contact_received':
      return { subject: l('Wir haben Ihre Nachricht erhalten', 'We have received your message'), heading: l('Danke für Ihre Anfrage', 'Thank you for your enquiry'), text: hello + l(`zu „${s(d, 'subject')}“ melden wir uns so bald wie möglich.`, `we will get back to you about “${s(d, 'subject')}” as soon as possible.`) };
    case 'staff_alert':
      return { subject: `[Leitstelle] ${s(d, 'title')}`, heading: s(d, 'title'), text: s(d, 'body'), cta: d.url ? { label: 'Öffnen', url: s(d, 'url') } : undefined };
    case 'booking_received':
      return { subject: l(`Buchungseingang ${ref}`, `We received your booking ${ref}`), heading: d.quote ? l('Ihre Angebotsanfrage ist eingegangen', 'Your quote request has arrived') : l('Ihre Buchung ist eingegangen', 'Your booking has arrived'), text: hello + (d.quote ? l('wir prüfen Ihre Fahrt und senden Ihnen ein Angebot.', 'we are reviewing your journey and will send you a quote.') : d.awaitingPayment ? l('sie wird verbindlich, sobald die Zahlung bestätigt ist.', 'it becomes binding once payment is confirmed.') : l('wir melden uns mit der Bestätigung.', 'we will follow up with your confirmation.')), facts: facts(d, locale), cta: view };
    case 'quote_offer':
      return { subject: l(`Ihr Angebot ${ref}`, `Your quote ${ref}`), heading: l('Ihr individuelles Angebot', 'Your tailored quote'), text: hello + l('hier ist unser Angebot. Zum Annehmen öffnen Sie die Buchung und bezahlen Sie online.', 'here is our quote. To accept, open the booking and pay online.'), facts: facts(d, locale), cta: view };
    case 'approval_required':
      return { subject: l(`Freigabe erforderlich: ${ref}`, `Approval required: ${ref}`), heading: l('Eine Fahrt wartet auf Freigabe', 'A ride is waiting for approval'), text: hello + l(`${s(d, 'requester')} hat eine Fahrt gebucht, die Ihre Freigabe braucht.`, `${s(d, 'requester')} booked a ride that needs your approval.`), facts: facts(d, locale), cta: { label: l('Zur Freigabe', 'Review'), url: s(d, 'url') } };
    case 'payment_received':
      return { subject: l(`Zahlung erhalten – ${ref}`, `Payment received – ${ref}`), heading: l('Zahlung bestätigt', 'Payment confirmed'), text: hello + l(`wir haben Ihre Zahlung über ${s(d, 'price')} erhalten.`, `we have received your payment of ${s(d, 'price')}.`), facts: facts(d, locale), cta: view };
    case 'booking_confirmed':
      return { subject: l(`Buchung bestätigt – ${ref}`, `Booking confirmed – ${ref}`), heading: l('Ihre Fahrt ist bestätigt', 'Your ride is confirmed'), text: hello + l('alles ist eingeplant. Sobald ein Fahrer zugewiesen ist, erhalten Sie Ihren Tracking-Link.', 'everything is scheduled. As soon as a driver is assigned you will receive your tracking link.'), facts: facts(d, locale), cta: view, sms: l(`GO-SHUTTLE: Fahrt ${ref} bestätigt, ${s(d, 'when')}.`, `GO-SHUTTLE: ride ${ref} confirmed, ${s(d, 'when')}.`) };
    case 'driver_assigned':
      return { subject: l(`Ihr Fahrer für ${ref}`, `Your driver for ${ref}`), heading: l('Fahrer zugewiesen', 'Driver assigned'), text: hello + l('Ihr Fahrer steht fest. Über den Link sehen Sie am Fahrttag Status und Position.', 'your driver has been assigned. On the day, the link shows status and position.'), facts: facts(d, locale), cta: track, sms: l(`GO-SHUTTLE ${ref}: ${s(d, 'driver')}, ${s(d, 'vehicle')}. ${s(d, 'trackingUrl')}`, `GO-SHUTTLE ${ref}: ${s(d, 'driver')}, ${s(d, 'vehicle')}. ${s(d, 'trackingUrl')}`) };
    case 'ride_en_route':
      return { subject: l(`Ihr Fahrer ist unterwegs – ${ref}`, `Your driver is on the way – ${ref}`), heading: l('Unterwegs zu Ihnen', 'On the way to you'), text: hello + l('die Anfahrt zum Abholort hat begonnen.', 'your driver has started towards the pickup point.'), facts: facts(d, locale), cta: track, sms: l(`GO-SHUTTLE: Ihr Fahrer ist unterwegs. ${s(d, 'trackingUrl')}`, `GO-SHUTTLE: your driver is on the way. ${s(d, 'trackingUrl')}`) };
    case 'driver_arrived':
      return { subject: l(`Ihr Fahrer ist da – ${ref}`, `Your driver has arrived – ${ref}`), heading: l('Fahrer am Abholort', 'Driver at pickup point'), text: hello + l('Ihr Fahrer wartet am Abholort.', 'your driver is waiting at the pickup point.'), facts: facts(d, locale), cta: track, sms: l(`GO-SHUTTLE: Ihr Fahrer wartet am Abholort (${ref}).`, `GO-SHUTTLE: your driver is waiting at the pickup point (${ref}).`) };
    case 'ride_completed':
      return { subject: l(`Fahrt abgeschlossen – ${ref}`, `Ride completed – ${ref}`), heading: l('Gut angekommen', 'Arrived safely'), text: hello + l('danke, dass Sie mit GO-SHUTTLE gefahren sind.', 'thank you for riding with GO-SHUTTLE.'), facts: facts(d, locale), cta: view };
    case 'invoice_issued':
      return { subject: l(`Rechnung ${s(d, 'number')}`, `Invoice ${s(d, 'number')}`), heading: l('Ihre Rechnung', 'Your invoice'), text: hello + l(`die Rechnung ${s(d, 'number')} über ${s(d, 'price')} steht zum Download bereit${d.due ? `. Fällig am ${s(d, 'due')}` : ''}.`, `invoice ${s(d, 'number')} for ${s(d, 'price')} is ready to download${d.due ? `, due ${s(d, 'due')}` : ''}.`), cta: { label: l('Rechnung öffnen', 'Open invoice'), url: s(d, 'url') } };
    case 'booking_cancelled':
      return { subject: l(`Stornierung ${ref}`, `Cancellation ${ref}`), heading: l('Buchung storniert', 'Booking cancelled'), text: hello + l(`die Buchung wurde storniert.${d.fee ? ` Stornogebühr: ${s(d, 'fee')}.` : ''}${d.refund ? ` Erstattung: ${s(d, 'refund')}.` : ''}`, `the booking has been cancelled.${d.fee ? ` Cancellation fee: ${s(d, 'fee')}.` : ''}${d.refund ? ` Refund: ${s(d, 'refund')}.` : ''}`), facts: facts(d, locale), sms: l(`GO-SHUTTLE: Buchung ${ref} storniert.`, `GO-SHUTTLE: booking ${ref} cancelled.`) };
    case 'delay_warning':
      return { subject: l(`Verspätung möglich – ${ref}`, `Possible delay – ${ref}`), heading: l('Ihre Abholung verzögert sich', 'Your pickup is delayed'), text: hello + l(`voraussichtlich um etwa ${s(d, 'minutes')} Minuten. Es tut uns leid.`, `by about ${s(d, 'minutes')} minutes. We are sorry.`), facts: facts(d, locale), cta: track, sms: l(`GO-SHUTTLE ${ref}: Verspätung ca. ${s(d, 'minutes')} Min.`, `GO-SHUTTLE ${ref}: delay approx. ${s(d, 'minutes')} min.`) };
    case 'document_expiring':
      return { subject: `[Leitstelle] ${s(d, 'title')}`, heading: s(d, 'title'), text: s(d, 'body'), cta: d.url ? { label: 'Öffnen', url: s(d, 'url') } : undefined };
    case 'price_adjusted':
      return { subject: l(`Preis angepasst – ${ref}`, `Price adjusted – ${ref}`), heading: l('Neuer Gesamtpreis', 'New total'), text: hello + l(`der Preis Ihrer Fahrt wurde angepasst: ${s(d, 'reason')} (${s(d, 'difference')}). Eine Nachberechnung oder Erstattung wird automatisch verrechnet.`, `the price of your ride has been adjusted: ${s(d, 'reason')} (${s(d, 'difference')}). Any supplement or refund is settled automatically.`), facts: facts(d, locale), cta: view };
    case 'change_received':
      return { subject: l(`Änderungsanfrage erhalten – ${ref}`, `Change request received – ${ref}`), heading: l('Wir prüfen Ihre Änderung', 'We are checking your change'), text: hello + l('Ihre Änderungswünsche sind bei der Disposition. Bis zur Bestätigung gilt die bisherige Buchung.', 'your changes have reached dispatch. Until we confirm them, the current booking applies.'), facts: facts(d, locale), cta: view };
    case 'change_decided':
      return { subject: l(`Änderung ${d.approved ? 'bestätigt' : 'nicht möglich'} – ${ref}`, `Change ${d.approved ? 'confirmed' : 'not possible'} – ${ref}`), heading: d.approved ? l('Ihre Änderung ist bestätigt', 'Your change is confirmed') : l('Änderung nicht möglich', 'Change not possible'), text: hello + (d.approved ? l('die Buchung wurde angepasst.', 'your booking has been updated.') : l('die gewünschte Änderung können wir nicht anbieten. Die bisherige Buchung bleibt bestehen.', 'we cannot offer the requested change. Your current booking remains.')) + (d.response ? `\n\n${s(d, 'response')}` : ''), facts: facts(d, locale), cta: view };
    case 'company_approved':
      return { subject: l('Ihr Firmenkonto ist freigeschaltet', 'Your company account is active'), heading: l('Willkommen', 'Welcome'), text: hello + l(`das Firmenkonto ${s(d, 'company')} ist freigeschaltet.`, `the company account ${s(d, 'company')} is now active.`), cta: { label: l('Zum Firmenportal', 'Open company portal'), url: s(d, 'url') } };
  }
}

export const escapeHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function renderTemplate(name: TemplateName, locale: string, data: Data, footer: { legalName: string; address: string; url: string }) {
  const c = content(name, locale, data);
  const font = "font-family:Manrope,-apple-system,Segoe UI,Arial,sans-serif;";
  const factRows = (c.facts ?? [])
    .map(
      ([k, v]) =>
        `<tr><td style="${font}padding:10px 0;border-bottom:1px solid #e2e7ee;color:#566176;font-size:13px;width:38%;vertical-align:top">${escapeHtml(k)}</td><td style="${font}padding:10px 0;border-bottom:1px solid #e2e7ee;color:#101b30;font-size:14px;font-weight:700">${escapeHtml(v)}</td></tr>`,
    )
    .join('');
  const html = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(c.subject)}</title>
<style>@media (max-width:620px){.card{width:100%!important}.pad{padding:24px!important}}</style></head>
<body style="margin:0;padding:0;background:#f5f7fa">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f7fa"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" class="card" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td class="pad" style="background:#101b30;padding:28px 40px">
<span style="${font}color:#ffffff;font-size:19px;font-weight:800;letter-spacing:2px">GO<span style="color:#8ea6f9">–</span>SHUTTLE</span></td></tr>
<tr><td class="pad" style="padding:36px 40px">
<h1 style="${font}margin:0 0 16px;color:#101b30;font-size:24px;line-height:1.25">${escapeHtml(c.heading)}</h1>
<p style="${font}margin:0;color:#3b4760;font-size:15px;line-height:1.65;white-space:pre-line">${escapeHtml(c.text)}</p>
${factRows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px">${factRows}</table>` : ''}
${c.cta ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px"><tr><td style="background:#2454f4;border-radius:999px"><a href="${escapeHtml(c.cta.url)}" style="${font}display:inline-block;padding:14px 28px;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none">${escapeHtml(c.cta.label)}</a></td></tr></table>` : ''}
</td></tr>
<tr><td class="pad" style="padding:22px 40px;border-top:1px solid #e2e7ee"><p style="${font}margin:0;color:#8791a5;font-size:12px;line-height:1.6">${escapeHtml(footer.legalName)} · ${escapeHtml(footer.address)}<br><a href="${escapeHtml(footer.url)}" style="color:#2454f4">${escapeHtml(footer.url.replace(/^https?:\/\//, ''))}</a></p></td></tr>
</table></td></tr></table></body></html>`;
  const text = [c.heading, '', c.text, '', ...(c.facts ?? []).map(([k, v]) => `${k}: ${v}`), c.cta ? `\n${c.cta.label}: ${c.cta.url}` : '', '', footer.legalName].join('\n');
  return { subject: c.subject, html, text, sms: c.sms ?? null };
}
