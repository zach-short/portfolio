export interface StepsOptions {
  /** How long each step shows before the next one starts by itself. Each step shows once. */
  every?: number;
  signal: AbortSignal;
}

/** A row of buttons, one of them pressed. It plays through once when it comes into view, until someone picks a step. */
export function bindSteps(row: HTMLElement, show: (index: number, byHand: boolean) => void, { every, signal }: StepsOptions) {
  const buttons = [...row.querySelectorAll<HTMLButtonElement>('button')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = 0, timer = 0, playing = Boolean(every) && !calm;

  function pick(index: number, byHand: boolean) {
    current = index;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    const { offsetLeft, offsetWidth } = buttons[index];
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

  buttons.forEach((button, index) => button.addEventListener('click', () => {
    playing = false;
    clearTimeout(timer);
    pick(index, true);
  }, { signal }));

  const observer = new IntersectionObserver(([entry]) => {
    clearTimeout(timer);
    if (entry.isIntersecting) next();
  }, { rootMargin: '-25% 0px -5% 0px' });
  observer.observe(row);
  signal.addEventListener('abort', () => {
    observer.disconnect();
    clearTimeout(timer);
  });
}
