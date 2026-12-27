import deBooking from './de/booking';
import deCommon from './de/common';
import deOps from './de/ops';
import dePortal from './de/portal';
import deSite from './de/site';
import enBooking from './en/booking';
import enCommon from './en/common';
import enOps from './en/ops';
import enPortal from './en/portal';
import enSite from './en/site';

const de = { common: deCommon, site: deSite, booking: deBooking, ...dePortal, ...deOps };
const en: typeof de = { common: enCommon, site: enSite, booking: enBooking, ...enPortal, ...enOps };

export type Messages = typeof de;
export const messages: Record<'de' | 'en', Messages> = { de, en };
