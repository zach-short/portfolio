import { fillLink, show } from '@/src/lib/download-view';
import { MANIFEST_PATH, readRelease, type Release } from '@/src/lib/flynn';
import type { Fetcher } from '@/src/lib/release-manifest';

export async function fetchRelease(fetcher: Fetcher = fetch): Promise<Release | 'soon' | 'error'> {
  try {
    const res = await fetcher(MANIFEST_PATH, { cache: 'no-store', signal: AbortSignal.timeout?.(5500) });
    if (res.status === 404) return 'soon';
    const release = res.status === 200 ? readRelease(await res.json()) : null;
    return release ?? 'error';
  } catch {
    return 'error';
  }
}

export async function startDownload(root: HTMLElement): Promise<void> {
  show(root, 'loading');
  const release = await fetchRelease();
  if (release === 'soon' || release === 'error') return show(root, release);
  const link = root.querySelector<HTMLAnchorElement>('[data-link]');
  if (link) fillLink(link, release, release.version);
  show(root, 'ready');
}
