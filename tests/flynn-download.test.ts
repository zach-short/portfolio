import { describe, expect, test } from 'bun:test';
import { RELEASE_MANIFEST_URL, manifestResponse, readRelease } from '@/src/lib/flynn';
import { fetchRelease } from '@/src/lib/flynn-download';
import * as route from '@/src/pages/flynn/manifest.json';

const manifest = {
  version: '1.1.1',
  url: 'https://github.com/zach-short/flynn-releases/releases/download/v1.1.1/Flynn-1.1.1.dmg',
  size: 502_764_921,
  sha256: 'x',
};

const answers = (status: number, body: unknown = null) => async () =>
  new Response(body === null ? null : JSON.stringify(body), { status });

describe('the Flynn manifest', () => {
  test('is read only when the address is the disk image of that version', () => {
    expect(readRelease(manifest)).toEqual({ version: '1.1.1', url: manifest.url, size: manifest.size });
    expect(readRelease({ ...manifest, url: 'https://example.com/Flynn-1.1.1.dmg' })).toBeNull();
    expect(readRelease({ ...manifest, version: '1.2.0' })).toBeNull();
    expect(readRelease({ ...manifest, size: 0 })).toBeNull();
  });

  test('is passed on from the newest release, with 404 before the first one', async () => {
    let asked = '';
    const found = await manifestResponse(async (url) => {
      asked = url;
      return new Response(JSON.stringify(manifest));
    });
    expect(asked).toBe(RELEASE_MANIFEST_URL);
    expect(await found.json()).toEqual(manifest);
    expect((await manifestResponse(answers(404))).status).toBe(404);
    expect((await manifestResponse(answers(200, { nothing: true }))).status).toBe(503);
    expect(route.prerender).toBe(false);
  });

  test('gives the page one of its states', async () => {
    expect(await fetchRelease(answers(200, manifest))).toMatchObject({ version: '1.1.1' });
    expect(await fetchRelease(answers(404))).toBe('soon');
    expect(await fetchRelease(answers(503))).toBe('error');
  });
});
