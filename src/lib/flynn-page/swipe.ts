const SHORTEST = 40;

/** Calls `turn` with 1 for a swipe to the left and -1 for one to the right. The page keeps its own vertical scroll. */
export function bindSwipe(surface: HTMLElement, turn: (way: 1 | -1) => void, signal: AbortSignal) {
  let start: PointerEvent | undefined;
  surface.addEventListener('pointerdown', (event) => {
    start = event.pointerType === 'touch' && event.isPrimary ? event : undefined;
  }, { signal });
  // The browser cancels the pointer when the finger scrolls the page.
  surface.addEventListener('pointercancel', () => { start = undefined; }, { signal });
  surface.addEventListener('pointerup', (event) => {
    if (!start || event.pointerId !== start.pointerId) return;
    const x = event.clientX - start.clientX, y = event.clientY - start.clientY;
    start = undefined;
    if (Math.abs(x) > SHORTEST && Math.abs(x) > Math.abs(y) * 1.5) turn(x < 0 ? 1 : -1);
  }, { signal });
}
