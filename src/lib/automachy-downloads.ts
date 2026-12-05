// The download buttons of `/projects/automachy`, filled in the browser from the site's own
// `/automachy/manifest.json`. The page is prerendered, and a release must not need a deploy, so
// the page asks at each visit. The markup carries every state; this only picks one and fills in
// the addresses, the version and the sizes.
import {
  MANIFEST_PATH,
  SYSTEM_NAMES,
  formatSize,
  ordered,
  readRelease,
  systemOf,
  type Download,
  type Release,
  type System,
} from '@/src/lib/automachy';

/** `ready`: buttons. `soon`: no release yet. `error`: the list did not load. `loading`: none yet. */
type State = 'loading' | 'ready' | 'soon' | 'error';

async function fetchRelease(): Promise<Release | 'soon' | 'error'> {
  try {
    const res = await fetch(MANIFEST_PATH, { cache: 'no-store' });
    if (res.status === 404) return 'soon';
    const release = res.ok ? readRelease(await res.json()) : null;
    if (!release) return 'error';
    return release.downloads.length > 0 ? release : 'soon';
  } catch {
    return 'error';
  }
}

function visitorSystem(): System | null {
  const hints = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData;
  return systemOf(navigator.userAgent, hints?.platform ?? navigator.platform);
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

/** Each system's card, in the visitor's order; a system the release lacks stays hidden. */
function fillCards(root: HTMLElement, release: Release, system: System | null): void {
  const list = root.querySelector<HTMLElement>('[data-cards]');
  for (const download of ordered(release.downloads, system).reverse()) {
    const card = root.querySelector<HTMLElement>(`[data-system="${download.system}"]`);
    const link = card?.querySelector<HTMLAnchorElement>('[data-link]');
    if (!card || !link) continue;
    fillLink(link, download, release.version);
    card.hidden = false;
    list?.prepend(card);
  }
}

/** The one button at the top: the visitor's own system, or a jump to the cards when unknown. */
function fillTop(root: HTMLElement, release: Release, system: System | null): void {
  const own = release.downloads.find((d) => d.system === system);
  const box = root.querySelector<HTMLElement>('[data-top-own]');
  const link = box?.querySelector<HTMLAnchorElement>('[data-link]');
  const jump = root.querySelector<HTMLElement>('[data-top-jump]');
  if (!own || !box || !link || !jump) return;
  fillLink(link, own, release.version);
  link.textContent = `Download for ${SYSTEM_NAMES[own.system]}`;
  box.hidden = false;
  jump.hidden = true;
}

export async function startDownloads(root: HTMLElement): Promise<void> {
  show(root, 'loading');
  const release = await fetchRelease();
  if (release === 'soon' || release === 'error') return show(root, release);
  const system = visitorSystem();
  fillCards(root, release, system);
  show(root, 'ready');
  fillTop(root, release, system);
}
