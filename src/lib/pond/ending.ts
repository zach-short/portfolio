import { clamp, ease, mix, TAU, turnBetween, type Path, type Point } from './math';
import type { Fish } from './renderer';
import type { Plan } from './scenes';
import type { Koi } from './swim';

// The first-run animation of the app, from KoiCourse.swift and KoiWelcome.swift in the Flynn
// repository: one turn, out wide, then each koi folds into a stroke of the logo. Here the koi of the
// page swim into the turn first, so they are the same two koi from the first screen to the logo.
const TRAVEL = 2.96;
const KOI_LENGTH = 160;
const FOLDED = 2.9;
/** The circle that the koi gather on, in the units of the paths below. */
const CIRCLE = 90;
const CIRCLE_Y = 40;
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

/**
 * `reach` is how far from the logo the koi may swim. A phone is narrower than the animation of the app, so the
 * koi stay closer there. A smaller limit than this one bends them into a ball.
 */
function planRoute(upper: boolean, k: number, reach: number): Route {
  const side = upper ? 1 : -1, squeeze = clamp((reach / k - CIRCLE) / 130, 0.68, 1);
  const inside = (x: number) => Math.sign(x) * Math.min(Math.abs(x), CIRCLE + Math.max(0, Math.abs(x) - CIRCLE) * squeeze);
  const pond = (x: number, y: number) => ({ x: k * side * inside(x), y: k * (side * y + CIRCLE_Y) });
  const logo = (x: number, y: number) => ({ x: k * x, y: k * y });
  const over: Segment[] = [[pond(-90, -50), pond(-50, -90), pond(0, -90)], [pond(50, -90), pond(90, -50), pond(90, 0)]];
  const under: Segment[] = [[pond(90, 50), pond(50, 90), pond(0, 90)], [pond(-50, 90), pond(-90, 50), pond(-90, 0)]];
  // Enough turns for a koi to join anywhere on the circle and still have the room to speed up.
  const turn = [...over, ...under, ...over, ...under, ...over];
  const away: Segment[] = upper
    ? [[pond(90, 117), pond(-22, 186), pond(-130, 123)], [pond(-254, 51), pond(-249, -126), pond(-165, -156)], [pond(-106, -177), logo(-99, 11), logo(-19, 10)], [logo(30, 9), logo(17, -24), logo(54, -33)]]
    : [[pond(90, 119), pond(-23, 170), pond(-126, 105)], [pond(-241, 32), pond(-249, -103), pond(-165, -90)], [pond(-80, -77), logo(205, 16), logo(92, 0)], [logo(32, -9), logo(73, 33), logo(-54, 29)]];
  const { at, total } = measured(trace([...turn, ...away], pond(-90, 0)));
  return { upper, path: at, length: total, begin: measured(trace(turn, pond(-90, 0))).total, strokes: upper ? 9 : 10 };
}

export function planEnding(k: number, reach: number): Route[] {
  return [false, true].map((upper) => planRoute(upper, k, reach));
}

/** Where a point of the body lies in its stroke of the logo. */
function inLogo(upper: boolean, b: number, s: number) {
  const behind = Math.min(1, Math.max(0, b)), along = upper ? behind : 1 - behind, up = ease(along, 0, 0.72), z = s * KOI_LENGTH;
  return upper
    ? { x: 54 - 65 * along, y: -33 + 44 * up + z * 0.33 }
    : { x: 48 - 102 * along, y: -1 + 26 * up + 4 * Math.sin(6 * along) - z * 0.33 };
}

/** The koi circle the place of the logo and take the size that the animation needs. */
export function gatherPlan(k: number, mark: Point): Plan {
  const oval = { x: mark.x, y: mark.y + CIRCLE_Y * k, rx: CIRCLE * k, ry: CIRCLE * k };
  return { ovals: [oval, oval], lengths: [KOI_LENGTH * k, KOI_LENGTH * k], paired: true, pace: 0.34, light: 1, pond: mark };
}

