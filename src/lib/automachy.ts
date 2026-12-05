// Automachy's release manifest, as the site reads it. The game repository writes the file
// (`tools/release.sh`) and uploads it to every GitHub release of the public repository
// `zach-short/automachy-releases`; the game asks for it at `/automachy/manifest.json` on this site
// at each start (`update.gd`, RELEASE_URL). Builds that people already have hold that address, so
// the path is permanent and the host behind it is not: the route passes the newest manifest on.
//
// The shape, from `update.gd`:
//   {"version", "engine", "settings", "page",
//    "platforms": {"macos": {"pack": {url, size, sha256}, "download": {url, size, sha256, file}},
//                  "windows": {...}, "linux": {...}}}
// Only `version` and each platform's `download` matter here. The game checks the rest itself.

/** GitHub answers this with the asset of the newest release that is not a draft or a pre-release. */
export const RELEASE_MANIFEST_URL =
  'https://github.com/zach-short/automachy-releases/releases/latest/download/manifest.json';

/** The list of every release, for a visitor whose browser runs no script. */
export const RELEASES_PAGE_URL = 'https://github.com/zach-short/automachy-releases/releases';

export const MANIFEST_PATH = '/automachy/manifest.json';

// The game refuses a larger manifest (update.gd, MANIFEST_MAX_BYTES), so the route does too.
const MANIFEST_MAX_BYTES = 64 * 1024;
// The game gives its whole check 5 seconds. A slower answer from GitHub is a failed check for
// the game anyway, so the route gives up first and says so.
const UPSTREAM_TIMEOUT_MS = 4000;
// The edge keeps GitHub's answer for a minute, a 404 included, so a game start costs GitHub at
// most one request a minute for each Cloudflare location. A new release shows within a minute.
const EDGE_CACHE_SECONDS = 60;
// The same rule as update.gd: the version is also a part of a file name.
const VERSION = /^[0-9]{1,9}(\.[0-9]{1,9}){0,5}$/;

/** The two systems the game is released for (the game repository's CLAUDE.md, Stack). */
export type System = 'macos' | 'windows';
export const SYSTEMS: System[] = ['macos', 'windows'];

export interface Download {
  system: System;
  url: string;
  size: number;
}

export interface Release {
  version: string;
  downloads: Download[];
}

/** `cf` is Cloudflare's own field on a subrequest; outside a Worker it is ignored. */
type UpstreamInit = RequestInit & { cf?: { cacheEverything?: boolean; cacheTtlByStatus?: Record<string, number> } };
export type Fetcher = (url: string, init: UpstreamInit) => Promise<Response>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function downloadOf(platforms: Record<string, unknown>, system: System): Download | null {
  const entry = platforms[system];
  const download = isRecord(entry) ? entry.download : undefined;
  if (!isRecord(download)) return null;
  const { url, size } = download;
  if (typeof url !== 'string' || !url.startsWith('https://')) return null;
  if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) return null;
  return { system, url, size };
}

/** The version and the downloads of a parsed manifest, or null for anything else. */
export function readRelease(value: unknown): Release | null {
  if (!isRecord(value) || typeof value.version !== 'string' || !VERSION.test(value.version)) return null;
  const platforms = isRecord(value.platforms) ? value.platforms : {};
  const downloads = SYSTEMS.map((system) => downloadOf(platforms, system)).filter((d): d is Download => d !== null);
  return { version: value.version, downloads };
}

/** "412 MB", "1.2 GB", in decimal units. A visitor needs only a rough size before a download. */
export function formatSize(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

export const SYSTEM_NAMES: Record<System, string> = { macos: 'Mac', windows: 'Windows' };

/**
 * The visitor's computer, or null for a phone, a tablet or anything else. An iPhone's and an
 * iPad's user agent also say "Mac OS X", so those are ruled out first.
 */
export function systemOf(userAgent: string, platform = ''): System | null {
  if (/iPhone|iPad|iPod|Android/i.test(userAgent)) return null;
  const text = `${platform} ${userAgent}`;
  if (/Windows|Win32|Win64/i.test(text)) return 'windows';
  if (/macOS|Macintosh|Mac OS X|MacIntel/i.test(text) && !/Mobile/i.test(userAgent)) return 'macos';
  return null;
}

/** The downloads with the visitor's own system first, and otherwise in SYSTEMS order. */
export function ordered(downloads: Download[], system: System | null): Download[] {
  return [...downloads].sort((a, b) => Number(b.system === system) - Number(a.system === system));
}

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

/** A manifest body that the game would take, judged on its size, its JSON and its version. */
function usable(body: ArrayBuffer): boolean {
  if (body.byteLength === 0 || body.byteLength > MANIFEST_MAX_BYTES) return false;
  try {
    return readRelease(JSON.parse(new TextDecoder().decode(body))) !== null;
  } catch {
    return false;
  }
}

/**
 * The answer of `GET /automachy/manifest.json`: the newest manifest byte for byte, a 404 while no
 * release exists, and a 503 when GitHub fails, is slow or sends something that is not a manifest.
 * The game treats both errors as a silent failed check; the page shows its own line for each.
 */
export async function manifestResponse(fetcher: Fetcher): Promise<Response> {
  let upstream: Response;
  try {
    upstream = await fetcher(RELEASE_MANIFEST_URL, {
      redirect: 'follow',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': EDGE_CACHE_SECONDS, '404': EDGE_CACHE_SECONDS, '500-599': 0 } },
    });
  } catch {
    return problem('the release list did not answer', 503);
  }
  if (upstream.status === 404) return problem('no release yet', 404);
  if (!upstream.ok) return problem('the release list did not answer', 503);
  const body = await upstream.arrayBuffer().catch(() => new ArrayBuffer(0));
  return usable(body) ? manifestOk(body) : problem('the newest release has no usable manifest', 503);
}
