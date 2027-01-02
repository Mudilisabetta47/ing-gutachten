import { requestActor } from '@/server/booking/request-actor';
import { createQuote } from '@/server/booking/quote';
import { route } from '@/server/http/route';
import { quoteRequestSchema } from '@/shared/booking-schema';

export const POST = route({ auth: 'optional', body: quoteRequestSchema, limit: { name: 'quote', max: 40, windowSeconds: 300 } }, async ({ req, body, session, ip }) => {
  const quote = await createQuote(body, await requestActor(req.nextUrl, session, ip));
  return {
    id: quote.id,
    expiresAt: quote.expiresAt,
    request: quote.request,
    route: quote.route,
    returnRoute: quote.returnRoute,
    serviceAreaOk: quote.serviceAreaOk,
    prices: quote.prices,
    voucher: quote.voucher,
  };
});
