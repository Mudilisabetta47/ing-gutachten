import fontkit from '@pdf-lib/fontkit';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { formatMoney } from '@/shared/money';
import { formatDate } from '@/shared/time';
import { isPlaceholder } from '../content/queries';
import type { invoices, ProviderSettingsData } from '../db/schema';

type Invoice = typeof invoices.$inferSelect;

const navy = rgb(0.063, 0.106, 0.188);
const royal = rgb(0.141, 0.329, 0.957);
const muted = rgb(0.34, 0.38, 0.46);
const line = rgb(0.886, 0.906, 0.933);

let fontData: Promise<[Buffer, Buffer]> | null = null;
const loadFonts = () => {
  const dir = join(process.cwd(), 'node_modules', 'dejavu-fonts-ttf', 'ttf');
  fontData ??= Promise.all([readFile(join(dir, 'DejaVuSans.ttf')), readFile(join(dir, 'DejaVuSans-Bold.ttf'))]);
  return fontData;
};

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(' ')) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width && current) {
      lines.push(current);
      current = word;
    } else current = next;
  }
  if (current) lines.push(current);
  return lines;
}

export async function renderInvoicePdf(invoice: Invoice, provider: ProviderSettingsData): Promise<Uint8Array> {
  const de = invoice.locale === 'de';
  const l = (a: string, b: string) => (de ? a : b);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const [regularData, boldData] = await loadFonts();
  const regular = await doc.embedFont(regularData, { subset: true });
  const bold = await doc.embedFont(boldData, { subset: true });
  doc.setTitle(`${invoice.number} – GO-SHUTTLE`);

  let page: PDFPage = doc.addPage([595.28, 841.89]);
  let y = 780;
  const left = 56;
  const right = 539;
  const text = (value: string, x: number, size = 9.5, font = regular, color = navy) => page.drawText(value, { x, y, size, font, color });
  const rightText = (value: string, x: number, size = 9.5, font = regular, color = navy) => text(value, x - font.widthOfTextAtSize(value, size), size, font, color);
  const rule = () => page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 0.8, color: line });

  text('GO–SHUTTLE', left, 18, bold);
  rightText(provider.legalName, right, 8.5, bold);
  y -= 12;
  rightText(`${provider.street}, ${provider.zip} ${provider.city}`, right, 8, regular, muted);
  y -= 11;
  rightText(`${provider.email} · ${provider.phone}`, right, 8, regular, muted);

  y = 690;
  const r = invoice.recipient;
  for (const value of [r.company, r.name, r.street, `${r.zip} ${r.city}`.trim(), r.country, r.vatId ? `${l('USt-IdNr.', 'VAT ID')}: ${r.vatId}` : '']) {
    if (!value) continue;
    text(value, left, 10);
    y -= 14;
  }

  y = 590;
  const title = invoice.type === 'credit_note' ? l('Stornorechnung', 'Credit note') : invoice.type === 'statement' ? l('Sammelrechnung', 'Monthly statement') : l('Rechnung', 'Invoice');
  text(title, left, 20, bold);
  y -= 24;
  const meta: [string, string][] = [
    [l('Nummer', 'Number'), invoice.number],
    [l('Rechnungsdatum', 'Invoice date'), formatDate(invoice.issuedAt, invoice.locale)],
    invoice.periodStart && invoice.periodEnd
      ? [l('Leistungszeitraum', 'Service period'), `${formatDate(invoice.periodStart, invoice.locale)} – ${formatDate(invoice.periodEnd, invoice.locale)}`]
      : [l('Leistungsdatum', 'Service date'), l('siehe Positionen', 'see line items')],
  ];
  for (const [k, v] of meta) {
    text(k, left, 9, regular, muted);
    text(v, left + 110, 9);
    y -= 13;
  }

  y -= 18;
  const header = () => {
    text(l('Leistung', 'Service'), left, 8, bold, muted);
    rightText(l('USt', 'VAT'), 440, 8, bold, muted);
    rightText(l('Netto', 'Net'), right, 8, bold, muted);
    y -= 7;
    rule();
    y -= 15;
  };
  header();
  for (const item of invoice.lines) {
    const rows = wrap(item.description, regular, 9, 320);
    if (y - rows.length * 12 < 160) {
      page = doc.addPage([595.28, 841.89]);
      y = 780;
      header();
    }
    rightText(`${item.vatRatePercent} %`, 440);
    rightText(formatMoney(item.netCents, invoice.locale), right);
    for (const row of rows) {
      text(row, left, 9);
      y -= 12;
    }
    y -= 5;
  }

  rule();
  y -= 18;
  const totals: [string, number, boolean][] = [
    [l('Nettobetrag', 'Net amount'), invoice.netCents, false],
    [`${l('Umsatzsteuer', 'VAT')} ${invoice.lines[0]?.vatRatePercent ?? ''} %`, invoice.vatCents, false],
    [l('Gesamtbetrag', 'Total'), invoice.grossCents, true],
  ];
  for (const [k, v, strong] of totals) {
    text(k, 330, strong ? 11 : 9.5, strong ? bold : regular);
    rightText(formatMoney(v, invoice.locale), right, strong ? 11 : 9.5, strong ? bold : regular, strong ? royal : navy);
    y -= strong ? 20 : 14;
  }
  // A voucher settles part of the total; it does not reduce the taxable amount.
  if (invoice.paidByVoucherCents > 0) {
    text(l('Davon durch Gutschein beglichen', 'Settled by voucher'), 330, 9.5);
    rightText(formatMoney(-invoice.paidByVoucherCents, invoice.locale), right, 9.5);
    y -= 14;
    text(l('Noch zu zahlen', 'Amount due'), 330, 11, bold);
    rightText(formatMoney(invoice.status === 'paid' ? 0 : invoice.grossCents - invoice.paidByVoucherCents, invoice.locale), right, 11, bold, royal);
    y -= 20;
  }

  y -= 12;
  const note =
    invoice.status === 'paid'
      ? l('Der Betrag wurde bereits bezahlt.', 'This amount has already been paid.')
      : invoice.type === 'credit_note'
        ? l('Der Betrag wird gutgeschrieben bzw. erstattet.', 'This amount will be credited or refunded.')
        : l(`Zahlbar ohne Abzug bis ${invoice.dueAt ? formatDate(invoice.dueAt, 'de') : '—'} unter Angabe der Rechnungsnummer.`, `Payable without deduction by ${invoice.dueAt ? formatDate(invoice.dueAt, 'en') : '—'}, quoting the invoice number.`);
  text(note, left, 9);
  y -= 14;
  if (invoice.status !== 'paid' && invoice.type !== 'credit_note') text(`${provider.bankName} · IBAN ${provider.iban} · BIC ${provider.bic}`, left, 9, regular, muted);

  y = 70;
  rule();
  y -= 14;
  text(`${provider.legalName} · ${provider.managingDirector} · ${provider.registerCourt} ${provider.registerNumber}`, left, 7.5, regular, muted);
  y -= 11;
  text(`${l('USt-IdNr.', 'VAT ID')} ${provider.vatId} · ${l('Steuernummer', 'Tax number')} ${provider.taxNumber}`, left, 7.5, regular, muted);

  // Never let an incomplete setup pass for a valid tax invoice.
  if (isPlaceholder(provider.legalName) || (isPlaceholder(provider.vatId) && isPlaceholder(provider.taxNumber))) {
    for (const p of doc.getPages()) {
      p.drawText(l('ENTWURF – Anbieterangaben unvollständig', 'DRAFT – provider data incomplete'), { x: 60, y: 815, size: 11, font: bold, color: rgb(0.7, 0.14, 0.09) });
    }
  }
  return doc.save();
}
