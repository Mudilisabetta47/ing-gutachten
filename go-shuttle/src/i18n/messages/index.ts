import deCommon from './de/common';
import deSite from './de/site';
import enCommon from './en/common';
import enSite from './en/site';

const de = { common: deCommon, site: deSite };
const en: typeof de = { common: enCommon, site: enSite };

export type Messages = typeof de;
export const messages: Record<'de' | 'en', Messages> = { de, en };
