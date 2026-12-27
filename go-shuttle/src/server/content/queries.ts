import { and, asc, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { contentPages, extras, pricingSettings, providerSettings, vehicleClasses, type ProviderSettingsData } from '../db/schema';
import { DEFAULT_PRICING, DEFAULT_PROVIDER } from './defaults';

export async function getVehicleClasses(activeOnly = true) {
  const db = getDb();
  return db
    .select()
    .from(vehicleClasses)
    .where(activeOnly ? eq(vehicleClasses.active, true) : undefined)
    .orderBy(asc(vehicleClasses.sortOrder), asc(vehicleClasses.code));
}

export async function getProviderSettings(): Promise<ProviderSettingsData> {
  const [row] = await getDb().select().from(providerSettings).where(eq(providerSettings.id, 1));
  return { ...DEFAULT_PROVIDER, ...(row?.data ?? {}) };
}

export async function getPricingSettings() {
  const [row] = await getDb().select().from(pricingSettings).where(eq(pricingSettings.id, 1));
  return { ...DEFAULT_PRICING, ...(row?.data ?? {}) };
}

export async function getActiveExtras() {
  return getDb().select().from(extras).where(eq(extras.active, true)).orderBy(asc(extras.sortOrder));
}

export async function getContentPage(slug: string, locale: string) {
  const [row] = await getDb()
    .select()
    .from(contentPages)
    .where(and(eq(contentPages.slug, slug), eq(contentPages.locale, locale)));
  return row ?? null;
}

/** A value that is still a `[PLACEHOLDER]` must not be presented as a real contact. */
export const isPlaceholder = (value: string) => !value || /^\[.*\]$/.test(value.trim());
