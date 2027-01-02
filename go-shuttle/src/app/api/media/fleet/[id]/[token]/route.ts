import { z } from 'zod';
import { readClassPhoto } from '@/server/content/fleet-images';
import { errorResponse } from '@/server/http/route';

/** Public vehicle photos. Every upload gets a new address, so they cache forever. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; token: string }> }) {
  try {
    const { id, token } = await params;
    const data = await readClassPhoto(z.uuid().parse(id), z.string().regex(/^[\w-]{8,64}$/).parse(token));
    return new Response(new Uint8Array(data), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
  } catch (error) {
    return errorResponse(error, req);
  }
}
