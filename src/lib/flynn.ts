// Flynn's release manifest, as the site reads it. `scripts/release_dmg.sh` in the Flynn repository
// writes the file and uploads it to each release of `zach-short/flynn-releases`.
// The shape: {"version", "url", "size", "sha256"}.

import { VERSION, isRecord, proxiedManifest, type EdgeCache, type Fetcher } from '@/src/lib/release-manifest';

const RELEASES_URL = 'https://github.com/zach-short/flynn-releases/releases';

export const RELEASE_MANIFEST_URL = `${RELEASES_URL}/latest/download/manifest.json`;

export const MANIFEST_PATH = '/flynn/manifest.json';

export const CACHE_KEY = 'https://zacharyshort.com/flynn/manifest.json';

const MANIFEST_MAX_BYTES = 8 * 1024;

export interface Release {
  version: string;
  url: string;
  size: number;
}

export function readRelease(value: unknown): Release | null {
  if (!isRecord(value)) return null;
  const { version, url, size } = value;
  if (typeof version !== 'string' || !VERSION.test(version)) return null;
  if (url !== `${RELEASES_URL}/download/v${version}/Flynn-${version}.dmg`) return null;
  if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) return null;
  return { version, url, size };
}

export function manifestResponse(fetcher: Fetcher, cache?: EdgeCache): Promise<Response> {
  const source = {
    manifestUrl: RELEASE_MANIFEST_URL,
    cacheKey: CACHE_KEY,
    maxBytes: MANIFEST_MAX_BYTES,
    isRelease: (value: unknown) => readRelease(value) !== null,
  };
  return proxiedManifest(source, fetcher, cache);
}
