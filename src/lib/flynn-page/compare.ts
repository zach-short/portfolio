import { bindSteps } from './steps';

/** On a phone the table has room for one other app, and the buttons choose it. */
export function bindCompare(section: HTMLElement, signal: AbortSignal) {
  const table = section.querySelector('table')!;
  bindSteps(section.querySelector<HTMLElement>('[data-steps]')!, (index) => { table.dataset.rival = String(index); }, { signal });
}
