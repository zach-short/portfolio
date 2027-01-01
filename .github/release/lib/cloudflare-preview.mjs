import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { requireThat } from './refusal.mjs';
import { copySiteFiles } from './site-files.mjs';

const WORKER = new URL('../preview-worker.mjs', import.meta.url).pathname;

export function previewName(sha) {
  return `v-${sha.slice(0, 12)}`;
}

export function previewConfig(settings, { sha, expiresAt }) {
  const { cloudflare } = settings;
  return {
    name: cloudflare.previewWorker,
    account_id: cloudflare.accountId,
    main: 'worker/index.mjs',
    no_bundle: true,
    compatibility_date: cloudflare.compatibilityDate,
    workers_dev: false,
    preview_urls: true,
    assets: {
      directory: 'site',
      binding: 'ASSETS',
      html_handling: cloudflare.htmlHandling,
      not_found_handling: cloudflare.notFoundHandling,
      run_worker_first: true,
    },
    previews: { vars: { RELEASE_COMMIT: sha, EXPIRES_AT: expiresAt } },
  };
}

export function packagePreview({ build, folder, settings, sha, expiresAt }) {
  mkdirSync(join(folder, 'worker'), { recursive: true });
  copySiteFiles(join(build, 'client'), join(folder, 'site'));
  copyFileSync(WORKER, join(folder, 'worker/index.mjs'));
  writeFileSync(join(folder, 'wrangler.json'), JSON.stringify(previewConfig(settings, { sha, expiresAt }), null, 2));
}

export function publishPreview({ runWrangler, folder, sha }) {
  const { events } = runWrangler(folder, ['preview', '--name', previewName(sha), '--ignore-base-config', '--json']);
  const links = events.find(({ type }) => type === 'preview')?.preview_urls ?? [];
  const url = links.find((link) => new URL(link).hostname.endsWith('.workers.dev'));
  requireThat(url, 'Cloudflare did not return a preview link.');
  return url;
}

export function removePreview({ runWrangler, folder, settings, sha }) {
  const { previewWorker } = settings.cloudflare;
  const args = ['preview', 'delete', '--name', previewName(sha), '--worker-name', previewWorker, '--skip-confirmation'];
  try {
    runWrangler(folder, args);
  } catch (error) {
    if (!/not found/i.test(error.message)) throw error;
  }
}
