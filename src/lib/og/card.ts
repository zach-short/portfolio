import { fitChips, pillWidth } from '@/src/lib/og/text';
import { withAlpha, type Tokens } from '@/src/lib/og/tokens';

/**
 * One share image, as data. The registry (`cards.ts`) builds these from the same modules the
 * pages read, and `layout` below turns each one into the tree satori paints.
 */
export interface Card {
  /** The page this card previews, as the canonical path: `/`, `/blog/leetcode/two-sum`. */
  path: string;
  eyebrow: string;
  title: string;
  blurb?: string;
  chips?: string[];
  /** A line set in mono inside a glass pill: the command a visitor runs, or a complexity. */
  mono?: string;
  /** The art at the head of the page this card previews, as a file path (absolute, or from the repo root). */
  art?: string;
  /** A huge, faint figure behind the text. Only the LeetCode number uses it. */
  figure?: string;
}

/** A picture ready to draw: its data URI and the size it has in that data. */
export interface Art {
  src: string;
  width: number;
  height: number;
}

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
/** The room the art gets at the right of a card. The text column ends 24 px before it. */
export const ART_BOX = { width: 400, height: 440 };

export interface SatoriNode {
  type: string;
  props: { style?: Record<string, string | number>; children?: SatoriNode[] | string; [key: string]: unknown };
}
type Style = Record<string, string | number>;

function box(style: Style, ...children: (SatoriNode | false | undefined)[]): SatoriNode {
  return { type: 'div', props: { style: { display: 'flex', ...style }, children: children.filter(Boolean) as SatoriNode[] } };
}

function text(style: Style, content: string): SatoriNode {
  return { type: 'div', props: { style: { display: 'flex', ...style }, children: content } };
}

/**
 * The page's wall, repainted: `.wall-ember` and `.wall-amber` in `global.css`, at the sizes the
 * stylesheet gives them as fractions of the frame, so a card reads as the page it previews.
 *
 * The ember is placed where `wall.ts` rests it on the first frame (centre at 0 and 0.73 of the
 * frame, `startWall`'s polar orbit forty seconds in), not at the stylesheet's own offset, which
 * the script overwrites on load and which sits mostly below the fold. The amber never moves.
 */
function wall(t: Tokens): SatoriNode[] {
  const glow = (w: number, h: number, left: number, top: number, color: string, stop: number): SatoriNode =>
    box({
      position: 'absolute', width: w, height: h, left, top,
      backgroundImage: `radial-gradient(ellipse ${Math.round(w / 2)}px ${Math.round(h / 2)}px at 50% 50%, ${color} 0%, ${withAlpha(t.ground, 0)} ${stop}%)`,
    });
  const W = CARD_WIDTH;
  const H = CARD_HEIGHT;
  return [
    glow(W * 1.16, H * 0.7, -W * 0.58, H * 0.38, withAlpha(t.accent, 0.6), 62),
    glow(W * 1.2, H * 0.8, W * 0.3, -H * 0.44, withAlpha(t.accent2, 0.14), 60),
  ];
}

// The site's title face (`--display` and its weight and tracking in `global.css`), so a card's
// title is set like the title of the page it previews. The `zs` mark and the icon keep the face
// they were drawn in.
const TITLE_FACE = { fontFamily: 'Newsreader', fontWeight: 300 } as const;

function wordmark(t: Tokens): SatoriNode {
  return text({ fontFamily: 'Bricolage Display', fontWeight: 700, fontSize: 52, letterSpacing: '-0.03em', color: t.cream }, 'zs');
}

function eyebrow(t: Tokens, label: string): SatoriNode {
  return text(
    { fontFamily: 'Onest', fontWeight: 700, fontSize: 25, letterSpacing: '0.13em', textTransform: 'uppercase', color: t.accent2 },
    label,
  );
}

// The largest size at which the title is expected to fit `maxHeight` px. Newsreader Light runs
// about 0.5 em per character in a title with a capital on each word, measured on the card file
// with its tracking. The estimate is a little wide because a line never fills to its end, so a
// long title shrinks rather than overflows.
function titleSize(title: string, width: number, maxHeight: number): number {
  for (const size of [118, 104, 92, 80, 70, 62, 54]) {
    const lines = Math.ceil((title.length * size * 0.54) / width);
    if (lines * size * 1.02 <= maxHeight) return size;
  }
  return 48;
}

function chip(t: Tokens, label: string): SatoriNode {
  return text(
    {
      fontFamily: 'Onest', fontWeight: 700, fontSize: 21, letterSpacing: '0.12em', textTransform: 'uppercase',
      color: t.muted, border: `1.5px solid ${t.edgeStrong}`, borderRadius: 9999, padding: '10px 20px',
    },
    label,
  );
}

