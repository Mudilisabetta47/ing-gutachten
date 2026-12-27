import { partnerBooking } from '@/server/booking/partner-view';
import { getBookingByReference } from '@/server/booking/service';
import { partnerRoute } from '@/server/http/partner';

export const GET = partnerRoute<{ reference: string }>(async ({ actor, params }) => partnerBooking(await getBookingByReference(params.reference, { ...actor, company: { ...actor.company!, role: 'approver' } })));
