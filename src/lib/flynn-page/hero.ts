import { bindSpeech } from '@/src/lib/flynn-speech';
import type { Pond } from '@/src/lib/pond/pond';

import { iconOf } from './app-icons';
import { ROWS, searchBar, type Finding } from './bar-search';

/** What the bar shows before a visitor uses it. Spoken words arrive one by one, typed ones letter by letter. */
const SHOWN = [{ words: 'Notes right half', spoken: true }, { words: 'switch to AirPods', spoken: true }, { words: 'find file invoice', spoken: false }];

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
    status.textContent = found[picked].does;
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
  keepAboveKeyboard(form, input, signal);
  showSearches(section, input, search, signal);
}

/** The keyboard of a phone would cover the results, so the bar moves to the top when the keyboard opens. */
function keepAboveKeyboard(form: HTMLElement, input: HTMLElement, signal: AbortSignal) {
  window.visualViewport?.addEventListener('resize', () => {
    if (document.activeElement !== input || visualViewport!.height > innerHeight * 0.8) return;
    form.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, { signal });
}

function fill(row: HTMLElement, finding: Finding | undefined) {
  row.hidden = !finding;
  if (!finding) return;
  const icon = iconOf(finding.name), picture = row.querySelector('img')!;
  picture.hidden = !icon;
  if (icon) picture.src = icon;
  row.querySelector('svg')!.toggleAttribute('hidden', Boolean(icon));
  row.querySelector('use')!.setAttribute('href', `#glyph-${finding.glyph}`);
  row.querySelector('b')!.textContent = finding.name;
  row.querySelector('span')!.textContent = finding.kind;
}

/** Says and types a few commands once. Any input from the visitor stops it. */
function showSearches(section: HTMLElement, input: HTMLInputElement, search: (text: string) => void, signal: AbortSignal) {
  const form = input.form!;
  let index = 0, shown = 0, timer = 0;
  const stop = () => {
    clearTimeout(timer);
    form.removeAttribute('data-hearing');
  };

  function next() {
    const { words, spoken } = SHOWN[index], parts = spoken ? words.split(/(?= )/) : [...words];
    if (scrollY > innerHeight * 0.5) return;
    form.toggleAttribute('data-hearing', spoken);
    input.value = parts.slice(0, ++shown).join('');
    search(input.value);
    if (shown < parts.length) return void (timer = window.setTimeout(next, spoken ? 240 : 62));
    shown = 0;
    if (++index < SHOWN.length) timer = window.setTimeout(next, 2800);
  }

  section.addEventListener('focusin', (event) => {
    if (event.target !== input) return;
    stop();
    input.select();
  }, { signal });
  for (const name of ['pointerdown', 'keydown']) section.addEventListener(name, stop, { passive: true, signal });
  signal.addEventListener('abort', stop);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = window.setTimeout(next, 3200);
}
