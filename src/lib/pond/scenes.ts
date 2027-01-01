import { clamp, TAU, turnBetween, type Path, type Point } from './math';
import type { Course } from './swim';

export const SCENES = ['hero', 'phrases', 'dictation', 'light', 'launcher', 'keyboard', 'windows', 'agents', 'local', 'compare', 'finale'] as const;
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
  /** Everything from the title of this scene to its last line. */
  words?: Box;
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

function union(boxes: Box[]): Box | undefined {
  if (!boxes.length) return;
  const left = Math.min(...boxes.map(({ x, width }) => x - width / 2)), right = Math.max(...boxes.map(({ x, width }) => x + width / 2));
  const top = Math.min(...boxes.map(({ y, height }) => y - height / 2)), bottom = Math.max(...boxes.map(({ y, height }) => y + height / 2));
  return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
}

/** On a wide screen the koi swim under the glass and come out at its sides, clear of the title and the buttons. */
function underGlass(stage: Stage, size: number): Plan {
  const { width: w, height: h } = stage, glass = union(stage.anchors) ?? { x: w / 2, y: h / 2, width: w * 0.6, height: h * 0.5 };
  const rx = clamp(glass.width / 2 + size * 0.3, w * 0.3, w * 0.45), ry = clamp(glass.height * 0.34, h * 0.13, h * 0.2);
  return pairPlan(stage, { x: glass.x, y: glass.y, rx, ry }, size, { pace: 0.2 });
}

/** On a tall screen the words take the whole width, so the koi swim above the first line and below the last one. */
function aroundWords(stage: Stage, size: number): Plan {
  const { width: w, height: h } = stage, words = stage.words ?? { x: w / 2, y: h / 2, width: w, height: h * 0.6 };
  return pairPlan(stage, { x: w / 2, y: words.y, rx: w * 0.66, ry: words.height / 2 + size * 0.27 }, size, { pace: 0.24 });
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
  const orange = tall ? { x: w * 1.02, y, rx: w * 0.2, ry: h * 0.2 } : { x: w * 0.84, y, rx: w * 0.12, ry: h * 0.24 };
  const teal = tall ? { x: w * 1.04, y: y + h * 0.36, rx: w * 0.2, ry: h * 0.12 } : { x: w * 0.72, y: y + h * 0.1, rx: w * 0.14, ry: h * 0.3 };
  return { ovals: [orange, teal], lengths: [size, size], paired: false, pace: 0.2, light: tall ? 0.85 : 0.9, pond: { x: w * 0.72, y } };
}

export function planScene(name: SceneName, stage: Stage): Plan {
  const tall = isTall(stage), size = koiLength(stage) * 0.88;
  const box = stage.anchors[0];
  switch (name) {
    case 'hero': return tall ? aboveWords(stage, size) : pairPlan(stage, around(stage, 0.5, 0.44, 0.44, 0.43), size * 1.1);
    case 'keyboard': return tall ? aroundWords(stage, size) : pairPlan(stage, { x: stage.width / 2, y: box?.y ?? stage.height * 0.6, rx: stage.width * 0.36, ry: stage.height * 0.17 }, size);
    case 'phrases': return besidePhrase(stage, size);
    case 'launcher':
    case 'windows':
    case 'light':
    case 'compare':
    case 'dictation': return tall ? aroundWords(stage, size) : underGlass(stage, size);
    case 'agents': return pairPlan(stage, around(stage, tall ? 1 : 0.8, 0.46, tall ? 0.22 : 0.15, 0.32), size, { light: 0.95, pace: 0.2 });
    case 'local': return pairPlan(stage, tall ? around(stage, 0.5, 0.25, 0.4, 0.15) : around(stage, 0.72, 0.5, 0.2, 0.32), size * 1.1, { pace: 0.2 });
    case 'finale': return pairPlan(stage, { x: box?.x ?? stage.width / 2, y: box?.y ?? stage.height * 0.4, rx: stage.width * (tall ? 0.44 : 0.3), ry: stage.height * 0.24 }, size * 0.9);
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
