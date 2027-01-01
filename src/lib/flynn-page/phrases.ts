/** Lights the phrase at the middle of the screen. A pointer or the focus picks another one. */
export function bindPhrases(section: HTMLElement, signal: AbortSignal) {
  const phrases = [...section.querySelectorAll<HTMLElement>('[data-phrase]')];
  let current: HTMLElement | undefined, queued = false;

  function light(phrase: HTMLElement | undefined) {
    if (!phrase || phrase === current) return;
    current?.classList.remove('is-lit');
    current?.removeAttribute('data-anchor');
    phrase.classList.add('is-lit');
    phrase.setAttribute('data-anchor', '');
    current = phrase;
  }

  function update() {
    queued = false;
    const middle = innerHeight * 0.5;
    light(phrases.find((phrase) => phrase.getBoundingClientRect().bottom > middle) ?? phrases[phrases.length - 1]);
  }

  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }, { passive: true, signal });
  section.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'mouse') light((event.target as HTMLElement).closest<HTMLElement>('[data-phrase]') ?? undefined);
  }, { signal });
  update();
}
