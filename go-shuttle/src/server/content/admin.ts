import type { z } from 'zod';
import { audit, changes } from '../audit';
import { getPricingSettings, getProviderSettings } from './queries';
import type { Actor } from '../booking/context';
import { getDb } from '../db';
import { contentPages, pricingSettings, providerSettings, type PricingSettingsData, type ProviderSettingsData } from '../db/schema';
import type { contentSchema } from '@/shared/settings-schema';

export async function savePricingSettings(data: PricingSettingsData, actor: Actor) {
  const before = await getPricingSettings();
  await getDb().insert(pricingSettings).values({ id: 1, data }).onConflictDoUpdate({ target: pricingSettings.id, set: { data, updatedAt: new Date() } });
  await audit({ actorUserId: actor.userId, action: 'pricing.updated', entity: 'pricing', data: { changes: changes(before as unknown as Record<string, unknown>, data as unknown as Record<string, unknown>) }, ip: actor.ip });
}

export async function saveProviderSettings(data: ProviderSettingsData, actor: Actor) {
  const before = await getProviderSettings();
  await getDb().insert(providerSettings).values({ id: 1, data }).onConflictDoUpdate({ target: providerSettings.id, set: { data, updatedAt: new Date() } });
  await audit({ actorUserId: actor.userId, action: 'provider.updated', entity: 'provider', data: { changes: changes(before, data) }, ip: actor.ip });
}

export async function saveContentPage(page: z.output<typeof contentSchema>, actor: Actor) {
  await getDb()
    .insert(contentPages)
    .values({ ...page, updatedByUserId: actor.userId })
    .onConflictDoUpdate({ target: [contentPages.slug, contentPages.locale], set: { title: page.title, body: page.body, updatedByUserId: actor.userId, updatedAt: new Date() } });
  await audit({ actorUserId: actor.userId, action: 'content.updated', entity: 'content', entityId: `${page.slug}:${page.locale}`, ip: actor.ip });
}
