import type { Pond } from '@/src/lib/pond/pond';

import { bindSteps } from './steps';

/** Lights the keys of each shortcut, and any key that the visitor presses. */
export function bindKeyboard(section: HTMLElement, pond: Pond | undefined, signal: AbortSignal) {
  const key = (code: string) => section.querySelector<HTMLElement>(`[data-key="${CSS.escape(code)}"]`);
  const row = section.querySelector<HTMLElement>('[data-steps]')!;
  const shortcuts = [...row.querySelectorAll('button')].map((button) => button.dataset.keys!.split(' '));
  const captions = [...section.querySelectorAll<HTMLElement>('[data-caption]')];
  let held = shortcuts[0];
  bindSteps(row, (index) => {
    held = shortcuts[index];
    captions.forEach((caption, i) => caption.toggleAttribute('data-off', i !== index));
    section.querySelectorAll('.is-down').forEach((one) => one.classList.remove('is-down'));
    held.forEach((code) => key(code)?.classList.add('is-down'));
    const last = key(held[held.length - 1]);
    if (last) pond?.splashAt(last, 0.8);
  }, { every: 3200, signal });
  window.addEventListener('keydown', ({ code }) => key(code)?.classList.add('is-down'), { signal });
  window.addEventListener('keyup', ({ code }) => {
    if (!held.includes(code)) key(code)?.classList.remove('is-down');
  }, { signal });
}
