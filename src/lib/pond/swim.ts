import { clamp, mix, turnBetween, type Path, type Point } from './math';

const TRAIL = 260;

export interface Course extends Point {
  /** Body lengths a second at an easy swim. */
  pace: number;
}

/** A koi that steers. Its body follows the way that its head went. */
export class Koi implements Point {
  x = 0;
  y = 0;
  angle = 0;
  length = 1;
  speed = 0;
  private trail: Point[] = [];

  constructor(readonly look: number, readonly seed: number, public beat = seed * 5) {}

  /** Puts the koi on a path that it has been swimming along. */
  place(path: Path, length: number) {
    this.length = length;
    this.trail = Array.from({ length: TRAIL }, (_, i) => path(i * length * 0.012));
    const [nose, neck] = this.trail;
    Object.assign(this, nose, { angle: Math.atan2(nose.y - neck.y, nose.x - neck.x) });
  }

  steer(goal: Course, seconds: number) {
    const turn = turnBetween(this.angle, Math.atan2(goal.y - this.y, goal.x - this.x));
    const gap = Math.hypot(goal.x - this.x, goal.y - this.y) / this.length;
    const wanted = this.length * goal.pace * clamp(0.35 + gap * 0.75, 0.45, 2.3);
    this.speed += (wanted - this.speed) * Math.min(1, seconds * 1.2);
    const tightest = (this.speed / (this.length * 0.44)) * seconds;
    this.angle += clamp(turn * seconds * 1.9, -tightest, tightest);
    this.x += Math.cos(this.angle) * this.speed * seconds;
    this.y += Math.sin(this.angle) * this.speed * seconds;
    this.beat += seconds * (0.9 + (this.speed / this.length) * 7);
    this.remember();
  }

  /** A koi grows or shrinks so slowly that nobody sees it happen. */
  grow(length: number, seconds: number) {
    const most = this.length * 0.14 * seconds;
    this.length += clamp(length - this.length, -most, most);
  }

  path(): Path {
    const points: Point[] = [{ x: this.x, y: this.y }, ...this.trail];
    const sums = [0];
    for (let i = 1; i < points.length; i++) sums.push(sums[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
    let n = 0;
    const along: Path = (distance) => {
      if (sums[n] > distance) n = 0;
      while (n < sums.length - 2 && sums[n + 1] < distance) n++;
      // Past the end of the trail the body goes straight on, for a koi that grows faster than it swims.
      const u = Math.max(0, (distance - sums[n]) / (sums[n + 1] - sums[n] || 1));
      return { x: mix(points[n].x, points[n + 1].x, u), y: mix(points[n].y, points[n + 1].y, u) };
    };
    // A long tail drifts wide of a tight corner, so the way behind the head gets smoother with the distance.
    return (distance) => {
      const reach = clamp(distance * 0.24, 0, this.length * 0.22);
      const ahead = along(distance - reach), at = along(distance), behind = along(distance + reach);
      return { x: (ahead.x + at.x * 2 + behind.x) / 4, y: (ahead.y + at.y * 2 + behind.y) / 4 };
    };
  }

  private remember() {
    const last = this.trail[0];
    if (Math.hypot(this.x - last.x, this.y - last.y) < this.length * 0.012) return;
    this.trail.unshift({ x: this.x, y: this.y });
    this.trail.length = Math.min(this.trail.length, TRAIL);
  }
}
