import { clamp, TAU, turnBetween, type Path, type Point } from './math';
import type { Course } from './swim';

export const SCENES = ['hero', 'launcher', 'windows', 'keyboard', 'phrases', 'dictation', 'agents', 'compare', 'local', 'finale'] as const;
export type SceneName = (typeof SCENES)[number];

export interface Box extends Point {
  width: number;
  height: number;
}

export interface Stage {
  width: number;
  height: number;
  /** What the koi of this scene swim around, in viewport pixels. */
  anchors: Box[];
}

/** An oval that a koi swims along. `x` and `y` are its centre. */
export interface Oval extends Point {
  rx: number;
  ry: number;
}

export interface Plan {
  ovals: [Oval, Oval];
  lengths: [number, number];
  /** The koi keep to opposite sides of the oval. */
  paired: boolean;
  pace: number;
  light: number;
  pond: Point;
  /** One koi swims on the spot with its nose here, close to the viewer. */
  near?: Point & { angle: number };
}

function around({ width: w, height: h }: Stage, cx: number, cy: number, rx: number, ry: number): Oval {
  return { x: w * cx, y: h * cy, rx: w * rx, ry: h * ry };
}

function pairPlan(stage: Stage, oval: Oval, size: number, rest: Partial<Plan> = {}): Plan {
  const apart = { ...oval };
  return { ovals: [oval, apart], lengths: [size, size], paired: true, pace: 0.24, light: 1, pond: { x: oval.x, y: oval.y }, ...rest };
}

export function isTall({ width, height }: { width: number; height: number }) {
  return height > width * 1.1;
}

/** The usual length of a koi: most of a phone screen, about a third of a wide one. */
export function koiLength(stage: Stage) {
  const { width: w, height: h } = stage;
  return isTall(stage) ? Math.min(w * 0.8, h * 0.4) : Math.min(w * 0.37, h * 0.66);
}

function underPanes(stage: Stage, size: number): Plan {
  const ovals = [0, 1].map((i) => {
    const box = stage.anchors[i] ?? { x: stage.width / 2, y: stage.height / 2, width: stage.width, height: stage.height };
    return { x: box.x, y: box.y, rx: box.width * 0.3, ry: box.height * 0.26 };
  }) as [Oval, Oval];
  const lengths = [0, 1].map((i) => {
    const box = stage.anchors[i];
    return box ? clamp(Math.min(box.width * 0.72, box.height * 0.78), size * 0.5, size) : size;
  }) as [number, number];
  return { ovals, lengths, paired: false, pace: 0.2, light: 0.95, pond: { x: stage.width / 2, y: stage.height * 0.5 } };
}

/** On a tall screen the koi circle between the header and the headline. */
function aboveWords(stage: Stage, size: number): Plan {
  const { width: w, height: h } = stage, words = stage.anchors[0];
  const top = Math.min(70, h * 0.09), room = (words ? words.y - words.height / 2 : h * 0.45) - top;
  if (room < h * 0.15) return pairPlan(stage, around(stage, 0.5, 0.5, 0.46, 0.38), size * 0.8);
  const length = clamp(room * 0.98, size * 0.5, size * 0.82);
  return pairPlan(stage, { x: w / 2, y: top + room * 0.5, rx: Math.min(w * 0.36, room * 0.5), ry: room * 0.29 }, length);
}

function besidePhrase(stage: Stage, size: number): Plan {
  const { width: w, height: h } = stage, line = stage.anchors[0];
  const y = line ? clamp(line.y, h * 0.3, h * 0.7) : h / 2;
  const tall = isTall(stage);
  const orange = tall ? { x: w * 0.9, y, rx: w * 0.3, ry: h * 0.2 } : { x: w * 0.84, y, rx: w * 0.12, ry: h * 0.24 };
  const teal = tall ? around(stage, 0.1, 0.85, 0.3, 0.16) : around(stage, 0.14, 0.78, 0.13, 0.2);
  return { ovals: [orange, teal], lengths: [size * 0.8, size * 0.72], paired: false, pace: 0.2, light: tall ? 0.85 : 0.9, pond: { x: w * 0.72, y } };
}

