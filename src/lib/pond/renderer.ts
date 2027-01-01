import { bendKoi, FLOATS_PER_VERTEX, triangles, VERTEX_COUNT, type Warp } from './anatomy';
import type { Path, Point } from './math';
import { DOT_F, DOT_V, FULL_V, KOI_F, KOI_V, WATER_F } from './shaders';

export interface Fish {
  path: Path;
  length: number;
  beat: number;
  alpha: number;
  /** 0 is the orange kohaku, 1 the teal asagi. */
  look: number;
  seed: number;
  warp?: Warp;
}

export interface Scene {
  width: number;
  height: number;
  time: number;
  dim: number;
  calm: number;
  drift: Point;
  /** Ten ripples of four values: x, y, age in seconds, power. */
  ripples: Float32Array;
  /** Sheets of glass of four values: centre x and y, half width, half height. */
  panes: Float32Array;
  /** Places with text, in the same four values. The koi sink and blur under them. */
  quiet: Float32Array;
  /** How far the koi sink at each of those places, from 0 to 1. */
  depths: Float32Array;
  glass: number;
  frost: number;
  corner: number;
  pond: Point;
  /** How much closer than usual the water is. */
  zoom: number;
  koi: Fish[];
  deep: Fish[];
}

export const RIPPLES = 10;
export const PANES = 3;
export const QUIET_PLACES = 5;
const MOTES = 90;
// The blurred koi near the bottom are drawn this many times smaller.
const DEEP_SCALE = 5;

interface Program {
  program: WebGLProgram;
  at: Record<string, WebGLUniformLocation | null>;
}

interface Target {
  texture: WebGLTexture;
  frame: WebGLFramebuffer;
  width: number;
  height: number;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getShaderInfoLog(shader) ?? 'The shader did not compile.');
  }
  return shader;
}

function link(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  const at: Program['at'] = {};
  const count = Number(gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS)) || 0;
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(program, i)!.name;
    at[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
  }
  return { program, at };
}

function createTarget(gl: WebGL2RenderingContext, filter: number): Target {
  const texture = gl.createTexture()!, frame = gl.createFramebuffer()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { texture, frame, width: 0, height: 0 };
}

function createKoiMesh(gl: WebGL2RenderingContext) {
  const mesh = gl.createVertexArray()!, buffer = gl.createBuffer()!, index = triangles();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, VERTEX_COUNT * FLOATS_PER_VERTEX * 4, gl.DYNAMIC_DRAW);
  for (const [slot, size, offset] of [[0, 2, 0], [1, 4, 8], [2, 2, 24]]) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, size, gl.FLOAT, false, FLOATS_PER_VERTEX * 4, offset);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  return { mesh, buffer, count: index.length };
}

function createScreen(gl: WebGL2RenderingContext) {
  const screen = gl.createVertexArray()!;
  gl.bindVertexArray(screen);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return screen;
}

export class PondRenderer {
  private readonly fish: Program;
  private readonly water: Program;
  private readonly motes: Program;
  private readonly mesh: ReturnType<typeof createKoiMesh>;
  private readonly screen: WebGLVertexArrayObject;
  private readonly empty: WebGLVertexArrayObject;
  private readonly near: Target;
  private readonly deep: Target;
  private readonly vertices = new Float32Array(VERTEX_COUNT * FLOATS_PER_VERTEX);

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.fish = link(gl, KOI_V, KOI_F);
    this.water = link(gl, FULL_V, WATER_F);
    this.motes = link(gl, DOT_V, DOT_F);
    this.mesh = createKoiMesh(gl);
    this.screen = createScreen(gl);
    this.empty = gl.createVertexArray()!;
    this.near = createTarget(gl, gl.LINEAR_MIPMAP_LINEAR);
    this.deep = createTarget(gl, gl.LINEAR);
  }

  resize(width: number, height: number, density: number) {
    const { canvas } = this.gl;
    const across = Math.round(width * density), down = Math.round(height * density);
    // Setting the size empties the canvas, also when it stays the same. A phone reports a resize each time its address bar moves.
    if (canvas.width !== across) canvas.width = across;
    if (canvas.height !== down) canvas.height = down;
    this.fit(this.near, canvas.width, canvas.height);
    this.fit(this.deep, Math.max(1, Math.round(width / DEEP_SCALE)), Math.max(1, Math.round(height / DEEP_SCALE)));
  }

  draw(scene: Scene) {
    const { gl } = this;
    this.drawKoi(this.deep, scene.deep, scene);
    this.drawKoi(this.near, scene.koi, scene);
    gl.bindTexture(gl.TEXTURE_2D, this.near.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    this.drawWater(scene);
    this.drawMotes(scene);
  }

  private fit(target: Target, width: number, height: number) {
    const { gl } = this;
    if (target.width === width && target.height === height) return;
    Object.assign(target, { width, height });
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.texture, 0);
  }

  private drawKoi(target: Target, koi: Fish[], scene: Scene) {
    const { gl } = this, { at } = this.fish;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.frame);
    gl.viewport(0, 0, target.width, target.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.fish.program);
    gl.bindVertexArray(this.mesh.mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.mesh.buffer);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(at.size, scene.width, scene.height);
    for (const one of koi) if (one.alpha > 0.003) this.drawOne(one);
    gl.disable(gl.BLEND);
  }

  private drawOne(koi: Fish) {
    const { gl } = this, { at } = this.fish;
    bendKoi(koi.path, koi.length, koi.beat, this.vertices, koi.warp);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vertices);
    gl.uniform1f(at.beat, koi.beat);
    gl.uniform1f(at.alpha, koi.alpha);
    gl.uniform1f(at.look, koi.look);
    gl.uniform1f(at.seed, koi.seed);
    gl.drawElements(gl.TRIANGLES, this.mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  private drawWater(scene: Scene) {
    const { gl } = this, { at } = this.water;
    gl.useProgram(this.water.program);
    gl.bindVertexArray(this.screen);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.deep.texture);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.near.texture);
    gl.uniform1i(at.koi, 0);
    gl.uniform1i(at.far, 1);
    gl.uniform2f(at.size, scene.width, scene.height);
    gl.uniform2f(at.pond, scene.pond.x, scene.pond.y);
    gl.uniform2f(at.drift, scene.drift.x, scene.drift.y);
    gl.uniform1f(at.t, scene.time);
    gl.uniform1f(at.px, gl.canvas.width / scene.width);
    for (const name of ['dim', 'calm', 'zoom', 'glass', 'frost', 'corner'] as const) gl.uniform1f(at[name], scene[name]);
    gl.uniform4fv(at.rip, scene.ripples);
    gl.uniform4fv(at.pane, scene.panes);
    gl.uniform4fv(at.hush, scene.quiet);
    gl.uniform1fv(at.depth, scene.depths);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private drawMotes(scene: Scene) {
    const { gl } = this, { at } = this.motes;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.motes.program);
    gl.bindVertexArray(this.empty);
    gl.uniform2f(at.size, scene.width, scene.height);
    gl.uniform2f(at.pond, scene.pond.x, scene.pond.y);
    gl.uniform1f(at.t, scene.time);
    gl.uniform1f(at.px, gl.canvas.width / scene.width);
    gl.uniform1f(at.dim, scene.dim);
    gl.drawArrays(gl.POINTS, 0, MOTES);
    gl.disable(gl.BLEND);
  }
}
