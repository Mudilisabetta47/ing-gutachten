import { z } from 'zod';
import { beginTotpEnrollment, verifySecondFactor } from '@/server/auth/service';
import { route } from '@/server/http/route';
import QRCode from 'qrcode';

export const GET = route({ auth: 'user', allowPendingMfa: true, limit: { name: '2fa-setup', max: 10, windowSeconds: 600 } }, async ({ session }) => {
  const { secret, uri } = await beginTotpEnrollment(session!.user.id);
  return { secret, qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) };
});

const body = z.object({ code: z.string().min(6).max(20) });

export const POST = route({ auth: 'user', allowPendingMfa: true, body, limit: { name: '2fa', max: 10, windowSeconds: 600 } }, async ({ body, session }) => {
  return verifySecondFactor(session!.user.id, session!.tokenHash, body.code);
});
