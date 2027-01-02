/** What the customer still owes: the gross price less the part a voucher settles. */
export const amountDue = (booking: { grossCents: number | null; voucherCents: number }) => Math.max(0, (booking.grossCents ?? 0) - booking.voucherCents);