/** Whether both koi swim on the circle, on opposite sides. `slack` above 1 accepts less. */
export function isGathered(koi: [Koi, Koi], k: number, mark: Point, slack: number) {
  const { ovals: [{ x, y, rx }], lengths: [length] } = gatherPlan(k, mark);
  const sides = koi.map((one) => Math.atan2(one.y - y, one.x - x));
  const apart = Math.abs(turnBetween(sides[1], sides[0] + Math.PI));
  return apart < 0.4 * slack && koi.every((one) => (
    Math.abs(Math.hypot(one.x - x, one.y - y) / rx - 1) < 0.22 * slack && Math.abs(one.length / length - 1) < 0.1 * slack
  ));
}

interface Start {
  head: number;
  speed: number;
}

/** From the place of each koi on the circle to the logo. */
export class Ending {
  time = 0;
  private readonly starts: Start[];
  /** How long the koi speed up on the circle before the animation of the app begins. */
  private readonly lead: number;

  constructor(private readonly routes: Route[], private readonly k: number, private readonly koi: [Koi, Koi], mark: Point) {
    this.starts = koi.map((one, i) => ({ head: this.joinAt(one, routes[i], mark), speed: one.speed }));
    const leads = this.starts.map(({ head, speed }, i) => (2 * (routes[i].begin - head)) / (speed + this.fullSpeed(routes[i])));
    this.lead = (leads[0] + leads[1]) / 2;
  }

  get folded() {
    return this.time > this.lead + FOLDED;
  }

  get end() {
    return this.lead + FOLDED + 0.4;
  }

  /** What each koi looks like now. It leaves its own way for the drawn one little by little. */
  fish(mark: Point): Fish[] {
    const time = this.time - this.lead, fold = ease(time, 2.65, 3.12);
    return this.routes.map(({ upper }, i) => {
      const one = this.koi[i], path = this.pathOf(i, mark);
      return {
        path, length: mix(one.length, KOI_LENGTH * this.k, this.share()), beat: one.beat, look: one.look, seed: one.seed,
        alpha: 1 - ease(time, 2.87, 3.18),
        warp: (x: number, y: number, b: number, s: number): [number, number] => {
          const stroke = inLogo(upper, b, s);
          return [mix(x, mark.x + stroke.x * this.k, fold), mix(y, mark.y + stroke.y * this.k, fold)];
        },
      };
    });
  }

  pathOf(i: number, mark: Point): Path {
    const own = this.koi[i].path(), { path } = this.routes[i], head = this.headOf(i), share = this.share();
    return (d) => {
      const drawn = path(head - d), from = share < 1 ? own(d) : drawn;
      return share < 1 ? { x: mix(from.x, drawn.x + mark.x, share), y: mix(from.y, drawn.y + mark.y, share) } : { x: drawn.x + mark.x, y: drawn.y + mark.y };
    };
  }

  private share() {
    return ease(this.time, 0, Math.min(1.1, this.lead * 0.8));
  }

  private fullSpeed({ length, begin }: Route) {
    return (0.79 * (length - begin)) / TRAVEL;
  }

  private joinAt(one: Koi, { upper, begin }: Route, mark: Point) {
    const round = TAU * CIRCLE * this.k, side = upper ? 0 : Math.PI;
    const before = (side - Math.atan2(one.y - mark.y - CIRCLE_Y * this.k, one.x - mark.x) + TAU * 2) % TAU;
    return begin - (before / TAU) * round - (before < TAU * 0.4 ? round : 0);
  }

  private headOf(i: number) {
    const { begin, length, strokes } = this.routes[i], { head, speed } = this.starts[i], time = this.time - this.lead;
    if (time < 0) return this.speedUp(head, speed, begin, this.fullSpeed(this.routes[i]));
    const share = Math.min(1, time / TRAVEL), n = strokes * TAU;
    return begin + (length - begin) * (share - (0.21 * Math.sin(n * share)) / n);
  }

  /** A smooth way from one place and speed to another, in the time of `lead`. */
  private speedUp(from: number, speed: number, to: number, full: number) {
    const t = clamp(this.time / this.lead, 0, 1), a = t * t * (3 - 2 * t);
    return mix(from, to, a) + this.lead * (speed * t * (1 - t) ** 2 - full * t * t * (1 - t));
  }
}