function closeUp(stage: Stage, size: number): Plan {
  const { width: w, height: h } = stage, tall = isTall(stage);
  const near = tall ? { x: w * 0.13, y: h * 0.2, angle: -2.96 } : { x: w * 0.53, y: h * 0.3, angle: -2.62 };
  return {
    ovals: [around(stage, 0.5, 0.5, 0.3, 0.3), around(stage, tall ? 1.9 : 0.2, tall ? 0.5 : 1.8, 0.2, 0.2)],
    lengths: [tall ? w * 1.35 : Math.max(w * 0.74, h * 1.05), size], paired: false, pace: 0.16, light: 1, near,
    pond: { x: w * (tall ? 0.5 : 0.66), y: h * (tall ? 0.24 : 0.5) },
  };
}

export function planScene(name: SceneName, stage: Stage): Plan {
  const size = koiLength(stage), tall = isTall(stage);
  const box = stage.anchors[0];
  switch (name) {
    case 'hero': return tall ? aboveWords(stage, size) : pairPlan(stage, around(stage, 0.5, 0.44, 0.44, 0.43), size);
    case 'launcher': return pairPlan(stage, { x: stage.width / 2, y: box?.y ?? stage.height / 2, rx: stage.width * (tall ? 0.46 : 0.34), ry: stage.height * (tall ? 0.3 : 0.34) }, size, { pace: 0.2 });
    case 'windows': return underPanes(stage, size);
    case 'keyboard': return pairPlan(stage, { x: stage.width / 2, y: box?.y ?? stage.height * 0.6, rx: stage.width * (tall ? 0.5 : 0.36), ry: stage.height * 0.2 }, size * 0.95);
    case 'phrases': return besidePhrase(stage, size);
    case 'compare':
    case 'dictation': return pairPlan(stage, { x: stage.width / 2, y: box?.y ?? stage.height / 2, rx: stage.width * 0.42, ry: stage.height * (tall ? 0.33 : 0.36) }, size * 0.86, { pace: 0.2 });
    case 'agents': return pairPlan(stage, around(stage, tall ? 0.7 : 0.8, tall ? 0.5 : 0.48, tall ? 0.34 : 0.16, 0.34), size * 0.86, { light: 0.95, pace: 0.2 });
    case 'local': return closeUp(stage, size);
    case 'finale': return pairPlan(stage, { x: box?.x ?? stage.width / 2, y: box?.y ?? stage.height * 0.4, rx: stage.width * 0.3, ry: stage.height * 0.28 }, size * 0.8);
  }
}

/** Where on the oval a point lies, as an angle. */
function phaseOn(oval: Oval, { x, y }: Point) {
  return Math.atan2((y - oval.y) / oval.ry, (x - oval.x) / oval.rx);
}

function pointOn(oval: Oval, phase: number): Point {
  return { x: oval.x + Math.cos(phase) * oval.rx, y: oval.y + Math.sin(phase) * oval.ry };
}

/** The way of a koi that already swims along the oval. */
export function pathOn(oval: Oval, phase: number): Path {
  const reach = (oval.rx + oval.ry) / 2;
  return (distance) => pointOn(oval, phase - distance / reach);
}

/** Where each koi heads next. */
export function coursesFor(plan: Plan, koi: [Point, Point]): [Course, Course] {
  const phases = koi.map((one, i) => phaseOn(plan.ovals[i], one));
  const gap = turnBetween(phases[1], phases[0] + Math.PI);
  return koi.map((_, i) => {
    const oval = plan.ovals[i], catchUp = plan.paired ? (i ? 1 : -1) * Math.sin(clamp(gap, -Math.PI / 2, Math.PI / 2)) * 0.55 : 0;
    const lead = Math.min(TAU / 5, (plan.lengths[i] * 0.85) / Math.max(1, (oval.rx + oval.ry) / 2));
    return { ...pointOn(oval, phases[i] + lead), pace: plan.pace * (1 + catchUp) };
  }) as [Course, Course];
}
