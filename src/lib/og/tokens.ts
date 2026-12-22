export interface Tokens {
  ground: string;
  cream: string;
  muted: string;
  faint: string;
  accent: string;
  accent2: string;
  edge: string;
  edgeStrong: string;
}

const NEEDED: Record<keyof Tokens, string> = {
  ground: '--ground',
  cream: '--cream',
  muted: '--muted',
  faint: '--faint',
  accent: '--accent',
  accent2: '--accent-2',
  edge: '--edge',
  edgeStrong: '--edge-strong',
};

function rootBlock(css: string): string {
  const block = /:root\s*\{([\s\S]*?)\n\}/.exec(css);
  if (!block) throw new Error('og tokens: no :root block in global.css');
  return block[1].replace(/\/\*[\s\S]*?\*\//g, '');
}

export function readTokens(css: string): Tokens {
  const declared = new Map<string, string>();
  for (const [, name, value] of rootBlock(css).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    declared.set(name, value.trim());
  }
  const tokens = {} as Tokens;
  for (const [key, name] of Object.entries(NEEDED) as [keyof Tokens, string][]) {
    const value = declared.get(name);
    if (!value) throw new Error(`og tokens: ${name} is missing from :root in global.css`);
    tokens[key] = value;
  }
  return tokens;
}

export function withAlpha(hex: string, alpha: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`og tokens: expected a 6-digit hex colour, got "${hex}"`);
  const n = parseInt(match[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
