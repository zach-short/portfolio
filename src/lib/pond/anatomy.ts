import { clamp, mix, type Path } from './math';

// Distances are in body lengths: `b` runs back from the nose and `s` runs out to the side.
const WIDTHS = [
  [0, 0], [0.004, 0.013], [0.015, 0.026], [0.04, 0.042], [0.08, 0.059], [0.14, 0.077], [0.22, 0.09],
  [0.32, 0.094], [0.44, 0.086], [0.57, 0.066], [0.69, 0.044], [0.79, 0.027], [0.87, 0.018], [0.95, 0.012],
];

type Shape = (u: number, v: number, side: number, beat: number) => [b: number, s: number];

interface Part {
  kind: number;
  columns: number;
  rows: number;
  side: number;
  shape: Shape;
}

export type Warp = (x: number, y: number, b: number, s: number) => [x: number, y: number];

const BODY = 0, TAIL = 1, FRONT_FIN = 2, REAR_FIN = 3, BACK_FIN = 4;

function halfWidth(b: number) {
  if (b <= 0) return 0;
  const i = WIDTHS.findIndex(([at]) => b <= at);
  if (i < 1) return 0.012;
  const [x0, w0] = WIDTHS[i - 1], [x1, w1] = WIDTHS[i];
  const before = WIDTHS[Math.max(0, i - 2)], after = WIDTHS[Math.min(WIDTHS.length - 1, i + 1)];
  const span = x1 - x0, u = (b - x0) / span, u2 = u * u, u3 = u2 * u;
  // The slope at the nose is steeper than the points say, which makes the snout round.
  const m0 = i === 1 ? (w1 - w0) * 1.7 : ((w1 - before[1]) / (x1 - before[0])) * span;
  const m1 = ((after[1] - w0) / (after[0] - x0)) * span;
  return w0 * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + w1 * (3 * u2 - 2 * u3) + m1 * (u3 - u2);
}

const body: Shape = (u, v) => {
  const b = 0.95 * u * (0.35 + 0.65 * u);
  return [b, (v * 2 - 1) * halfWidth(b)];
};

const tail: Shape = (u, v, side, beat) => {
  const length = (0.34 + 0.44 * u ** 0.85 - 0.04 * Math.sin(u * 7)) * v;
  const spread = 0.004 + (0.01 + 0.3 * u ** 1.2) * v ** 1.1 * (1 - 0.42 * v);
  return [0.83 + length, side * spread + 0.05 * v * Math.sin(beat - 5.2 * (0.9 + length) - 0.8 + u * side * 1.5)];
};

const frontFin: Shape = (u, v, side, beat) => {
  const open = 0.8 + 0.17 * Math.sin(beat * 0.5) * side + 0.09 * Math.sin(beat * 0.31 + side);
  const angle = (0.28 + 1.08 * (1 - u)) * open, length = (0.15 + 0.165 * Math.sin(0.25 + u * 2.25)) * v;
  const trail = v * v * (0.1 + 0.11 * u + 0.035 * Math.sin(beat * 0.5 - v * 2.2 + u));
  return [0.19 + 0.04 * u + Math.cos(angle) * length + trail, side * (halfWidth(0.21) * 0.78 + Math.sin(angle) * length)];
};

const rearFin: Shape = (u, v, side, beat) => {
  const length = (0.05 + 0.125 * Math.sin(u * 2.5 + 0.35)) * v;
  const out = halfWidth(0.56) * 0.72 + length * (0.22 + 0.78 * u) + 0.014 * v * Math.sin(beat - 3 + v * 2);
  return [0.55 + length * (1.2 - u * 0.2) + 0.03 * u, side * out];
};

const backFin: Shape = (u, v, _side, beat) => {
  const b = 0.3 + u * 0.36;
  return [b + 0.05 * v * (0.4 + u), v * 0.05 * Math.sin(u * 2.6 + 0.3) * Math.sin(beat - 5 * b + 0.7)];
};

function pair(kind: number, columns: number, rows: number, shape: Shape): Part[] {
  return [-1, 1].map((side) => ({ kind, columns, rows, side, shape }));
}

// In drawing order: the fins under the body come first.
const PARTS: Part[] = [
  ...pair(REAR_FIN, 8, 8, rearFin),
  ...pair(FRONT_FIN, 18, 14, frontFin),
  ...pair(TAIL, 24, 26, tail),
  { kind: BODY, columns: 70, rows: 12, side: 1, shape: body },
  { kind: BACK_FIN, columns: 14, rows: 4, side: 1, shape: backFin },
];

