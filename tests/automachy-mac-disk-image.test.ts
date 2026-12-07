import { describe, expect, test } from 'bun:test';
import { packageOf, readRelease } from '@/src/lib/automachy';

/**
 * The page shows the install steps of the package the newest release names: a disk image for the
 * Mac since 2026.12.7, a zip before it and on Windows. The steps of a zip tell a visitor to unzip,
 * which a disk image cannot be.
 */
const base = 'https://github.com/zach-short/automachy-releases/releases/download/v2026.12.7/';

describe('the package of a download', () => {
  test('a disk image', () => {
    expect(packageOf(`${base}Automachy-2026.12.7-macos.dmg`)).toBe('dmg');
  });

  test('a zip', () => {
    expect(packageOf(`${base}Automachy-2026.12.7-windows.zip`)).toBe('zip');
  });

  test('the end of the path decides, not a query or a fragment', () => {
    expect(packageOf(`${base}Automachy.zip?name=a.dmg`)).toBe('zip');
    expect(packageOf(`${base}Automachy.DMG`)).toBe('dmg');
  });
});

describe('a manifest with a disk image for the Mac', () => {
  test('each download carries its package', () => {
    const release = readRelease({
      version: '2026.12.7',
      platforms: {
        macos: { download: { url: `${base}Automachy-2026.12.7-macos.dmg`, size: 65_986_573 } },
        windows: { download: { url: `${base}Automachy-2026.12.7-windows.zip`, size: 60_421_274 } },
      },
    });
    expect(release?.downloads.map((d) => [d.system, d.package])).toEqual([
      ['macos', 'dmg'],
      ['windows', 'zip'],
    ]);
  });
});
