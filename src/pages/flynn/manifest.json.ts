import type { APIRoute } from 'astro';
import { manifestResponse } from '@/src/lib/flynn';
import { edgeCache } from '@/src/lib/edge-cache';

// A proxy and not a redirect: GitHub's release files carry no CORS header, so the page could not
// read a redirected answer. On demand, so a new release needs no deploy.
export const prerender = false;

export const GET = (() => manifestResponse(fetch, edgeCache())) satisfies APIRoute;
