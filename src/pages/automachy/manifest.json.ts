import type { APIRoute } from 'astro';
import { manifestResponse, type EdgeCache } from '@/src/lib/automachy';

/**
 * The manifest of Automachy's newest release, passed on from GitHub (`src/lib/automachy.ts`).
 *
 * This address is a contract with every build of the game that exists: `update.gd` in the game
 * repository asks for it at each start, so it never moves. A proxy and not a redirect, because
 * the project page reads the same file from the browser, and GitHub's release files carry no CORS
 * header, so a redirect would leave the page unable to read it. A proxy also gives this site
 * the say over the cache time and the answer when no release exists yet.
 *
 * On demand, like the two KV routes: the answer changes with each release, with no new deploy.
 */
export const prerender = false;

/** The Workers cache, where one exists. `astro dev` and the tests run with none. */
function edgeCache(): EdgeCache | undefined {
  const storage = globalThis.caches as (CacheStorage & { default?: EdgeCache }) | undefined;
  return storage?.default;
}

export const GET = (() => manifestResponse(fetch, edgeCache())) satisfies APIRoute;