export const FLOATS_PER_VERTEX = 8;
export const VERTEX_COUNT = PARTS.reduce((sum, { columns, rows }) => sum + (columns + 1) * (rows + 1), 0);

export function triangles() {
  const index: number[] = [];
  let first = 0;
  for (const { columns, rows } of PARTS) {
    for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
      const a = first + i * (rows + 1) + j, b = a + rows + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
    first += (columns + 1) * (rows + 1);
  }
  return new Uint16Array(index);
}

const REACH = 1.78, STEPS = 80;
const spine = { x: new Float32Array(STEPS + 1), y: new Float32Array(STEPS + 1), nx: new Float32Array(STEPS + 1), ny: new Float32Array(STEPS + 1), turn: new Float32Array(STEPS + 1) };

/** How far the body swings at `b`. It levels off toward the tip, without a step that would put a kink in the tail. */
function swing(b: number) {
  return 0.008 + (0.1 * b * b) / Math.sqrt(1 + (b / 1.25) ** 4);
}

/** How many steps to each side the direction is measured over. The tail is a wide veil, and it folds if it follows every bend. */
function smoothing(b: number) {
  return 1 + Math.round(11 * clamp((b - 0.8) / 0.4, 0, 1));
}

function bendSpine(path: Path, length: number, beat: number) {
  for (let i = 0; i <= STEPS; i++) {
    const b = (i / STEPS) * REACH, at = path(b * length), ahead = path(Math.max(0, b * length - 6)), behind = path(b * length + 6);
    const nx = behind.y - ahead.y, ny = ahead.x - behind.x, n = Math.hypot(nx, ny) || 1;
    const sway = swing(b) * Math.sin(beat - 5.2 * b) * length;
    spine.x[i] = at.x + (nx / n) * sway;
    spine.y[i] = at.y + (ny / n) * sway;
  }
  for (let i = 0; i <= STEPS; i++) {
    const reach = smoothing((i / STEPS) * REACH), a = Math.max(0, i - reach), c = Math.min(STEPS, i + reach);
    const nx = spine.y[c] - spine.y[a], ny = spine.x[a] - spine.x[c], n = Math.hypot(nx, ny) || 1;
    spine.nx[i] = nx / n;
    spine.ny[i] = ny / n;
  }
}

/** How fast the body turns at each step. Above 0 it turns toward the positive side. */
function measureTurns() {
  for (let i = 0; i <= STEPS; i++) {
    const a = Math.max(0, i - 3), c = Math.min(STEPS, i + 3), length = ((c - a) / STEPS) * REACH;
    // The way along the body is a quarter turn from its side.
    spine.turn[i] = ((spine.nx[c] - spine.nx[a]) * spine.ny[i] - (spine.ny[c] - spine.ny[a]) * spine.nx[i]) / length;
  }
}

/** Inside a tight turn a wide fin has less room, so it narrows there. Without this it folds over itself. */
function narrowed(s: number, turn: number) {
  return s / (1 + 1.3 * Math.max(0, s * turn));
}

/** Writes the whole koi into `out`, bent along the path that its head took. */
export function bendKoi(path: Path, length: number, beat: number, out: Float32Array, warp?: Warp) {
  bendSpine(path, length, beat);
  measureTurns();
  let o = 0;
  for (const { kind, columns, rows, side, shape } of PARTS) for (let i = 0; i <= columns; i++) for (let j = 0; j <= rows; j++) {
    const u = i / columns, v = j / rows, [b, flat] = shape(u, v, side, beat);
    const at = clamp((b / REACH) * STEPS, 0, STEPS - 0.001), k = Math.floor(at), r = at - k;
    const s = kind === TAIL ? narrowed(flat, mix(spine.turn[k], spine.turn[k + 1], r)) : flat;
    const nx = mix(spine.nx[k], spine.nx[k + 1], r), ny = mix(spine.ny[k], spine.ny[k + 1], r);
    let x = mix(spine.x[k], spine.x[k + 1], r) + nx * s * length, y = mix(spine.y[k], spine.y[k + 1], r) + ny * s * length;
    if (warp) [x, y] = warp(x, y, b, s);
    out[o++] = x;
    out[o++] = y;
    out[o++] = kind === BODY ? b : u;
    out[o++] = kind === BODY ? v * 2 - 1 : v;
    out[o++] = kind;
    out[o++] = nx;
    out[o++] = ny;
    out[o++] = kind === BODY ? halfWidth(b) : side;
  }
}
