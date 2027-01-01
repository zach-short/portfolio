import { Ending, gatherPlan, isGathered, MARK_WIDTH, planEnding } from './ending';
import { clamp, follow, mix, TAU } from './math';
import { PANES, PondRenderer, QUIET_PLACES, RIPPLES, type Fish, type Scene } from './renderer';
import { coursesFor, koiLength, pathOn, planScene, type Box, type Oval, type Plan, type SceneName, type Stage } from './scenes';
import { Koi } from './swim';

const STEP = 1 / 30;
// Shares of the sharpest picture that the screen can show.
const DENSITIES = [1, 0.8, 0.65, 0.5, 0.4];
const SLOW_FRAME = 24;
// Faster screens get every second frame: the koi look the same and the battery lasts longer.
const SHORTEST_FRAME = 11;
const MOST_PIXELS = 4_200_000;

interface DeepKoi {
  x: number;
  y: number;
  rx: number;
  ry: number;
  size: number;
  look: number;
  seed: number;
  way: 1 | -1;
}

const DEEP: DeepKoi[] = [
  { x: 0.2, y: 0.3, rx: 0.34, ry: 0.3, size: 0.56, look: 1, seed: 0.4, way: 1 },
  { x: 0.82, y: 0.66, rx: 0.3, ry: 0.34, size: 0.48, look: 0, seed: 0.8, way: -1 },
  { x: 0.5, y: 0.9, rx: 0.5, ry: 0.22, size: 0.4, look: 0, seed: 0.31, way: 1 },
  { x: 0.62, y: 0.08, rx: 0.5, ry: 0.2, size: 0.42, look: 1, seed: 0.93, way: -1 },
];

function toBox({ left, top, width, height }: DOMRect): Box {
  return { x: left + width / 2, y: top + height / 2, width, height };
}

function deepFish(one: DeepKoi, stage: Stage, time: number): Fish {
  const { width: w, height: h } = stage, length = koiLength(stage) * one.size;
  const reach = ((one.rx * w + one.ry * h) / 2) || 1, speed = (length * 0.16) / reach;
  return {
    length, look: one.look, seed: one.seed, alpha: 1, beat: time * 2.1 + one.seed * 9,
    path: (d) => {
      const phase = one.seed * TAU + one.way * (time * speed - d / reach);
      return { x: w * one.x + Math.cos(phase) * one.rx * w, y: h * one.y + Math.sin(phase) * one.ry * h };
    },
  };
}

/** Whether no part of a koi is on the screen. */
function isLost(one: Koi, { width, height }: Stage) {
  const path = one.path(), edge = one.length * 0.3;
  return [0, 0.45, 0.9, 1.4].every((b) => {
    const { x, y } = path(b * one.length);
    return x < -edge || x > width + edge || y < -edge || y > height + edge;
  });
}

/** Lets a koi that is out of sight swim in from the nearer side, so a new scene never waits for it. */
function enterFromSide(one: Koi, oval: Oval, { width, height }: Stage) {
  const wanted = oval.y > -oval.ry && oval.y < height + oval.ry && oval.x > -oval.rx && oval.x < width + oval.rx;
  if (!wanted) return;
  const way = one.x < width / 2 ? 1 : -1, x = way > 0 ? -one.length * 0.28 : width + one.length * 0.28;
  // Clockwise, like the ovals: in from the left over the top, in from the right under the middle.
  const y = oval.y - way * oval.ry * 0.9;
  one.place((distance) => ({ x: x - way * distance, y }), one.length);
}

