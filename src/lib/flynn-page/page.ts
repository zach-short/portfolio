import { fetchRelease, showRelease } from '@/src/lib/flynn-download';
import { createPond, type Pond } from '@/src/lib/pond/pond';

import { bindAgents } from './agents';
import { bindCompare } from './compare';
import { bindHero } from './hero';
import { bindKeyboard } from './keyboard';
import { bindPhrases } from './phrases';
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
  bindKeyboard(scene('keyboard'), pond, signal);
  bindPhrases(scene('phrases'), signal);
  bindSwap(scene('dictation'), '[data-draft]', pond, signal);
  bindAgents(scene('agents'), pond, signal);
  bindCompare(scene('compare'), signal);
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
