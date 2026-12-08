import { describe, expect, test } from 'bun:test';

import { ART_BOX, fitArt } from '@/src/lib/og/card';

/**
 * The art on a project's share image. The backdrops have very different shapes (a tall
 * hourglass, a wide laptop and phone), and each must fill the room the card gives it without a
 * change of shape and without leaving that room, or it runs under the text column.
 */
describe('fitArt', () => {
  test('a tall picture takes the full height', () => {
    expect(fitArt({ width: 402, height: 702 })).toEqual({ width: 252, height: ART_BOX.height });
  });

  test('a wide picture takes the full width', () => {
    expect(fitArt({ width: 909, height: 470 })).toEqual({ width: ART_BOX.width, height: 207 });
  });

  test('a small picture is drawn up to the room', () => {
    expect(fitArt({ width: 100, height: 100 })).toEqual({ width: ART_BOX.width, height: ART_BOX.width });
  });

  test('no shape leaves the room', () => {
    for (const size of [{ width: 1, height: 900 }, { width: 900, height: 1 }, { width: 1084, height: 895 }]) {
      const { width, height } = fitArt(size);
      expect(width).toBeLessThanOrEqual(ART_BOX.width);
      expect(height).toBeLessThanOrEqual(ART_BOX.height);
    }
  });
});
