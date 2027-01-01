import { expect, test } from 'bun:test';

import { coursesFor, planScene, SCENES, type Stage } from '@/src/lib/pond/scenes';

const sizes = { desktop: [1440, 900], short: [1280, 640], tablet: [820, 1180], phone: [390, 844], small: [320, 568] };

function stage([width, height]: number[], anchors: Stage['anchors'] = []): Stage {
  return { width, height, anchors };
}

test('every scene has a usable plan on every screen, also before its places are measured', () => {
  for (const size of Object.values(sizes)) for (const name of SCENES) {
    const plan = planScene(name, stage(size));
    for (const { x, y, rx, ry } of plan.ovals) for (const value of [x, y, rx, ry]) expect(value).toBeFinite();
    for (const value of [...plan.lengths, ...plan.ovals.flatMap(({ rx, ry }) => [rx, ry])]) expect(value).toBePositive();
  }
});

test('on a phone the koi of the first screen stay above the headline', () => {
  const headline = { x: 195, y: 330, width: 350, height: 110 };
  const [oval] = planScene('hero', stage(sizes.phone, [headline])).ovals;
  expect(oval.y + oval.ry).toBeLessThan(headline.y - headline.height / 2);
});

test('the koi keep about the same size on the whole page', () => {
  for (const size of Object.values(sizes)) {
    const lengths = SCENES.filter((name) => name !== 'hero').flatMap((name) => planScene(name, stage(size)).lengths);
    expect(Math.max(...lengths) / Math.min(...lengths)).toBeLessThan(1.3);
  }
});

test('the two koi keep to opposite sides: the one behind swims faster', () => {
  const plan = planScene('hero', stage(sizes.desktop)), { x, y, rx } = plan.ovals[0];
  const [first, second] = coursesFor(plan, [{ x: x + rx, y }, { x: x + rx, y: y + 40 }]);
  expect(first.pace).not.toBe(second.pace);
  const [even, other] = coursesFor(plan, [{ x: x + rx, y }, { x: x - rx, y }]);
  expect(even.pace).toBeCloseTo(other.pace);
});
