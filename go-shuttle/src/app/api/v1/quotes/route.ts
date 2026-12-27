import { createQuote } from '@/server/booking/quote';
import { partnerRoute } from '@/server/http/partner';
import { quoteRequestSchema } from '@/shared/booking-schema';

export const POST = partnerRoute(async ({ req, actor }) => {
  const quote = await createQuote(quoteRequestSchema.parse(await req.json()), actor);
  return { quoteId: quote.id, expiresAt: quote.expiresAt, distanceMeters: quote.route?.distanceM ?? null, durationSeconds: quote.route?.durationS ?? null, prices: quote.prices.map((p) => ({ vehicleClass: p.code, grossCents: p.grossCents, netCents: p.netCents, vatCents: p.vatCents, onRequestReason: p.onRequestReason, capacityOk: p.capacityOk })) };
});
