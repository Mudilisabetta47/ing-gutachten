/** Booking draft handed from the hero and service pages to the booking flow. */
import type { GeoPoint } from '@/server/db/schema';

export type Draft = {
  tripType?: 'one_way' | 'return' | 'hourly';
  pickup?: GeoPoint | null;
  dropoff?: GeoPoint | null;
  stops?: (GeoPoint | null)[];
  date?: string;
  time?: string;
  passengers?: number;
  luggage?: number;
  durationHours?: number;
  classCode?: string;
};

const KEY = 'gs.booking.draft';

export function saveDraft(draft: Draft) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    /* private mode – the flow simply starts empty */
  }
}

export function loadDraft(): Draft | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}
