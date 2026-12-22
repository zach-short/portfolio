import type { APIRoute } from 'astro';

import { getCards } from '@/src/lib/og/cards';

export const GET: APIRoute = async () => {
  return new Response(JSON.stringify(await getCards()), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
