/** Delivery adapters. Without SMTP, development writes mails to disk. */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../env';

export type Delivery = { status: 'sent' | 'skipped'; detail?: string };

let transport: Transporter | null = null;

export async function sendEmail(to: string, mail: { subject: string; html: string; text: string }): Promise<Delivery> {
  const e = env();
  if (e.SMTP_URL) {
    transport ??= nodemailer.createTransport(e.SMTP_URL);
    await transport.sendMail({ from: e.MAIL_FROM, to, subject: mail.subject, html: mail.html, text: mail.text });
    return { status: 'sent' };
  }
  if (e.NODE_ENV === 'production') return { status: 'skipped', detail: 'SMTP_URL not configured' };
  await mkdir(e.MAIL_FILE_DIR, { recursive: true });
  const name = `${Date.now()}-${to.replace(/[^a-z0-9@.]+/gi, '_')}-${Math.random().toString(36).slice(2, 7)}`;
  await writeFile(join(e.MAIL_FILE_DIR, `${name}.html`), mail.html);
  await writeFile(join(e.MAIL_FILE_DIR, `${name}.txt`), `To: ${to}\nSubject: ${mail.subject}\n\n${mail.text}`);
  return { status: 'sent', detail: 'written to file (development)' };
}

export async function sendSms(to: string, body: string): Promise<Delivery> {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM: from } = env();
  if (!sid || !token || !from) return { status: 'skipped', detail: 'SMS provider not configured' };
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`SMS provider responded ${res.status}`);
  return { status: 'sent' };
}

export const smsConfigured = () => Boolean(env().TWILIO_ACCOUNT_SID && env().TWILIO_AUTH_TOKEN && env().TWILIO_FROM);
