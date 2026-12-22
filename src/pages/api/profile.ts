import type { APIRoute } from 'astro';
import { json, parseJson } from '@/src/lib/http';
import { MAX_PROFILE_BYTES, parseProfile } from '@/src/lib/profile';
import { putProfile } from '@/src/lib/profile-store';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const body = await request.text();
  if (byteLength(body) > MAX_PROFILE_BYTES) return json({ error: 'profile too large' }, 413);

  const profile = parseProfile(parseJson(body));
  if (profile === null) return json({ error: 'not a profile' }, 400);

  return json({ id: await putProfile(profile) }, 201);
};

function byteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

export const ALL: APIRoute = () => json({ error: 'POST a profile here' }, 405);
