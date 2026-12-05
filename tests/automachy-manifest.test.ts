import { describe, expect, test } from 'bun:test';
import {
  RELEASE_MANIFEST_URL,
  formatSize,
  manifestResponse,
  ordered,
  readRelease,
  systemOf,
  type Fetcher,
} from '@/src/lib/automachy';

/**
 * `GET /automachy/manifest.json` and the page's reading of it. The game asks this address at each
 * start and treats any failure as silent, so a wrong answer here does not crash anything: it
 * just never offers an update. These tests are the only thing that sees it.
 */
const manifest = {
  version: '2026.12.3',
  engine: '4.7.2',
  settings: 'abc',
  page: 'https://zacharyshort.com/projects/automachy',
  platforms: {
    macos: {
      pack: { url: 'https://github.com/zach-short/automachy-releases/releases/download/v2026.12.3/automachy-2026.12.3-macos.pck', size: 1000, sha256: 'x' },
      download: { url: 'https://github.com/zach-short/automachy-releases/releases/download/v2026.12.3/Automachy-2026.12.3-macos.zip', size: 412_000_000, sha256: 'y', file: 'Automachy-2026.12.3-macos.zip' },
    },
    windows: {
      download: { url: 'https://github.com/zach-short/automachy-releases/releases/download/v2026.12.3/Automachy-2026.12.3-windows.zip', size: 98_500_000, sha256: 'z', file: 'Automachy-2026.12.3-windows.zip' },
    },
  },
};
const body = `${JSON.stringify(manifest, null, 1)}\n`;

function answering(response: Response | Error): { fetcher: Fetcher; asked: string[] } {
  const asked: string[] = [];
  const fetcher: Fetcher = async (url) => {
    asked.push(url);
    if (response instanceof Error) throw response;
    return response;
  };
  return { fetcher, asked };
}

describe('the manifest route', () => {
  test('a release: the manifest byte for byte, as JSON, never cached by the client', async () => {
    const { fetcher, asked } = answering(new Response(body, { status: 200 }));
    const res = await manifestResponse(fetcher);
    expect(asked).toEqual([RELEASE_MANIFEST_URL]);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('no-cache');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect(await res.text()).toBe(body);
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

  test('a failed fetch: a GitHub 5xx is a 503', async () => {
    const { fetcher } = answering(new Response('unicorn', { status: 502 }));
    expect((await manifestResponse(fetcher)).status).toBe(503);
  });

  test('a body that is not a manifest is a 503, not a 200 the game would refuse', async () => {
    for (const bad of ['<html>sign in</html>', '{"version": "next"}', '[]', '']) {
      const { fetcher } = answering(new Response(bad, { status: 200 }));
      expect((await manifestResponse(fetcher)).status).toBe(503);
    }
  });

  test('a manifest larger than the game takes is a 503', async () => {
    const huge = JSON.stringify({ ...manifest, pad: 'x'.repeat(64 * 1024) });
    const { fetcher } = answering(new Response(huge, { status: 200 }));
    expect((await manifestResponse(fetcher)).status).toBe(503);
  });
});

describe('readRelease', () => {
  test('the version and the download of each system', () => {
    expect(readRelease(manifest)).toEqual({
      version: '2026.12.3',
      downloads: [
        { system: 'macos', url: manifest.platforms.macos.download.url, size: 412_000_000 },
        { system: 'windows', url: manifest.platforms.windows.download.url, size: 98_500_000 },
      ],
    });
  });

  test('a system with no download, or a download that is not https, is left out', () => {
    const onlyPack = { ...manifest, platforms: { macos: { pack: manifest.platforms.macos.pack }, windows: { download: { url: 'http://x', size: 5 } } } };
    expect(readRelease(onlyPack)?.downloads).toEqual([]);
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
