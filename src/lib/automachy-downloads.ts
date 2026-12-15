// The download buttons of `/projects/automachy`, filled in the browser from the site's own
// `/automachy/manifest.json`. The page is prerendered, and a release must not need a deploy, so
// the page asks at each visit. The markup carries every state; this only picks one and fills in
// the addresses, the version and the sizes. The choices are pure functions (`stateOf`,
// `planOf`), so the tests reach them without a DOM; the rest only applies them.
import {
  MANIFEST_PATH,
  SYSTEM_NAMES,
  formatSize,
  ordered,
  readGitHubRelease,
  readRelease,
  systemOf,
  type Download,
  type Fetcher,
  type Release,
  type System,
} from '@/src/lib/automachy';

/** `ready`: buttons. `soon`: no release yet. `error`: the list did not load. `loading`: none yet. */
export type State = 'loading' | 'ready' | 'soon' | 'error';

/** What the page shows for an answer of the manifest route: its status and its parsed body. */
export function stateOf(status: number, body: unknown): Release | 'soon' | 'error' {
  if (status === 404) return 'soon';
  const release = status === 200 ? readRelease(body) : null;
  if (!release) return 'error';
  return release.downloads.length > 0 ? release : 'soon';
}

export interface Plan {
  /** The cards to show, first to last. A system with no usable download has no card. */
  cards: Download[];
  /** The one button at the top, or null for a jump to the cards when the system is unknown. */
  top: { download: Download; label: string } | null;
}

export function planOf(release: Release, system: System | null): Plan {
  const own = release.downloads.find((d) => d.system === system);
  return {
    cards: ordered(release.downloads, system),
    top: own ? { download: own, label: `Download for ${SYSTEM_NAMES[own.system]}` } : null,
  };
}

/** The page's view of the browser, so `visitorSystem` can be given a fake one. */
export interface Visitor {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
  userAgentData?: { platform?: string };
}

export function visitorSystem(visitor: Visitor): System | null {
  return systemOf(visitor.userAgent, visitor.userAgentData?.platform ?? visitor.platform, visitor.maxTouchPoints);
}

const LATEST_RELEASE = 'https://api.github.com/repos/zach-short/automachy-releases/releases/latest';

async function requestRelease(fetcher: Fetcher, url: string): Promise<Release | 'soon' | 'error'> {
  try {
    const res = await fetcher(url, {
      cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout?.(5500),
    });
    const body: unknown = res.status === 200 ? await res.json() : null;
    if (url === MANIFEST_PATH) return stateOf(res.status, body);
    const release = readGitHubRelease(body);
    return release?.downloads.length ? release : 'error';
  } catch {
    return 'error';
  }
}

/** The release metadata can still answer when the manifest file times out.
 * Give the site one more chance if the browser cannot reach the public API. */
export async function fetchRelease(fetcher: Fetcher = fetch): Promise<Release | 'soon' | 'error'> {
  const primary = await requestRelease(fetcher, MANIFEST_PATH);
  if (primary !== 'error') return primary;
  const fallback = await requestRelease(fetcher, LATEST_RELEASE);
  return fallback === 'error' ? requestRelease(fetcher, MANIFEST_PATH) : fallback;
}

function show(root: HTMLElement, state: State): void {
  root.dataset.state = state;
  root.querySelectorAll<HTMLElement>('[data-when]').forEach((el) => {
    el.hidden = !el.dataset.when?.split(' ').includes(state);
  });
}

function fillLink(link: HTMLAnchorElement, download: Download, version: string): void {
  link.href = download.url;
  const meta = link.parentElement?.querySelector<HTMLElement>('[data-meta]');
  if (meta) meta.textContent = `Version ${version} · ${formatSize(download.size)}`;
}

/** The install steps of the card that match the package of its download. */
function showSteps(card: HTMLElement, download: Download): void {
  card.querySelectorAll<HTMLElement>('[data-steps]').forEach((list) => {
    list.hidden = list.dataset.steps !== download.package;
  });
}

/** Each card of the plan, moved to the front in reverse so they end in plan order. */
function fillCards(root: HTMLElement, plan: Plan, version: string): void {
  const list = root.querySelector<HTMLElement>('[data-cards]');
  for (const download of [...plan.cards].reverse()) {
    const card = root.querySelector<HTMLElement>(`[data-system="${download.system}"]`);
    const link = card?.querySelector<HTMLAnchorElement>('[data-link]');
    if (!card || !link) continue;
    fillLink(link, download, version);
    showSteps(card, download);
    card.hidden = false;
    list?.prepend(card);
  }
}

function fillTop(root: HTMLElement, plan: Plan, version: string): void {
  const box = root.querySelector<HTMLElement>('[data-top-own]');
  const link = box?.querySelector<HTMLAnchorElement>('[data-link]');
  const jump = root.querySelector<HTMLElement>('[data-top-jump]');
  if (!plan.top || !box || !link || !jump) return;
  fillLink(link, plan.top.download, version);
  link.textContent = plan.top.label;
  box.hidden = false;
  jump.hidden = true;
}

export async function startDownloads(root: HTMLElement): Promise<void> {
  show(root, 'loading');
  const release = await fetchRelease();
  if (release === 'soon' || release === 'error') return show(root, release);
  const plan = planOf(release, visitorSystem(navigator as Navigator & Visitor));
  fillCards(root, plan, release.version);
  show(root, 'ready');
  fillTop(root, plan, release.version);
}
