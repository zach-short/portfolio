import { formatSize } from '@/src/lib/release-manifest';

export type State = 'loading' | 'ready' | 'soon' | 'error';

export function show(root: HTMLElement, state: State): void {
  root.dataset.state = state;
  root.querySelectorAll<HTMLElement>('[data-when]').forEach((el) => {
    el.hidden = !el.dataset.when?.split(' ').includes(state);
  });
}

export function fillLink(link: HTMLAnchorElement, download: { url: string; size: number }, version: string): void {
  link.href = download.url;
  const meta = link.parentElement?.querySelector<HTMLElement>('[data-meta]');
  if (meta) meta.textContent = `Version ${version} · ${formatSize(download.size)}`;
}
