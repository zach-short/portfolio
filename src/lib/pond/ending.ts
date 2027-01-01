import type { Fish } from './renderer';
import { ease, mix, TAU, type Path, type Point } from './math';

// The first-run animation of the app, from KoiCourse.swift and KoiWelcome.swift in the Flynn
// repository: one turn, out wide, then each koi folds into a stroke of the logo.
const TRAVEL = 2.96;
const KOI_LENGTH = 160;
export const ENDING_SECONDS = 3.3;
/** The width of the logo, in the same units as the paths below. */
export const MARK_WIDTH = 108;

type Segment = [Point, Point, Point];

interface Route {
  upper: boolean;
  path: Path;
  length: number;
  begin: number;
  strokes: number;
}

function trace(segments: Segment[], start: Point) {
  const points = [start];
  let from = start;
  for (const [a, b, to] of segments) {
    for (let i = 1; i <= 240; i++) {
      const t = i / 240, m = 1 - t, p = m * m * m, q = 3 * m * m * t, r = 3 * m * t * t, s = t * t * t;
      points.push({ x: p * from.x + q * a.x + r * b.x + s * to.x, y: p * from.y + q * a.y + r * b.y + s * to.y });
    }
    from = to;
  }
  return points;
}

function measured(points: Point[]) {
  const sums = [0];
  for (let i = 1; i < points.length; i++) sums.push(sums[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const start = points[0], next = points[4], n = Math.hypot(next.x - start.x, next.y - start.y);
  const total = sums[sums.length - 1];
  const at: Path = (distance) => {
    if (distance <= 0) return { x: start.x + ((next.x - start.x) / n) * distance, y: start.y + ((next.y - start.y) / n) * distance };
    const d = Math.min(distance, total);
    let low = 0, high = sums.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (sums[middle] <= d) low = middle;
      else high = middle;
    }
    const u = (d - sums[low]) / (sums[high] - sums[low] || 1);
    return { x: mix(points[low].x, points[high].x, u), y: mix(points[low].y, points[high].y, u) };
  };
  return { at, total };
}

function planRoute(upper: boolean, k: number): Route {
  const side = upper ? 1 : -1;
  const pond = (x: number, y: number) => ({ x: k * side * x, y: k * (side * y + 40) });
  const logo = (x: number, y: number) => ({ x: k * x, y: k * y });
  const turn: Segment[] = [[pond(-90, -50), pond(-50, -90), pond(0, -90)], [pond(50, -90), pond(90, -50), pond(90, 0)]];
  const away: Segment[] = upper
    ? [[pond(90, 117), pond(-22, 186), pond(-130, 123)], [pond(-254, 51), pond(-249, -126), pond(-165, -156)], [pond(-106, -177), logo(-99, 11), logo(-19, 10)], [logo(30, 9), logo(17, -24), logo(54, -33)]]
    : [[pond(90, 119), pond(-23, 170), pond(-126, 105)], [pond(-241, 32), pond(-249, -103), pond(-165, -90)], [pond(-80, -77), logo(205, 16), logo(92, 0)], [logo(32, -9), logo(73, 33), logo(-54, 29)]];
  const { at, total } = measured(trace([...turn, ...away], pond(-90, 0)));
  return { upper, path: at, length: total, begin: measured(trace(turn, pond(-90, 0))).total, strokes: upper ? 9 : 10 };
}

export function planEnding(k: number): Route[] {
  return [false, true].map((upper) => planRoute(upper, k));
}

/** Where a point of the body lies in its stroke of the logo. */
function inLogo(upper: boolean, b: number, s: number) {
  const behind = Math.min(1, Math.max(0, b)), along = upper ? behind : 1 - behind, up = ease(along, 0, 0.72), z = s * KOI_LENGTH;
  return upper
    ? { x: 54 - 65 * along, y: -33 + 44 * up + z * 0.33 }
    : { x: 48 - 102 * along, y: -1 + 26 * up + 4 * Math.sin(6 * along) - z * 0.33 };
}

export function endingFish(routes: Route[], k: number, time: number, centre: Point): Fish[] {
  const fold = ease(time, 2.65, 3.12), share = Math.min(1, time / TRAVEL);
  return routes.map(({ upper, path, length, begin, strokes }) => {
    const n = strokes * TAU, head = begin + (length - begin) * (share - (0.21 * Math.sin(n * share)) / n);
    return {
      path: (d: number) => path(head - d),
      length: KOI_LENGTH * k,
      beat: (strokes * Math.PI * time) / TRAVEL,
      alpha: (1 - ease(time, 2.87, 3.18)) * ease(time, 0, 0.5),
      look: upper ? 1 : 0,
      seed: upper ? 0.62 : 0.17,
      warp: (x: number, y: number, b: number, s: number): [number, number] => {
        const mark = inLogo(upper, b, s);
        return [mix(x, mark.x * k, fold) + centre.x, mix(y, mark.y * k, fold) + centre.y];
      },
    };
  });
}