/** The water behind the Flynn page: it reads the page for its scene and draws it. */
export class Pond {
  readonly koi: [Koi, Koi] = [new Koi(0, 0.17), new Koi(1, 0.62)];
  private readonly sections: HTMLElement[];
  private readonly paneElements: HTMLElement[];
  private readonly quietElements: HTMLElement[];
  private readonly finale?: HTMLElement;
  private readonly scene: Scene;
  private stage: Stage = { width: 1, height: 1, anchors: [] };
  private name: SceneName = 'hero';
  private ovals?: Plan['ovals'];
  private ending?: Ending;
  /** The koi have become the logo. They stay it until someone plays the animation again. */
  private folded = false;
  private gathering = 0;
  private stillSince = 0;
  private markAt = 0;
  private routes = planEnding(1, 400);
  private markScale = 1;
  private ripple = 0;
  private density = 0;
  private frameCost = 16;
  private sinceResize = 0;
  private costBefore = 0;
  private settled = false;
  private last = 0;
  private frame = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly canvas: HTMLCanvasElement,
    private readonly renderer: PondRenderer,
    private readonly calm: boolean,
  ) {
    this.sections = [...root.querySelectorAll<HTMLElement>('[data-scene]')];
    this.paneElements = [...root.querySelectorAll<HTMLElement>('[data-pane]')];
    this.quietElements = [...root.querySelectorAll<HTMLElement>('[data-quiet]')];
    this.finale = root.querySelector<HTMLElement>('[data-scene="finale"]') ?? undefined;
    this.scene = {
      width: 1, height: 1, time: 40, dim: 1, calm: 1, drift: { x: 0, y: 0 }, ripples: new Float32Array(RIPPLES * 4),
      panes: new Float32Array(PANES * 4), quiet: new Float32Array(QUIET_PLACES * 4), depths: new Float32Array(QUIET_PLACES), glass: 1, frost: 1, corner: 28, pond: { x: 0, y: 0 }, zoom: 1, koi: [], deep: [],
    };
  }

  start(signal: AbortSignal) {
    this.resize();
    this.placeAtStart();
    window.addEventListener('resize', () => this.resize(), { signal });
    signal.addEventListener('abort', () => cancelAnimationFrame(this.frame));
    if (this.calm) return this.startCalm(signal);
    const tick = (now: number) => {
      this.frame = requestAnimationFrame(tick);
      this.advance(now);
    };
    this.frame = requestAnimationFrame(tick);
  }

  splash(x: number, y: number, power: number) {
    if (this.calm) return;
    this.scene.ripples.set([x, y, 0, power], (this.ripple++ % RIPPLES) * 4);
  }

  splashAt(element: Element, power: number) {
    const { x, y } = toBox(element.getBoundingClientRect());
    this.splash(x, y, power);
  }

  replayEnding() {
    if (this.calm || !this.folded) return;
    this.folded = false;
    this.gathering = 0;
  }

  /** Draws one settled picture, for people who ask for less motion. */
  redraw() {
    this.read();
    for (let i = 0; i < 260; i++) this.swim(STEP);
    if (this.name === 'finale') this.fold();
    this.paint(10);
  }

  private startCalm(signal: AbortSignal) {
    let queued = false;
    const update = () => {
      queued = false;
      const before = this.name;
      this.read();
      if (before !== this.name) return this.redraw();
      this.paint(0);
    };
    window.addEventListener('scroll', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    }, { signal, passive: true });
    window.addEventListener('resize', () => this.redraw(), { signal });
    this.redraw();
  }

  private advance(now: number) {
    if (this.last && now - this.last < SHORTEST_FRAME) return;
    const elapsed = Math.min(0.5, this.last ? (now - this.last) / 1000 : STEP);
    this.adapt(this.last ? now - this.last : SLOW_FRAME);
    this.last = now;
    this.read();
    for (let left = elapsed; left > 0; left -= STEP) this.swim(Math.min(STEP, left));
    this.paint(elapsed);
  }

  /** Draws fewer pixels on a machine that cannot keep up. */
  private adapt(milliseconds: number) {
    this.frameCost = mix(this.frameCost, Math.min(120, milliseconds), 0.06);
    if (this.settled || ++this.sinceResize < 60) return;
    // A phone that saves power shows 30 frames a second at any size, so fewer pixels would only blur it.
    if (this.costBefore && this.frameCost > this.costBefore * 0.85) return this.settle(this.density - 1);
    if (this.frameCost < SLOW_FRAME || this.density >= DENSITIES.length - 1) return;
    this.costBefore = this.frameCost;
    this.density++;
    this.resize();
  }

  private settle(density: number) {
    this.settled = true;
    this.density = density;
    this.resize();
  }

  private resize() {
    const width = this.canvas.clientWidth, height = this.canvas.clientHeight;
    const sharpest = Math.max(0.6, Math.min(Math.max(1, devicePixelRatio), Math.sqrt(MOST_PIXELS / (width * height))));
    this.sinceResize = 0;
    Object.assign(this.stage, { width, height });
    Object.assign(this.scene, { width, height });
    this.renderer.resize(width, height, Math.max(0.5, sharpest * DENSITIES[this.density]));
    this.markScale = clamp(Math.min(width / 325, height / 420), 0.7, 2.2);
    this.routes = planEnding(this.markScale, width / 2 - 24);
    this.finale?.style.setProperty('--mark', `${MARK_WIDTH * this.markScale}px`);
  }

  private placeAtStart() {
    this.read();
    const plan = this.plan();
    this.koi.forEach((one, i) => one.place(pathOn(plan.ovals[i], i * Math.PI - 0.5), plan.lengths[i]));
    for (let i = 0; i < 90; i++) this.swim(STEP);
    this.ovals = undefined;
    Object.assign(this.scene.pond, plan.pond);
    this.scene.dim = plan.light;
  }

  private plan(): Plan {
    const mark = this.stage.anchors[0];
    if (this.name === 'finale' && mark && !this.folded) return gatherPlan(this.markScale, mark);
    return planScene(this.name, this.stage);
  }

  /** Finds the scene in the middle of the screen, and the places on the page that it needs. */
  private read() {
    const middle = this.stage.height * 0.55;
    const current = this.sections.find((section) => section.getBoundingClientRect().bottom > middle) ?? this.sections[this.sections.length - 1];
    const name = current.dataset.scene as SceneName;
    if (name !== this.name) this.enter(name);
    this.stage.anchors = [...current.querySelectorAll('[data-anchor]')].map((element) => toBox(element.getBoundingClientRect()));
    this.stage.words = this.wordsOf(current);
    this.readPanes();
  }

  private wordsOf(section: HTMLElement): Box {
    const first = section.firstElementChild!.getBoundingClientRect(), last = section.lastElementChild!.getBoundingClientRect();
    return { x: this.stage.width / 2, y: (first.top + last.bottom) / 2, width: this.stage.width, height: last.bottom - first.top };
  }

  private readPanes() {
    const panes = this.paneElements.slice().sort((a, b) => Number(a.dataset.pane) - Number(b.dataset.pane));
    this.measure(panes, this.scene.panes);
    this.measure(this.quietElements, this.scene.quiet).forEach((element, i) => {
      this.scene.depths[i] = Number(element.dataset.quiet || 1);
    });
  }

  /** Writes the boxes of the elements that are on the screen, and returns those elements. */
  private measure(elements: HTMLElement[], into: Float32Array) {
    into.fill(0);
    const seen = elements
      .map((element) => ({ element, box: toBox(element.getBoundingClientRect()) }))
      .filter(({ box }) => box.width && box.y + box.height / 2 > -60 && box.y - box.height / 2 < this.stage.height + 60)
      .slice(0, into.length / 4);
    seen.forEach(({ box }, i) => into.set([box.x, box.y, box.width / 2, box.height / 2], i * 4));
    return seen.map(({ element }) => element);
  }

  private enter(name: SceneName) {
    this.name = name;
    this.root.dataset.now = name;
    this.gathering = 0;
    this.leaveEnding();
  }

  private swim(seconds: number) {
    if (this.folded && this.name === 'finale' && this.koi.every((one) => isLost(one, this.stage))) return;
    const plan = this.plan(), ovals = this.glideTo(plan.ovals, seconds), courses = coursesFor({ ...plan, ovals }, this.koi);
    this.koi.forEach((one, i) => {
      one.grow(plan.lengths[i], seconds);
      if (isLost(one, this.stage)) enterFromSide(one, plan.ovals[i], this.stage);
      one.steer(courses[i], seconds);
    });
  }

  /** The ways of the koi move to the next scene little by little, so no koi makes a sudden turn. */
  private glideTo(goals: Plan['ovals'], seconds: number) {
    const share = follow(1.7, seconds), from = this.ovals ?? goals;
    return this.ovals = goals.map((goal, i) => ({
      x: mix(from[i].x, goal.x, share), y: mix(from[i].y, goal.y, share), rx: mix(from[i].rx, goal.rx, share), ry: mix(from[i].ry, goal.ry, share),
    })) as Plan['ovals'];
  }

  private paint(elapsed: number) {
    const { scene, stage } = this, plan = this.plan();
    scene.time += this.calm ? 0 : elapsed;
    scene.dim = mix(scene.dim, plan.light, follow(2.4, elapsed));
    scene.pond.x = mix(scene.pond.x, plan.pond.x, follow(1.6, elapsed));
    scene.pond.y = mix(scene.pond.y, plan.pond.y, follow(3, elapsed));
    this.ageRipples(elapsed);
    this.playEnding(elapsed);
    scene.deep = DEEP.map((one) => deepFish(one, stage, scene.time));
    this.renderer.draw({ ...scene, drift: { x: 0, y: scrollY * 0.14 } });
  }

  private ageRipples(elapsed: number) {
    const { ripples } = this.scene;
    for (let i = 0; i < ripples.length; i += 4) {
      ripples[i + 2] += elapsed;
      if (ripples[i + 2] > 2.8) ripples[i + 3] = 0;
    }
  }

  private playEnding(elapsed: number) {
    const mark = this.stage.anchors[0];
    if (this.name === 'finale' && mark && !this.folded && !this.calm) this.gather(mark, elapsed);
    if (this.ending && mark) {
      this.ending.time += elapsed;
      this.scene.koi = this.ending.fish(mark);
      if (this.ending.folded && !this.finale?.classList.contains('is-folded')) this.splash(mark.x, mark.y, 1.1);
    } else {
      this.scene.koi = this.koi.map((one) => ({ path: one.path(), length: one.length, beat: one.beat, alpha: 1, look: one.look, seed: one.seed }));
    }
    this.finale?.classList.toggle('is-folded', this.folded || Boolean(this.ending?.folded));
    if (this.ending && this.ending.time > this.ending.end) this.fold();
  }

  /** Starts the animation when both koi are in their places and the page does not scroll. */
  private gather(mark: Box, elapsed: number) {
    this.stillSince = Math.abs(mark.y - this.markAt) < 0.5 ? this.stillSince + elapsed : 0;
    this.markAt = mark.y;
    if (this.ending) return;
    this.gathering += elapsed;
    if (this.stillSince < 0.3 || !isGathered(this.koi, this.markScale, mark, this.gathering > 7 ? 2.2 : 1)) return;
    this.ending = new Ending(this.routes, this.markScale, this.koi, mark);
  }

  /** The koi are the logo now. Out of sight, they wait at both sides to swim in again. */
  private fold() {
    this.ending = undefined;
    this.folded = true;
    this.koi.forEach((one, i) => {
      const x = i ? this.stage.width + one.length * 2 : -one.length * 2, y = this.stage.height / 2;
      one.place(() => ({ x, y }), one.length);
    });
    this.finale?.classList.add('is-folded');
  }

  /** Someone scrolls away during the animation: each koi goes on from where it is. */
  private leaveEnding() {
    const { ending } = this, mark = this.stage.anchors[0];
    if (!ending || !mark) return;
    if (ending.folded) return this.fold();
    this.koi.forEach((one, i) => one.place(ending.pathOf(i, mark), one.length));
    this.ending = undefined;
  }
}

export function createPond(root: HTMLElement, canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return;
  try {
    return new Pond(root, canvas, new PondRenderer(gl), matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch {
    // A driver that rejects the shaders leaves the page on its plain background.
    return undefined;
  }
}
