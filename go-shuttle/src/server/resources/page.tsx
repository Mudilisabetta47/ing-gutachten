import 'server-only';
import { ResourceManager } from '@/components/ops/resource-manager';
import type { Role } from '../auth/permissions';
import { listResource, refOptions, resourceMeta } from './service';

/** Server component: loads one administrable resource for the signed-in role. */
export async function ResourceSection({ name, role }: { name: string; role: Role }) {
  const meta = resourceMeta(name, role);
  const [rows, refs] = await Promise.all([listResource(name, role), refOptions(meta.fields)]);
  return <ResourceManager meta={meta} rows={rows} refs={refs} />;
}
