import type { runCommand } from './flynn-commands';
import type { Fetcher } from './release-manifest';

async function loadClip(video: HTMLVideoElement, signal: AbortSignal, fetcher: Fetcher = fetch) {
  const response = await fetcher('/moonrise.mp4', { signal });
  if (!response.ok) throw new Error('Video unavailable');
  const clip = await response.blob();
  signal.throwIfAborted();
  const url = URL.createObjectURL(clip);
  signal.addEventListener('abort', () => URL.revokeObjectURL(url), { once: true });
  video.src = url;
}

function bindTimeline(root: HTMLElement, video: HTMLVideoElement) {
  const progress = root.querySelector<HTMLElement>('[data-progress]')!;
  const clock = root.querySelector<HTMLElement>('[data-clock]')!;
  const update = () => {
    progress.style.transform = 'scaleX(' + (video.currentTime / video.duration || 0) + ')';
    clock.textContent = (video.paused ? 'Ⅱ' : '▶') + '  0:' + String(Math.floor(video.currentTime)).padStart(2, '0');
  };
  video.ontimeupdate = video.onpause = video.onplay = update;
}

export function videoPlayer(root: HTMLElement, status: HTMLElement, signal: AbortSignal) {
  const video = root.querySelector('video')!;
  bindTimeline(root, video);
  let loading: Promise<void> | undefined;
  let request = 0;
  video.onerror = () => { status.classList.remove('sr'); status.textContent = 'Video unavailable. Try a window command.'; };

  return async (action?: ReturnType<typeof runCommand>['media']) => {
    const id = ++request;
    if (!action) return video.pause();
    try {
      if (!video.src) {
        status.textContent = 'Loading video…';
        loading ??= loadClip(video, signal);
        await loading;
        if (signal.aborted || id !== request) return;
        status.textContent = 'Moonrise';
      }
      if (action === 'pause') return video.pause();
      if (action === 'forward' || action === 'back') {
        video.currentTime = Math.max(0, Math.min(video.duration || 12, video.currentTime + (action === 'forward' ? 3 : -3)));
        return;
      }
      if (action === 'restart') video.currentTime = 0;
      await video.play();
    } catch {
      loading = undefined;
      if (id === request && !signal.aborted) {
        status.classList.remove('sr');
        status.textContent = 'Video unavailable. Select “Play video” to retry.';
      }
    }
  };
}
