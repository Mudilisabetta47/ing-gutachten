import deBooking from './de/booking';
import deCommon from './de/common';
import deSite from './de/site';
import enBooking from './en/booking';
import enCommon from './en/common';
import enSite from './en/site';

const de = { common: deCommon, site: deSite, booking: deBooking };
const en: typeof de = { common: enCommon, site: enSite, booking: enBooking };

export type Messages = typeof de;
export const messages: Record<'de' | 'en', Messages> = { de, en };
