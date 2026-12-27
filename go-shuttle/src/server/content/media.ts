import 'server-only';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Returns the public URL of a licensed photo/video if someone has added it. */
export function media(path: string): string | null {
  return existsSync(join(process.cwd(), 'public', 'media', path)) ? `/media/${path}` : null;
}
