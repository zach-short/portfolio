/** The public address, and not the address bar, which can hold a section or a preview host. */
const PAGE_URL = 'https://www.zacharyshort.com/projects/flynn';

/** Flynn does not run on a phone, so its button passes the page on to the visitor's Mac. */
async function sendLink(label: HTMLElement) {
  try {
    if (navigator.share) return await navigator.share({ title: 'Flynn', url: PAGE_URL });
  } catch (error) {
    // The visitor closed the share sheet. Any other failure leaves the clipboard to try.
    if (error instanceof DOMException && error.name === 'AbortError') return;
  }
  label.textContent = await navigator.clipboard.writeText(PAGE_URL).then(() => 'Link copied', () => 'Open this page on your Mac');
}

export function bindSendLink(root: HTMLElement, signal: AbortSignal) {
  root.querySelectorAll<HTMLElement>('[data-send]').forEach((button) => {
    const label = button.querySelector<HTMLElement>('[data-send-label]')!;
    button.addEventListener('click', () => void sendLink(label), { signal });
  });
}