// `.glass` from `global.css`: the 160-degree white wash and the stronger edge.
function pill(t: Tokens, line: string): SatoriNode {
  return text(
    {
      fontFamily: 'Geist Mono', fontWeight: 500, fontSize: 30, color: t.cream, padding: '16px 30px', borderRadius: 9999,
      border: `1.5px solid ${t.edgeStrong}`,
      backgroundImage: 'linear-gradient(160deg, rgba(255,255,255,0.15), rgba(255,255,255,0.05))',
    },
    line,
  );
}

/** The largest size at which a picture fits `ART_BOX` with its shape kept. */
export function fitArt(size: { width: number; height: number }): { width: number; height: number } {
  const scale = Math.min(ART_BOX.width / size.width, ART_BOX.height / size.height);
  return { width: Math.round(size.width * scale), height: Math.round(size.height * scale) };
}

// `.backdrop` in `ProjectStory.astro`, as its left head sets it: the project's own art stands at
// the right on the line the text ends on. The file is white on a clear ground, so the card only
// dims it. The tone is above the page's 0.3 because a card is seen far smaller than a page.
function artwork(picture: Art): SatoriNode {
  const { width, height } = fitArt(picture);
  return { type: 'img', props: { src: picture.src, width, height, style: { position: 'absolute', right: 64, bottom: 56, width, height, opacity: 0.42 } } };
}

function figure(t: Tokens, digits: string): SatoriNode {
  const size = Math.min(520, Math.round(580 / (0.58 * digits.length)));
  return box(
    { position: 'absolute', right: 40, top: 70, ...TITLE_FACE, fontSize: size, lineHeight: 1, color: withAlpha(t.accent, 0.11) },
    text({}, digits),
  );
}

// The band between the wordmark and the footer is about 376 px tall. The eyebrow and its gap
// take 78 of it, and a blurb (two lines at most, plus its gap) takes 114 more; the title gets
// what is left.
const BAND = 376;

function copy(t: Tokens, card: Card, width: number): SatoriNode {
  const room = BAND - 78 - (card.blurb ? 114 : 0);
  return box(
    { flexDirection: 'column', gap: 22, width },
    eyebrow(t, card.eyebrow),
    text({ ...TITLE_FACE, fontSize: titleSize(card.title, width, room), lineHeight: 1.02, letterSpacing: '-0.035em', color: t.cream, textWrap: 'balance' }, card.title),
    card.blurb ? text({ fontFamily: 'Onest', fontWeight: 400, fontSize: 32, lineHeight: 1.42, color: t.muted, display: 'block', lineClamp: 2 }, card.blurb) : undefined,
  );
}

function footer(t: Tokens, card: Card, width: number): SatoriNode {
  const budget = width - (card.mono ? pillWidth(card.mono) + 12 : 0);
  return box(
    { gap: 12, alignItems: 'center' },
    card.mono ? pill(t, card.mono) : undefined,
    ...fitChips(card.chips ?? [], budget).map((label) => chip(t, label)),
  );
}

export function layout(t: Tokens, card: Card, art?: Art): SatoriNode {
  // The column ends before the art begins, at 736.
  const width = art ? 640 : 960;
  return box(
    { position: 'relative', width: CARD_WIDTH, height: CARD_HEIGHT, background: t.ground, color: t.cream, fontFamily: 'Onest', overflow: 'hidden' },
    ...wall(t),
    card.figure ? figure(t, card.figure) : undefined,
    art ? artwork(art) : undefined,
    box({ position: 'absolute', left: 72, top: 56 }, wordmark(t)),
    box({ position: 'absolute', left: 72, top: 128, width, height: BAND, flexDirection: 'column', justifyContent: 'center' }, copy(t, card, width)),
    box({ position: 'absolute', left: 72, bottom: 56, width }, footer(t, card, width)),
  );
}

/**
 * The site icon: the nav's `zs` wordmark on the ground, with the ember glow low on the left like
 * the page. Square and opaque, because iOS fills transparency on a home-screen icon with black.
 */
export function iconLayout(t: Tokens, size: number): SatoriNode {
  return box(
    { position: 'relative', width: size, height: size, background: t.ground, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    box({
      position: 'absolute', width: size * 1.4, height: size * 1.1, left: -size * 0.7, top: size * 0.4,
      backgroundImage: `radial-gradient(ellipse ${Math.round(size * 0.7)}px ${Math.round(size * 0.55)}px at 50% 50%, ${withAlpha(t.accent, 0.6)} 0%, ${withAlpha(t.ground, 0)} 62%)`,
    }),
    text({ fontFamily: 'Bricolage Display', fontWeight: 700, fontSize: Math.round(size * 0.52), letterSpacing: '-0.03em', color: t.cream }, 'zs'),
  );
}
