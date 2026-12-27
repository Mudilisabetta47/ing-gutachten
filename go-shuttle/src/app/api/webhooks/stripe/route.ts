import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse } from '@/server/http/route';
import { flushNotificationsSoon } from '@/server/notifications/dispatch';
import { handleStripeEvent, verifyStripeEvent } from '@/server/payments/stripe';

// Raw body + signature verification; no session, no CSRF (Stripe is not a browser).
export async function POST(req: NextRequest) {
  try {
    const payload = await req.text();
    const event = verifyStripeEvent(payload, req.headers.get('stripe-signature'));
    const result = await handleStripeEvent(event);
    flushNotificationsSoon();
    return NextResponse.json({ received: true, result });
  } catch (error) {
    return errorResponse(error, req); // a 5xx makes Stripe retry
  }
}
