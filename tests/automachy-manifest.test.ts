import { describe, expect, spyOn, test } from 'bun:test';
import {
  CACHE_KEY,
  MANIFEST_MAX_BYTES,
  RELEASE_MANIFEST_URL,
  allowedDownload,
  formatSize,
  manifestResponse,
  ordered,
  readRelease,
  systemOf,
  type EdgeCache,
  type Fetcher,
} from '@/src/lib/automachy';
import * as route from '@/src/pages/automachy/manifest.json';

/**
 * `GET /automachy/manifest.json` and the page's reading of it. The game asks this address at each
 * start and treats any failure as silent, so a wrong answer here does not crash anything: it
 * just never offers an update. These tests are the only thing that sees it.
 */
const base = 'https://github.com/zach-short/automachy-releases/releases/download/v2026.12.3';
const manifest = {
  version: '2026.12.3',
  engine: '4.7.2',
  settings: 'abc',
  page: 'https://zacharyshort.com/projects/automachy',
  platforms: {
    macos: {
      pack: { url: `${base}/automachy-2026.12.3-macos.pck`, size: 1000, sha256: 'x' },
      download: { url: `${base}/Automachy-2026.12.3-macos.zip`, size: 412_000_000, sha256: 'y', file: 'Automachy-2026.12.3-macos.zip' },
    },
    windows: {
      download: { url: `${base}/Automachy-2026.12.3-windows.zip`, size: 98_500_000, sha256: 'z', file: 'Automachy-2026.12.3-windows.zip' },
    },
  },
};
const body = `${JSON.stringify(manifest, null, 1)}\n`;

interface Asked {
  url: string;
  init: RequestInit;
}

function answering(response: Response | Error): { fetcher: Fetcher; asked: Asked[] } {
  const asked: Asked[] = [];
  const fetcher: Fetcher = async (url, init) => {
    asked.push({ url, init });
    if (response instanceof Error) throw response;
    return response;
  };
  return { fetcher, asked };
}

/** A manifest body of exactly `bytes` bytes, padded inside the JSON so it still parses. */
function sized(bytes: number): string {
  const empty = JSON.stringify({ ...manifest, pad: '' });
  return JSON.stringify({ ...manifest, pad: 'x'.repeat(bytes - empty.length) });
}

/** The Workers cache, in memory: what `put` was given, by key. */
function memoryCache(): EdgeCache & { kept: Map<string, Response> } {
  const kept = new Map<string, Response>();
  return {
    kept,
    async match(key) {
      return kept.get(key)?.clone();
    },
    async put(key, response) {
      kept.set(key, response);
    },
  };
}

describe('the manifest route', () => {
  test('a release: the manifest byte for byte, as JSON, never cached by the client', async () => {
    const { fetcher, asked } = answering(new Response(body, { status: 200 }));
    const res = await manifestResponse(fetcher);
    expect(asked.map((a) => a.url)).toEqual([RELEASE_MANIFEST_URL]);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('no-cache');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect(await res.text()).toBe(body);
  });

  test('the fetch follows redirects and carries a time limit', async () => {
    const { fetcher, asked } = answering(new Response(body, { status: 200 }));
    await manifestResponse(fetcher);
    expect(asked[0].init.redirect).toBe('follow');
    expect(asked[0].init.signal).toBeInstanceOf(AbortSignal);
    expect(asked[0].init.signal?.aborted).toBe(false);
  });

  test('no release yet: GitHub 404 becomes a small JSON 404', async () => {
    const { fetcher } = answering(new Response('Not Found', { status: 404 }));
    const res = await manifestResponse(fetcher);
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ error: 'no release yet' });
  });

  test('a failed fetch: a network error is a 503', async () => {
    const { fetcher } = answering(new TypeError('fetch failed'));
    const res = await manifestResponse(fetcher);
    expect(res.status).toBe(503);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ error: 'the release list did not answer' });
  });

  test('a time-out or an abort is a 503', async () => {
    for (const name of ['TimeoutError', 'AbortError']) {
      const { fetcher } = answering(new DOMException('stopped', name));
      expect((await manifestResponse(fetcher)).status).toBe(503);
    }
  });

  test('a GitHub 5xx, a 429 and a 403 are each a 503', async () => {
    for (const status of [502, 429, 403]) {
      const { fetcher } = answering(new Response('no', { status }));
      expect((await manifestResponse(fetcher)).status).toBe(503);
    }
  });

  test('a body read that fails is a 503', async () => {
    const broken = new ReadableStream({ start: (c) => c.error(new Error('reset')) });
    const { fetcher } = answering(new Response(broken, { status: 200 }));
    expect((await manifestResponse(fetcher)).status).toBe(503);
  });

  test('a body that is not a manifest is a 503, not a 200 the game would refuse', async () => {
    for (const bad of ['<html>sign in</html>', '{"version": "next"}', '[]', '']) {
      const { fetcher } = answering(new Response(bad, { status: 200 }));
      expect((await manifestResponse(fetcher)).status).toBe(503);
    }
  });

  test('exactly 65536 bytes passes; one more is a 503', async () => {
    const edge = sized(MANIFEST_MAX_BYTES);
    expect(new TextEncoder().encode(edge).length).toBe(65536);
    const ok = await manifestResponse(answering(new Response(edge, { status: 200 })).fetcher);
    expect(ok.status).toBe(200);
    const over = await manifestResponse(answering(new Response(sized(MANIFEST_MAX_BYTES + 1), { status: 200 })).fetcher);
    expect(over.status).toBe(503);
  });

  test('a content-length over the limit is a 503 before the body is read', async () => {
    const big = new Response(body, { status: 200, headers: { 'content-length': String(MANIFEST_MAX_BYTES + 1) } });
    const read = spyOn(big, 'arrayBuffer');
    const res = await manifestResponse(answering(big).fetcher);
    expect(res.status).toBe(503);
    expect(read).not.toHaveBeenCalled();
  });
});

