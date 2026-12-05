import { describe, expect, test } from 'bun:test';
import { readRelease, type Release } from '@/src/lib/automachy';
import { planOf, stateOf, visitorSystem } from '@/src/lib/automachy-downloads';

/**
 * The choices of the download buttons on `/projects/automachy`: which state the page shows, the
 * order of the cards and the top button. The DOM half of `automachy-downloads.ts` (`show`,
 * `fillCards`, `fillTop`) is not run here: the repository has no DOM for tests, and adding one is
 * a new dependency. The pictures of the item's proof show that half on a real page.
 */
const url = (system: string) => `https://github.com/zach-short/automachy-releases/releases/download/v2026.12.3/Automachy-2026.12.3-${system}.zip`;
const manifest = {
  version: '2026.12.3',
  platforms: {
    macos: { download: { url: url('macos'), size: 412_000_000 } },
    windows: { download: { url: url('windows'), size: 98_500_000 } },
  },
};
const release = readRelease(manifest) as Release;

describe('the state the page shows', () => {
  test('a manifest with downloads: the buttons', () => {
    expect(stateOf(200, manifest)).toEqual(release);
  });

  test('no release yet: comes soon', () => {
    expect(stateOf(404, null)).toBe('soon');
  });

  test('a release with no usable download (all refused) is still "comes soon", never a dead button', () => {
    const refused = { version: '2026.12.3', platforms: { macos: { download: { url: 'https://example.com/a.zip', size: 5 } } } };
    expect(stateOf(200, refused)).toBe('soon');
  });

  test('a 503 or a body that is not a manifest: the error line', () => {
    expect(stateOf(503, { error: 'the release list did not answer' })).toBe('error');
    expect(stateOf(200, { version: 'next' })).toBe('error');
    expect(stateOf(200, null)).toBe('error');
  });
});

describe('the cards and the top button', () => {
  test('a Windows visitor: Windows first, and the top button is for Windows', () => {
    const plan = planOf(release, 'windows');
    expect(plan.cards.map((d) => d.system)).toEqual(['windows', 'macos']);
    expect(plan.top?.label).toBe('Download for Windows');
    expect(plan.top?.download.url).toBe(url('windows'));
  });

  test('a Mac visitor: Mac first, and the top button is for Mac', () => {
    const plan = planOf(release, 'macos');
    expect(plan.cards.map((d) => d.system)).toEqual(['macos', 'windows']);
    expect(plan.top?.label).toBe('Download for Mac');
  });

  test('an unknown system: both cards, and no top button (a jump to the cards instead)', () => {
    const plan = planOf(release, null);
    expect(plan.cards.map((d) => d.system)).toEqual(['macos', 'windows']);
    expect(plan.top).toBeNull();
  });

  test('a system missing from the release: no card and no top button for it', () => {
    const macOnly = { ...release, downloads: release.downloads.filter((d) => d.system === 'macos') };
    const plan = planOf(macOnly, 'windows');
    expect(plan.cards.map((d) => d.system)).toEqual(['macos']);
    expect(plan.top).toBeNull();
  });
});

describe('the visitor system from the browser', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';

  test('a Mac', () => {
    expect(visitorSystem({ userAgent: mac, platform: 'MacIntel', maxTouchPoints: 0 })).toBe('macos');
  });

  test('an iPad that asks for the desktop site: no system, so no Mac button', () => {
    expect(visitorSystem({ userAgent: mac, platform: 'MacIntel', maxTouchPoints: 5 })).toBeNull();
  });

  test('the client hint wins over the old platform field', () => {
    expect(visitorSystem({ userAgent: '', platform: '', maxTouchPoints: 0, userAgentData: { platform: 'Windows' } })).toBe('windows');
  });
});
