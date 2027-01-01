import { bindSpeech } from '@/src/lib/flynn-speech';
import type { Pond } from '@/src/lib/pond/pond';

import { ROWS, searchBar, type Finding } from './bar-search';

const SHOWN = ['find file invoice', '20% off 45', 'chrome left half', 'set a timer', 'chr'];

/** The bar on the first screen. It searches a few sample apps, files and commands, and says what each one does on a Mac. */
export function bindHero(section: HTMLElement, pond: Pond | undefined, signal: AbortSignal) {
  const form = section.querySelector('form')!, input = section.querySelector('input')!;
  const status = section.querySelector<HTMLElement>('[data-status]')!;
  const rows = [...section.querySelectorAll<HTMLButtonElement>('[data-row]')];
  let found: Finding[] = [], picked = 0;

  function pick(index: number) {
    picked = (index + found.length) % found.length;
    rows.forEach((row, i) => row.toggleAttribute('data-picked', i === picked));
  }

  function search(text: string) {
    found = searchBar(text).slice(0, ROWS);
    rows.forEach((row, i) => fill(row, found[i]));
    status.textContent = '';
    pick(0);
  }

  function run() {
    status.textContent = `On your Mac, this ${found[picked].does}`;
    pond?.splashAt(form, 0.5);
  }

  search(input.value);
  input.addEventListener('input', () => search(input.value), { signal });
  input.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    pick(picked + step);
  }, { signal });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    run();
  }, { signal });
  rows.forEach((row, i) => row.addEventListener('click', () => {
    pick(i);
    run();
  }, { signal }));
  bindSpeech(section, (text) => {
    input.value = text;
    search(text);
    run();
  }, signal);
  showSearches(section, input, search, signal);
}

function fill(row: HTMLElement, finding: Finding | undefined) {
  row.hidden = !finding;
  if (!finding) return;
  row.querySelector('use')!.setAttribute('href', `#glyph-${finding.glyph}`);
  row.querySelector('b')!.textContent = finding.name;
  row.querySelector('span')!.textContent = finding.kind;
}

/** Types a few searches once, so a visitor sees what the bar finds. Any input from the visitor stops it. */
function showSearches(section: HTMLElement, input: HTMLInputElement, search: (text: string) => void, signal: AbortSignal) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let index = 0, typed = 0, timer = window.setTimeout(type, 3200);
  const stop = () => clearTimeout(timer);

  function type() {
    const words = SHOWN[index];
    if (scrollY > innerHeight * 0.5) return;
    input.value = words.slice(0, ++typed);
    search(input.value);
    if (typed < words.length) return void (timer = window.setTimeout(type, 62));
    typed = 0;
    if (++index < SHOWN.length) timer = window.setTimeout(type, 2600);
  }

  section.addEventListener('focusin', (event) => {
    if (event.target !== input) return;
    stop();
    input.select();
  }, { signal });
  for (const name of ['pointerdown', 'keydown']) section.addEventListener(name, stop, { passive: true, signal });
  signal.addEventListener('abort', stop);
}
