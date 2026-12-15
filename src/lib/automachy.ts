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

/**
 * The one key the checked answer is kept under in the Workers cache. Fixed, so the apex and `www`
 * share it; the cache never sends it anywhere, it is only a name.
 */
export const CACHE_KEY = 'https://zacharyshort.com/automachy/manifest.json';

/**
 * The hosts a download button may point at. Item 141 of the game repository writes each download
 * as `https://github.com/zach-short/automachy-releases/releases/download/v<version>/<file>`, and
 * GitHub redirects it to its own file host from there. Anything else in a manifest gets no button.
 */
export const DOWNLOAD_HOSTS = ['github.com'];

// The game refuses a larger manifest (update.gd, MANIFEST_MAX_BYTES), so the route does too.
export const MANIFEST_MAX_BYTES = 64 * 1024;
// The game gives its whole check 5 seconds. A slower answer from GitHub is a failed check for
// the game anyway, so the route gives up first and says so.
const UPSTREAM_TIMEOUT_MS = 4000;
// A checked answer (the manifest, or GitHub's 404 before the first release) is kept for a minute
// in the Workers cache of the Cloudflare location that served it, under CACHE_KEY. So a game start
// costs GitHub at most one manifest fetch (about three requests, with GitHub's redirects) a minute
// for each location, and a new release shows within a minute. GitHub's own answers cannot be
// kept by the fetch cache: the first hop is a 302 with `no-cache` and a cookie, and the last is a
// signed address that changes each time. A 503 is never kept. The Cache API works only on a custom
// domain, and this Worker is served only on `zacharyshort.com` and `www` (`wrangler.jsonc`).
const CACHE_SECONDS = 60;
// The same rule as update.gd: the version is also a part of a file name.
const VERSION = /^[0-9]{1,9}(\.[0-9]{1,9}){0,5}$/;

/** The two systems the game is released for (the game repository's CLAUDE.md, Stack). */
export type System = 'macos' | 'windows';
export const SYSTEMS: System[] = ['macos', 'windows'];

/**
 * How a download is packed. Since 2026.12.7 the Mac download is a notarized disk image (the game
 * repository's `tools/notarize.sh`); the releases before it, and every Windows release, are a zip.
 * The install steps differ, so the page picks them by this.
 */
export type Package = 'dmg' | 'zip';

export interface Download {
  system: System;
  url: string;
  size: number;
  package: Package;
}

/** The package of a download address, read from the end of its path. */
export function packageOf(url: string): Package {
  return new URL(url).pathname.toLowerCase().endsWith('.dmg') ? 'dmg' : 'zip';
}

export interface Release {
  version: string;
  downloads: Download[];
}

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** The two calls of the Workers cache (`caches.default`) that the route makes. */
export interface EdgeCache {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** An https address on one of DOWNLOAD_HOSTS. */
export function allowedDownload(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && DOWNLOAD_HOSTS.includes(parsed.hostname);
  } catch {
    return false;
  }
}

function downloadOf(platforms: Record<string, unknown>, system: System): Download | null {
  const entry = platforms[system];
  const download = isRecord(entry) ? entry.download : undefined;
  if (!isRecord(download)) return null;
  const { url, size } = download;
  if (typeof url !== 'string' || !allowedDownload(url)) return null;
  if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) return null;
  return { system, url, size, package: packageOf(url) };
}

/** The version and the downloads of a parsed manifest, or null for anything else. */
export function readRelease(value: unknown): Release | null {
  if (!isRecord(value) || typeof value.version !== 'string' || !VERSION.test(value.version)) return null;
  const platforms = isRecord(value.platforms) ? value.platforms : {};
  const downloads = SYSTEMS.map((system) => downloadOf(platforms, system)).filter((d): d is Download => d !== null);
  return { version: value.version, downloads };
}

/** Build links only for published installers at the expected location in the official repository. */
export function readGitHubRelease(value: unknown): Release | null {
  if (!isRecord(value) || value.draft !== false || value.prerelease !== false) return null;
  if (typeof value.tag_name !== 'string' || !value.tag_name.startsWith('v')) return null;
  const version = value.tag_name.slice(1);
  if (!VERSION.test(version) || !Array.isArray(value.assets)) return null;

  const platforms: Partial<Record<System, { download: { url: string; size: number } }>> = {};
  for (const system of SYSTEMS) {
    const name = `Automachy-${version}-${system}.${system === 'macos' ? 'dmg' : 'zip'}`;
    const asset: unknown = value.assets.find((item: unknown) => isRecord(item) && item.name === name);
    if (!isRecord(asset) || asset.state !== 'uploaded' || typeof asset.size !== 'number') continue;
    const url = `${RELEASES_PAGE_URL}/download/v${version}/${name}`;
    platforms[system] = { download: { url, size: asset.size } };
  }
  return readRelease({ version, platforms });
}

