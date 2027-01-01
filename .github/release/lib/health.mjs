import { requireThat } from './refusal.mjs';

const second = 1000;

export async function requireHealthy(url, isExpected, { attempts = 20, pause = defaultPause, fetch = globalThis.fetch } = {}) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const response = await fetch(url, { redirect: 'follow', cache: 'no-store' }).catch(() => null);
    if (response?.ok && isExpected(response)) return;
    await pause();
  }
  requireThat(false, `${url} did not answer as expected.`);
}

const defaultPause = () => new Promise((resolve) => setTimeout(resolve, 3 * second));
