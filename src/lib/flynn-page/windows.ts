import type { Pond } from '@/src/lib/pond/pond';

import { bindSteps } from './steps';

export function bindWindows(section: HTMLElement, pond: Pond | undefined, signal: AbortSignal) {
  const desk = section.querySelector<HTMLElement>('[data-desk]')!;
  const windows = [...desk.querySelectorAll<HTMLElement>('[data-pane]')];
  const captions = [...section.querySelectorAll<HTMLElement>('[data-caption]')];
  let ends = 0;
  bindSteps(section.querySelector<HTMLElement>('[data-steps]')!, (index) => {
    desk.dataset.step = String(index);
    captions.forEach((caption, i) => caption.toggleAttribute('data-off', i !== index));
    const front = getComputedStyle(desk).getPropertyValue('--front').trim();
    windows.forEach((one) => { one.dataset.pane = one.dataset.app === front ? '1' : '0'; });
    windows.forEach((one) => pond?.splashAt(one, 0.7));
    followMove(pond, desk);
  }, { every: 3000, signal });

  /** With less motion the pond draws on request, so it needs a picture after the windows settle. */
  function followMove(water: Pond | undefined, element: HTMLElement) {
    clearTimeout(ends);
    if (!water || !matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ends = window.setTimeout(() => element.isConnected && water.redraw(), 30);
  }
  signal.addEventListener('abort', () => clearTimeout(ends));
}
