import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { packagePreview } from '../lib/cloudflare-preview.mjs';
import { packageProduction } from '../lib/cloudflare-production.mjs';
import { requireHealthy } from '../lib/health.mjs';
import { wranglerRunner } from '../lib/wrangler.mjs';

const WRANGLER = new URL('../node_modules/.bin/wrangler', import.meta.url).pathname;
const settings = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const { RELEASE_BUILD: build, RELEASE_SHA: sha, RELEASE_PAGE: page } = process.env;
const root = mkdtempSync(join(tmpdir(), 'rehearsal-'));

function startPreview(folder, { port, expiresAt }) {
  const variables = ['--var', `RELEASE_COMMIT:${sha}`, '--var', `EXPIRES_AT:${expiresAt}`];
  const args = ['dev', '--config', join(folder, 'wrangler.json'), '--port', String(port), '--ip', '127.0.0.1', ...variables];
  const environment = { PATH: process.env.PATH, HOME: root, CI: 'true', WRANGLER_SEND_METRICS: 'false' };
  const child = spawn(WRANGLER, args, { cwd: folder, env: environment, stdio: 'inherit', detached: true });
  return { url: `http://127.0.0.1:${port}`, stop: () => process.kill(-child.pid) };
}

async function checkOpenPreview(folder) {
  const preview = startPreview(folder, { port: 8791, expiresAt: new Date(Date.now() + 600_000).toISOString() });
  try {
    await requireHealthy(preview.url, ({ headers }) => headers.get('x-release-commit') === sha);
    const shown = await fetch(`${preview.url}${page}`);
    assert.equal(shown.status, 200, `${page} did not open`);
    assert.match(shown.headers.get('x-robots-tag'), /noindex/);
    for (const path of ['/api/profile', '/p/abcdefgh', '/no-such-page']) {
      assert.equal((await fetch(`${preview.url}${path}`)).status, 404, `${path} must not work in a preview`);
    }
  } finally {
    preview.stop();
  }
}

async function checkExpiredPreview(folder) {
  const preview = startPreview(folder, { port: 8792, expiresAt: new Date(Date.now() - 1000).toISOString() });
  const closed = async () => (await fetch(preview.url).catch(() => null))?.status;
  try {
    for (let attempt = 0; attempt < 20 && (await closed()) === undefined; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    assert.equal(await closed(), 410);
  } finally {
    preview.stop();
  }
}

function checkProduction() {
  const folder = join(root, 'production');
  packageProduction({ build, folder, settings });
  const { accountId } = settings.cloudflare;
  const { text } = wranglerRunner({ token: 'rehearsal', accountId })(folder, ['versions', 'upload', '--dry-run']);
  assert.match(text, /dry-run: exiting now/);
  console.log(readFileSync(join(folder, 'wrangler.json'), 'utf8'));
}

assert.ok(existsSync(join(build, 'client')), 'The build has no site.');
const previewFolder = join(root, 'preview');
packagePreview({ build, folder: previewFolder, settings, sha, expiresAt: new Date(Date.now() + 600_000).toISOString() });
await checkOpenPreview(previewFolder);
await checkExpiredPreview(previewFolder);
checkProduction();