/** "412 MB", "1.2 GB", in decimal units. A visitor needs only a rough size before a download. */
export function formatSize(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

export const SYSTEM_NAMES: Record<System, string> = { macos: 'Mac', windows: 'Windows' };

/**
 * The visitor's computer, or null for a phone, a tablet or anything else. An iPhone's user agent
 * also says "Mac OS X", so phones are ruled out first. An iPad that asks for the desktop site says
 * "Macintosh" exactly like a Mac; only its touch points tell it apart (`touchPoints`, from
 * `navigator.maxTouchPoints`, is 0 on a Mac).
 */
export function systemOf(userAgent: string, platform = '', touchPoints = 0): System | null {
  if (/iPhone|iPad|iPod|Android/i.test(userAgent)) return null;
  const text = `${platform} ${userAgent}`;
  if (/Windows|Win32|Win64/i.test(text)) return 'windows';
  if (/macOS|Macintosh|Mac OS X|MacIntel/i.test(text) && !/Mobile/i.test(userAgent)) return touchPoints > 1 ? null : 'macos';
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

const NO_RELEASE = 'no release yet';
const NO_ANSWER = 'the release list did not answer';

/** A manifest body that the game would take, judged on its size, its JSON and its version. */
function usable(body: ArrayBuffer): boolean {
  if (body.byteLength === 0 || body.byteLength > MANIFEST_MAX_BYTES) return false;
  try {
    return readRelease(JSON.parse(new TextDecoder().decode(body))) !== null;
  } catch {
    return false;
  }
}

/** What the cache keeps: the manifest bytes as a 200, or an empty 404. Nothing else. */
type Checked = { status: 200; body: ArrayBuffer } | { status: 404 };

function answerOf(checked: Checked): Response {
  return checked.status === 200 ? manifestOk(checked.body) : problem(NO_RELEASE, 404);
}

async function fromCache(cache: EdgeCache | undefined): Promise<Checked | null> {
  try {
    const hit = await cache?.match(CACHE_KEY);
    if (hit?.status === 200) return { status: 200, body: await hit.arrayBuffer() };
    if (hit?.status === 404) return { status: 404 };
  } catch {
    // A cache that fails is a miss: GitHub is asked as if no cache existed.
  }
  return null;
}

async function toCache(cache: EdgeCache | undefined, checked: Checked): Promise<void> {
  // A copy, because a response may take its buffer over, and the caller still sends the original.
  const body = checked.status === 200 ? checked.body.slice(0) : null;
  const kept = new Response(body, { status: checked.status, headers: { 'cache-control': `public, max-age=${CACHE_SECONDS}` } });
  await cache?.put(CACHE_KEY, kept).catch(() => undefined);
}

/** GitHub's answer, checked: a manifest, no release, or null for every kind of failure. */
async function fromGitHub(fetcher: Fetcher): Promise<Checked | null> {
  let upstream: Response;
  try {
    upstream = await fetcher(RELEASE_MANIFEST_URL, { redirect: 'follow', signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
  } catch {
    return null;
  }
  if (upstream.status === 404) return { status: 404 };
  if (!upstream.ok || Number(upstream.headers.get('content-length') ?? 0) > MANIFEST_MAX_BYTES) return null;
  const body = await upstream.arrayBuffer().catch(() => new ArrayBuffer(0));
  return usable(body) ? { status: 200, body } : null;
}

/**
 * The answer of `GET /automachy/manifest.json`: the newest manifest byte for byte, a 404 while no
 * release exists, and a 503 when GitHub fails, is slow, refuses, or sends something that is not a
 * manifest. The game treats both errors as a silent failed check; the page shows its own line for
 * each. The client never keeps an answer (`no-cache`, `no-store`); the edge keeps the checked ones.
 */
export async function manifestResponse(fetcher: Fetcher, cache?: EdgeCache): Promise<Response> {
  const cached = await fromCache(cache);
  if (cached) return answerOf(cached);
  const checked = await fromGitHub(fetcher);
  if (!checked) return problem(NO_ANSWER, 503);
  await toCache(cache, checked);
  return answerOf(checked);
}
