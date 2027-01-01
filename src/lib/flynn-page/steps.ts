import { bindSwipe } from './swipe';

export interface StepsOptions {
  /** How long each step shows before the next one starts by itself. Each step shows once. */
  every?: number;
  signal: AbortSignal;
}

/**
 * A row of buttons, one of them pressed. It plays through once when it comes into view, until someone picks a step.
 * A swipe on the picture of the section, the element with `data-swipe`, goes to the next step or back.
 */
export function bindSteps(row: HTMLElement, show: (index: number, byHand: boolean) => void, { every, signal }: StepsOptions) {
  const buttons = [...row.querySelectorAll<HTMLButtonElement>('button')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = 0, timer = 0, playing = Boolean(every) && !calm;

  /** Puts the highlight behind the pressed button. */
  function moveThumb() {
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = buttons[current];
    if (!w) return;
    for (const [name, value] of Object.entries({ x, y, w, h })) row.style.setProperty(`--${name}`, `${value}px`);
    row.toggleAttribute('data-thumb', true);
  }

  function pick(index: number, byHand: boolean) {
    current = index;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    const { offsetLeft, offsetWidth } = buttons[index];
    moveThumb();
    row.scrollTo({ left: offsetLeft - (row.clientWidth - offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
    show(index, byHand);
  }

  function next() {
    if (!playing || current === buttons.length - 1) return;
    timer = window.setTimeout(() => {
      pick(current + 1, false);
      next();
    }, every);
  }

  function stop() {
    playing = false;
    clearTimeout(timer);
  }

  function pickByHand(index: number) {
    stop();
    if (buttons[index]) pick(index, true);
  }

  buttons.forEach((button, index) => button.addEventListener('click', () => pickByHand(index), { signal }));
  // Someone who drags the row wants to read it, so it must not move by itself.
  row.addEventListener('pointerdown', stop, { passive: true, signal });
  const picture = row.closest('[data-scene]')?.querySelector<HTMLElement>('[data-swipe]');
  if (picture) bindSwipe(picture, (way) => pickByHand(current + way), signal);

  const observer = new IntersectionObserver(([entry]) => {
    clearTimeout(timer);
    if (entry.isIntersecting) next();
  }, { rootMargin: '-25% 0px -5% 0px' });
  observer.observe(row);
  const resized = new ResizeObserver(moveThumb);
  resized.observe(row);
  signal.addEventListener('abort', () => {
    observer.disconnect();
    resized.disconnect();
    clearTimeout(timer);
  });
}
