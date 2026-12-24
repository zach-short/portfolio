// The parts of a download page that more than one app uses: the route that passes the manifest of
// the newest GitHub release on to the site's own address, and how a size is written.

// Automachy gives its whole update check 5 seconds, so the route gives up first and says so.
const UPSTREAM_TIMEOUT_MS = 4000;
// A checked answer (the manifest, or GitHub's 404 before the first release) is kept for a minute
// in the Workers cache of the Cloudflare location that served it, under `cacheKey`. So a request
// costs GitHub at most one manifest fetch (about three requests, with GitHub's redirects) a minute
// for each location, and a new release shows within a minute. GitHub's own answers cannot be
// kept by the fetch cache: the first hop is a 302 with `no-cache` and a cookie, and the last is a
// signed address that changes each time. A 503 is never kept. The Cache API works only on a custom
// domain, and this Worker is served only on `zacharyshort.com` and `www` (`wrangler.jsonc`).
const CACHE_SECONDS = 60;

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

export interface EdgeCache {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
}

export function formatSize(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const VERSION = /^[0-9]{1,9}(\.[0-9]{1,9}){0,5}$/;

function manifestOk(body: ArrayBuffer): Response {
  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' },
  });
}

function problem(error: string, status: 404 | 503): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export interface ManifestSource {
  manifestUrl: string;
  cacheKey: string;
  maxBytes: number;
  isRelease(value: unknown): boolean;
}

const NO_RELEASE = 'no release yet';
const NO_ANSWER = 'the release list did not answer';

function usable(source: ManifestSource, body: ArrayBuffer): boolean {
  if (body.byteLength === 0 || body.byteLength > source.maxBytes) return false;
  try {
    return source.isRelease(JSON.parse(new TextDecoder().decode(body)));
  } catch {
    return false;
  }
}

type Checked = { status: 200; body: ArrayBuffer } | { status: 404 };

function answerOf(checked: Checked): Response {
  return checked.status === 200 ? manifestOk(checked.body) : problem(NO_RELEASE, 404);
}

async function fromCache(key: string, cache: EdgeCache | undefined): Promise<Checked | null> {
  try {
    const hit = await cache?.match(key);
    if (hit?.status === 200) return { status: 200, body: await hit.arrayBuffer() };
    if (hit?.status === 404) return { status: 404 };
  } catch {
    // A cache that fails is a miss: GitHub is asked as if no cache existed.
  }
  return null;
}

async function toCache(key: string, cache: EdgeCache | undefined, checked: Checked): Promise<void> {
  // A copy, because a response may take its buffer over, and the caller still sends the original.
  const body = checked.status === 200 ? checked.body.slice(0) : null;
  const kept = new Response(body, { status: checked.status, headers: { 'cache-control': `public, max-age=${CACHE_SECONDS}` } });
  await cache?.put(key, kept).catch(() => undefined);
}

async function fromGitHub(source: ManifestSource, fetcher: Fetcher): Promise<Checked | null> {
  let upstream: Response;
  try {
    upstream = await fetcher(source.manifestUrl, { redirect: 'follow', signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  } catch {
    return null;
  }
  if (upstream.status === 404) return { status: 404 };
  if (!upstream.ok || Number(upstream.headers.get('content-length') ?? 0) > source.maxBytes) return null;
  const body = await upstream.arrayBuffer().catch(() => new ArrayBuffer(0));
  return usable(source, body) ? { status: 200, body } : null;
}

/**
 * The newest manifest byte for byte, a 404 while no release exists, and a 503 when GitHub fails,
 * is slow, refuses, or sends something that is not a manifest. The client never keeps an answer
 * (`no-cache`, `no-store`); the edge keeps the checked ones.
 */
export async function proxiedManifest(source: ManifestSource, fetcher: Fetcher, cache?: EdgeCache): Promise<Response> {
  const cached = await fromCache(source.cacheKey, cache);
  if (cached) return answerOf(cached);
  const checked = await fromGitHub(source, fetcher);
  if (!checked) return problem(NO_ANSWER, 503);
  await toCache(source.cacheKey, cache, checked);
  return answerOf(checked);
}
