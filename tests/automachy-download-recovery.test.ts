import { expect, test } from 'bun:test';

import { MANIFEST_PATH, type Fetcher } from '@/src/lib/automachy';
import { fetchRelease } from '@/src/lib/automachy-downloads';

const version = '2026.12.15.1';
const base = 'https://github.com/zach-short/automachy-releases/releases/download/v' + version;
const api = 'https://api.github.com/repos/zach-short/automachy-releases/releases/latest';
const mac = { name: `Automachy-${version}-macos.dmg`, state: 'uploaded', size: 117045214 };
const windows = { name: `Automachy-${version}-windows.zip`, state: 'uploaded', size: 112449210 };
const latest = {
  tag_name: 'v' + version, draft: false, prerelease: false,
  assets: [windows, { ...mac, name: 'manifest.json' }, mac],
};
const manifest = { version, platforms: { macos: { download: { url: base + '/' + mac.name, size: mac.size } } } };

function sequence(...answers: (Response | Error)[]) {
  const calls: string[] = [];
  const fetcher: Fetcher = async (url) => {
    calls.push(url);
    const answer = answers.shift();
    if (!answer || answer instanceof Error) throw answer;
    return answer;
  };
  return { calls, fetcher };
}

test('a working site or a confirmed empty release needs no other request', async () => {
  for (const reply of [Response.json(manifest), new Response(null, { status: 404 })]) {
    const { calls, fetcher } = sequence(reply);
    const result = await fetchRelease(fetcher);
    if (reply.status === 404) expect(result).toBe('soon');
    else expect(result).toMatchObject({ version });
    expect(calls).toEqual([MANIFEST_PATH]);
  }
});

test('a site outage still offers the two matching installers from the public release', async () => {
  for (const failure of [new Response(null, { status: 503 }), new Response('<html>'), new TypeError('offline')]) {
    const { calls, fetcher } = sequence(failure, Response.json(latest));
    expect(await fetchRelease(fetcher)).toEqual({
      version,
      downloads: [
        { system: 'macos', url: base + '/' + mac.name, size: mac.size, package: 'dmg' },
        { system: 'windows', url: base + '/' + windows.name, size: windows.size, package: 'zip' },
      ],
    });
    expect(calls).toEqual([MANIFEST_PATH, api]);
  }
});

test('if GitHub limits requests, the page checks the site once more', async () => {
  const { calls, fetcher } = sequence(new Error(), new Response(null, { status: 403 }), Response.json(manifest));
  expect(await fetchRelease(fetcher)).toMatchObject({ version });
  expect(calls).toEqual([MANIFEST_PATH, api, MANIFEST_PATH]);
});

test('no buttons for drafts, previews, invalid versions or unrelated files', async () => {
  for (const override of [
    { draft: true }, { prerelease: true }, { tag_name: 'v1/../../other' }, { tag_name: 'v2' },
    { assets: null }, { assets: [{ ...mac, size: -3 }, { ...windows, state: 'new' }] },
    { assets: [{ ...mac, name: 'other.dmg', browser_download_url: 'https://example.com' }] },
  ]) {
    const { calls, fetcher } = sequence(new Error(), Response.json({ ...latest, ...override }), new Error());
    expect(await fetchRelease(fetcher)).toBe('error');
    expect(calls).toEqual([MANIFEST_PATH, api, MANIFEST_PATH]);
  }
});
