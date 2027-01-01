import { fillLink, show, type State } from '@/src/lib/download-view';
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

/** Shows one download button in the state of the release, or in the state before it is known. */
export function showRelease(place: HTMLElement, release: Release | State): void {
  if (typeof release === 'string') return show(place, release);
  const link = place.querySelector<HTMLAnchorElement>('[data-link]');
  if (link) fillLink(link, release, release.version);
  show(place, 'ready');
}
