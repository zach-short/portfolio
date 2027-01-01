import assert from 'node:assert/strict';
import { test } from 'node:test';

import { runScript, startCloudflareApi, uploadMetadata, uploadedFiles } from './cloudflare-api.mjs';
import { SHA, VERSION_A, VERSION_B } from './fixtures.mjs';

const SCRIPT = new URL('./publish-script.mjs', import.meta.url).pathname;

async function publish(release, state) {
  const api = await startCloudflareApi(state);
  try {
    return { result: await runScript(SCRIPT, { TEST_API: api.url, TEST_RELEASE: release }), requests: api.requests };
  } finally {
    api.close();
  }
}

test('wrangler sends a preview with no production data and can remove it', async () => {
  const { result, requests } = await publish('preview', {});
  assert.equal(result.url, 'https://v-site-preview.test.workers.dev');
  const upload = requests.find(({ url }) => url.includes('/previews/p1/deployments') && !url.endsWith('latest'));
  const bindings = uploadMetadata(upload).env;
  assert.deepEqual(Object.keys(bindings).sort(), ['ASSETS', 'EXPIRES_AT', 'RELEASE_COMMIT']);
  assert.deepEqual(uploadedFiles(upload), ['index.mjs']);
  assert.equal(requests.some(({ url }) => /\/scripts\/site\/|\/workers\/site(?:\/|$)/.test(url)), false);
  assert.match(requests.find(({ method }) => method === 'DELETE').url, new RegExp(`site-preview/previews/v-${SHA.slice(0, 12)}`));
});

test('wrangler uploads a production version and serves it without a change to domains', async () => {
  const state = { live: VERSION_A, uploaded: VERSION_B };
  const { result, requests } = await publish('production', state);
  assert.equal(result.versionId, VERSION_B);
  assert.equal(state.live, VERSION_B);
  const upload = requests.find(({ method, url }) => method === 'POST' && url.includes('/scripts/site/versions'));
  assert.equal(uploadMetadata(upload).annotations['workers/tag'], SHA.slice(0, 12));
  assert.equal(requests.some(({ method, url }) => method !== 'GET' && /domains|routes|triggers|schedules/.test(url)), false);
});

test('wrangler rolls back without a change to the logging setting', async () => {
  const state = { live: VERSION_B, uploaded: VERSION_B };
  const { requests } = await publish('rollback', state);
  assert.equal(state.live, VERSION_A);
  const changed = requests.filter(({ method }) => method === 'PATCH').map(({ body }) => JSON.parse(body));
  assert.deepEqual(changed, [{ observability: { enabled: true } }]);
});
