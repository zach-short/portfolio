import { expect, test } from 'bun:test';

import { bendKoi, FLOATS_PER_VERTEX, VERTEX_COUNT } from '@/src/lib/pond/anatomy';

const LENGTH = 400, TAIL = 1, STRANDS = 25, JOINTS = 27;

/** The koi on a circle. `radius` is in body lengths. */
function pose(radius: number, way: number, beat: number) {
  const r = radius * LENGTH, out = new Float32Array(VERTEX_COUNT * FLOATS_PER_VERTEX);
  bendKoi((d) => ({ x: r * Math.sin(d / r), y: way * r * (1 - Math.cos(d / r)) }), LENGTH, beat, out);
  return Array.from({ length: VERTEX_COUNT }, (_, i) => out.subarray(i * FLOATS_PER_VERTEX, (i + 1) * FLOATS_PER_VERTEX));
}

function bendAt([ax, ay]: Float32Array, [bx, by]: Float32Array, [cx, cy]: Float32Array) {
  const turn = Math.atan2(cy - by, cx - bx) - Math.atan2(by - ay, bx - ax);
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
}

test('the tail never folds into a hook, also in a tight turn', () => {
  let sharpest = 0;
  for (const radius of [0.3, 0.55, 1.2, 50]) for (const way of [1, -1]) for (let beat = 0; beat < 6.3; beat += 0.4) {
    const tail = pose(radius, way, beat).filter((vertex) => vertex[4] === TAIL);
    expect(tail).toHaveLength(2 * STRANDS * JOINTS);
    for (let strand = 0; strand < 2 * STRANDS; strand++) for (let j = 2; j < JOINTS - 1; j++) {
      const i = strand * JOINTS + j;
      sharpest = Math.max(sharpest, bendAt(tail[i - 1], tail[i], tail[i + 1]));
    }
  }
  expect(sharpest).toBeLessThan(0.8);
});