describe('the edge cache of the manifest route', () => {
  test('a manifest is kept for 60 seconds under the one key, and the next answer needs no fetch', async () => {
    const cache = memoryCache();
    const first = answering(new Response(body, { status: 200 }));
    expect(await (await manifestResponse(first.fetcher, cache)).text()).toBe(body);
    expect([...cache.kept.keys()]).toEqual([CACHE_KEY]);
    expect(cache.kept.get(CACHE_KEY)?.headers.get('cache-control')).toBe('public, max-age=60');

    const second = answering(new TypeError('must not be asked'));
    const res = await manifestResponse(second.fetcher, cache);
    expect(second.asked).toEqual([]);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-cache');
    expect(await res.text()).toBe(body);
  });

  test('no release is kept too, and answered as the same 404', async () => {
    const cache = memoryCache();
    await manifestResponse(answering(new Response('Not Found', { status: 404 })).fetcher, cache);
    expect(cache.kept.get(CACHE_KEY)?.status).toBe(404);
    const res = await manifestResponse(answering(new TypeError('must not be asked')).fetcher, cache);
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ error: 'no release yet' });
  });

  test('a 503 is never kept', async () => {
    const cache = memoryCache();
    await manifestResponse(answering(new Response('no', { status: 502 })).fetcher, cache);
    expect(cache.kept.size).toBe(0);
  });

  test('a cache that fails is a miss, not an error', async () => {
    const failing: EdgeCache = {
      match: () => Promise.reject(new Error('cache down')),
      put: () => Promise.reject(new Error('cache down')),
    };
    const res = await manifestResponse(answering(new Response(body, { status: 200 })).fetcher, failing);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(body);
  });
});

describe('the route file', () => {
  test('it is on demand and answers through the global fetch', async () => {
    expect(route.prerender).toBe(false);
    const fake = Object.assign(async () => new Response(body, { status: 200 }), { preconnect: fetch.preconnect });
    const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation(fake);
    try {
      const res = await route.GET();
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(String(fetchSpy.mock.calls[0][0])).toBe(RELEASE_MANIFEST_URL);
      expect(res.status).toBe(200);
      expect(await res.text()).toBe(body);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe('readRelease', () => {
  test('the version and the download of each system', () => {
    expect(readRelease(manifest)).toEqual({
      version: '2026.12.3',
      downloads: [
        { system: 'macos', url: manifest.platforms.macos.download.url, size: 412_000_000, package: 'zip' },
        { system: 'windows', url: manifest.platforms.windows.download.url, size: 98_500_000, package: 'zip' },
      ],
    });
  });

  test('a system with no download, or a download that is not https, is left out', () => {
    const onlyPack = { ...manifest, platforms: { macos: { pack: manifest.platforms.macos.pack }, windows: { download: { url: 'http://x', size: 5 } } } };
    expect(readRelease(onlyPack)?.downloads).toEqual([]);
  });

  test('a download on another host gets no button; the other system keeps its own', () => {
    const elsewhere = {
      ...manifest,
      platforms: { ...manifest.platforms, macos: { download: { url: 'https://example.com/Automachy.zip', size: 5 } } },
    };
    expect(readRelease(elsewhere)?.downloads.map((d) => d.system)).toEqual(['windows']);
  });

  test('the allow list of download hosts', () => {
    expect(allowedDownload(`${base}/Automachy-2026.12.3-macos.zip`)).toBe(true);
    expect(allowedDownload('http://github.com/x.zip')).toBe(false);
    expect(allowedDownload('https://github.com.example.com/x.zip')).toBe(false);
    expect(allowedDownload('https://objects.githubusercontent.com/x.zip')).toBe(false);
    expect(allowedDownload('https://user@evil.com/github.com/x.zip')).toBe(false);
    expect(allowedDownload('not an address')).toBe(false);
  });

  test('no manifest at all', () => {
    expect(readRelease(null)).toBeNull();
    expect(readRelease({ version: '1.0-beta' })).toBeNull();
  });
});

describe('the visitor', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
  const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';

  test('the system of each user agent', () => {
    expect(systemOf(mac)).toBe('macos');
    expect(systemOf(windows)).toBe('windows');
    expect(systemOf(iphone)).toBeNull();
    expect(systemOf('Mozilla/5.0 (X11; Linux x86_64)')).toBeNull();
    expect(systemOf('', 'Windows')).toBe('windows');
  });

  test('an iPad that asks for the desktop site says Macintosh, and its touch points rule it out', () => {
    expect(systemOf(mac, 'MacIntel', 5)).toBeNull();
    expect(systemOf(mac, 'MacIntel', 0)).toBe('macos');
  });

  test('the visitor system goes first', () => {
    const { downloads } = readRelease(manifest)!;
    expect(ordered(downloads, 'windows').map((d) => d.system)).toEqual(['windows', 'macos']);
    expect(ordered(downloads, 'macos').map((d) => d.system)).toEqual(['macos', 'windows']);
    expect(ordered(downloads, null).map((d) => d.system)).toEqual(['macos', 'windows']);
  });

  test('sizes', () => {
    expect(formatSize(412_000_000)).toBe('412 MB');
    expect(formatSize(1_234_000_000)).toBe('1.2 GB');
    expect(formatSize(800)).toBe('1 KB');
  });
});
