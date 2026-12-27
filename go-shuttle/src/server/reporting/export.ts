import fontkit from '@pdf-lib/fontkit';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PDFDocument, rgb } from 'pdf-lib';

/** RFC 4180 CSV with a BOM for Excel. Formula-like cells are neutralised. */
export function toCsv(header: string[], rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => {
    let s = v == null ? '' : String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

/** Simple landscape table PDF with repeating header. */
export async function tablePdf(title: string, header: string[], rows: string[][], widths: number[]) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const dir = join(process.cwd(), 'node_modules', 'dejavu-fonts-ttf', 'ttf');
  const regular = await doc.embedFont(await readFile(join(dir, 'DejaVuSans.ttf')), { subset: true });
  const bold = await doc.embedFont(await readFile(join(dir, 'DejaVuSans-Bold.ttf')), { subset: true });
  const size = 8;
  const fit = (text: string, width: number) => {
    let out = text;
    while (out.length > 1 && regular.widthOfTextAtSize(out, size) > width - 6) out = out.slice(0, -2) + '…';
    return out;
  };
  let page = doc.addPage([841.89, 595.28]);
  let y = 550;
  const row = (cells: string[], font = regular) => {
    let x = 40;
    cells.forEach((c, i) => {
      page.drawText(fit(c, widths[i]!), { x, y, size, font, color: rgb(0.063, 0.106, 0.188) });
      x += widths[i]!;
    });
    y -= 15;
  };
  page.drawText(title, { x: 40, y, size: 14, font: bold });
  y -= 28;
  row(header, bold);
  for (const cells of rows) {
    if (y < 40) {
      page = doc.addPage([841.89, 595.28]);
      y = 550;
      row(header, bold);
    }
    row(cells);
  }
  return doc.save();
}
