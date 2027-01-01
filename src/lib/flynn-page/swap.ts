import type { Pond } from '@/src/lib/pond/pond';

import { bindSteps } from './steps';

const NOTES = ['[data-caption]', '[data-source]'];

/** Shows the picture and the caption of the pressed step, and moves the water where it changed. */
export function bindSwap(section: HTMLElement, pictures: string, pond: Pond | undefined, signal: AbortSignal, every = 3000) {
  const groups = [pictures, ...NOTES].map((selector) => [...section.querySelectorAll<HTMLElement>(selector)]);
  bindSteps(section.querySelector<HTMLElement>('[data-steps]')!, (index) => {
    for (const group of groups) group.forEach((one, i) => one.toggleAttribute('data-off', i !== index));
    const shown = groups[0][index];
    pond?.splashAt(shown.querySelector('mark') ?? shown, 0.9);
  }, { every, signal });
}
