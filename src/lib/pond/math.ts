export const TAU = Math.PI * 2;

export interface Point {
  x: number;
  y: number;
}

/** The place `distance` pixels behind the nose of a koi, along the way it swam. */
export type Path = (distance: number) => Point;

export function clamp(value: number, low: number, high: number) {
  return Math.min(high, Math.max(low, value));
}

export function mix(from: number, to: number, share: number) {
  return from + (to - from) * share;
}

export function ease(value: number, start: number, end: number) {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
}

/** The shortest turn between two angles, from -π to π. */
export function turnBetween(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** How far to move toward a goal in `seconds`, so the speed does not depend on the frame rate. */
export function follow(rate: number, seconds: number) {
  return 1 - Math.exp(-rate * seconds);
}
