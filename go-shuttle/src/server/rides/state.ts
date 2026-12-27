/** Driver ride lifecycle. Only forward steps, one at a time. */
import type { rides } from '../db/schema';

export type RideStatus = (typeof rides.$inferSelect)['status'];

export const DRIVER_FLOW: RideStatus[] = ['assigned', 'accepted', 'en_route', 'arrived', 'passenger_on_board', 'in_progress', 'destination_reached', 'completed'];

export function nextStatus(current: RideStatus): RideStatus | null {
  const i = DRIVER_FLOW.indexOf(current);
  return i >= 0 && i < DRIVER_FLOW.length - 1 ? DRIVER_FLOW[i + 1]! : null;
}
