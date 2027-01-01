import type { Pond } from '@/src/lib/pond/pond';

import { bindSteps } from './steps';

/** Coding sessions: each question lights the sessions that answer it. */
export function bindAgents(section: HTMLElement, pond: Pond | undefined, signal: AbortSignal) {
  const sessions = [...section.querySelectorAll<HTMLElement>('[data-state]')];
  const steps = section.querySelector<HTMLElement>('[data-steps]')!;
  const wanted = [...steps.querySelectorAll('button')].map((button) => button.dataset.wanted);
  bindSteps(steps, (index) => {
    sessions.forEach((one) => one.toggleAttribute('data-off', one.dataset.state !== wanted[index]));
    const answer = sessions.find((one) => one.dataset.state === wanted[index]);
    if (answer) pond?.splashAt(answer, 0.6);
  }, { every: 3000, signal });
}
