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

import { VERSION, isRecord, proxiedManifest, type EdgeCache, type Fetcher } from '@/src/lib/release-manifest';

export { formatSize, type EdgeCache, type Fetcher } from '@/src/lib/release-manifest';

export const RELEASE_MANIFEST_URL =
  'https://github.com/zach-short/automachy-releases/releases/latest/download/manifest.json';

export const RELEASES_PAGE_URL = 'https://github.com/zach-short/automachy-releases/releases';

export const MANIFEST_PATH = '/automachy/manifest.json';

export const CACHE_KEY = 'https://zacharyshort.com/automachy/manifest.json';

export const DOWNLOAD_HOSTS = ['github.com'];

export const MANIFEST_MAX_BYTES = 64 * 1024;

export type System = 'macos' | 'windows';
export const SYSTEMS: System[] = ['macos', 'windows'];

export type Package = 'dmg' | 'zip';

export interface Download {
  system: System;
  url: string;
  size: number;
  package: Package;
}

export function packageOf(url: string): Package {
  return new URL(url).pathname.toLowerCase().endsWith('.dmg') ? 'dmg' : 'zip';
}

export interface Release {
  version: string;
  downloads: Download[];
}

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

export function readRelease(value: unknown): Release | null {
  if (!isRecord(value) || typeof value.version !== 'string' || !VERSION.test(value.version)) return null;
  const platforms = isRecord(value.platforms) ? value.platforms : {};
  const downloads = SYSTEMS.map((system) => downloadOf(platforms, system)).filter((d): d is Download => d !== null);
  return { version: value.version, downloads };
}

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

export function ordered(downloads: Download[], system: System | null): Download[] {
  return [...downloads].sort((a, b) => Number(b.system === system) - Number(a.system === system));
}

/**
 * The answer of `GET /automachy/manifest.json` (`release-manifest.ts`). The game treats both errors
 * as a silent failed check; the page shows its own line for each.
 */
export function manifestResponse(fetcher: Fetcher, cache?: EdgeCache): Promise<Response> {
  const source = {
    manifestUrl: RELEASE_MANIFEST_URL,
    cacheKey: CACHE_KEY,
    maxBytes: MANIFEST_MAX_BYTES,
    isRelease: (value: unknown) => readRelease(value) !== null,
  };
  return proxiedManifest(source, fetcher, cache);
}
