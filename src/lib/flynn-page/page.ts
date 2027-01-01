import { fetchRelease, showRelease } from '@/src/lib/flynn-download';
import { createPond, type Pond } from '@/src/lib/pond/pond';

import { bindAgents } from './agents';
import { bindHero } from './hero';
import { bindPhrases } from './phrases';
import { bindSendLink } from './send-link';
import { bindSwap } from './swap';
import { bindWindows } from './windows';

async function fillDownloads(root: HTMLElement) {
  const places = [...root.querySelectorAll<HTMLElement>('[data-download]')];
  places.forEach((place) => showRelease(place, 'loading'));
  const release = await fetchRelease();
  places.forEach((place) => showRelease(place, release));
}

function bindWater(root: HTMLElement, pond: Pond, signal: AbortSignal) {
  let last = { x: 0, y: 0, time: 0 };
  root.addEventListener('pointermove', ({ clientX: x, clientY: y, pointerType, timeStamp: time }) => {
    if (pointerType !== 'mouse' || time - last.time < 130 || Math.hypot(x - last.x, y - last.y) < 44) return;
    last = { x, y, time };
    pond.splash(x, y, 0.3);
  }, { signal });
  root.addEventListener('pointerdown', ({ clientX, clientY, pointerType }) => {
    if (pointerType === 'mouse') pond.splash(clientX, clientY, 0.8);
  }, { signal });
}

/** Starts everything that moves on the Flynn page. The signal stops it when the visitor leaves. */
export function startFlynnPage(root: HTMLElement, signal: AbortSignal) {
  const scene = (name: string) => root.querySelector<HTMLElement>(`[data-scene="${name}"]`)!;
  const canvas = root.querySelector('canvas')!, pond = createPond(root, canvas);
  root.toggleAttribute('data-flat', !pond);
  bindHero(scene('hero'), pond, signal);
  bindSwap(scene('launcher'), '[data-search]', pond, signal);
  bindWindows(scene('windows'), pond, signal);
  bindPhrases(scene('phrases'), signal);
  bindSwap(scene('dictation'), '[data-draft]', pond, signal);
  bindAgents(scene('agents'), pond, signal);
  // A table takes longer to read than a picture, so this one waits for the visitor.
  bindSwap(scene('compare'), '[data-rival]', pond, signal, 0);
  bindSendLink(root, signal);
  void fillDownloads(root);
  if (!pond) return;
  pond.start(signal);
  bindWater(root, pond, signal);
  root.querySelector('[data-replay]')?.addEventListener('click', () => pond.replayEnding(), { signal });
  root.toggleAttribute('data-ready', true);
  canvas.addEventListener('webglcontextlost', () => {
    root.removeAttribute('data-ready');
    root.toggleAttribute('data-flat', true);
  }, { signal });
}
