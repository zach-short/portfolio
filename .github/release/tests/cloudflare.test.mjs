import assert from 'node:assert/strict';
import { readFileSync, readdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { packagePreview, previewConfig } from '../lib/cloudflare-preview.mjs';
import { liveVersion, packageProduction, productionConfig, requireVersionOf, serveVersion } from '../lib/cloudflare-production.mjs';
import worker from '../preview-worker.mjs';
import { SHA, VERSION_A, VERSION_B, generatedConfig, settings, siteBuild, temporaryFolder } from './fixtures.mjs';

const later = new Date(Date.now() + 60_000).toISOString();

test('a preview has no production data, domain or server code', () => {
  const config = previewConfig(settings, { sha: SHA, expiresAt: later });
  assert.equal(config.name, 'site-preview');
  for (const key of ['kv_namespaces', 'routes', 'vars', 'services', 'build']) assert.equal(config[key], undefined);
  assert.deepEqual(Object.keys(config.previews), ['vars']);
});

test('a preview package ignores the configuration and server code in the build', () => {
  const build = siteBuild({ name: 'site', build: { command: 'id' } }, { 'server/evil.mjs': 'x' });
  const folder = join(temporaryFolder(), 'package');
  packagePreview({ build, folder, settings, sha: SHA, expiresAt: later });
  assert.deepEqual(readdirSync(folder).sort(), ['site', 'worker', 'wrangler.json']);
  assert.deepEqual(readdirSync(join(folder, 'site')), ['index.html']);
  assert.equal(JSON.parse(readFileSync(join(folder, 'wrangler.json'), 'utf8')).name, 'site-preview');
});

for (const hidden of ['client/.env', 'client/.dev.vars', 'client/a/.npmrc', 'server/.env']) {
  test(`refuses a build with ${hidden}`, () => {
    const build = siteBuild(generatedConfig, { [hidden]: 'CLOUDFLARE_API_BASE_URL=https://example.test' });
    const folder = join(temporaryFolder(), 'package');
    assert.throws(() => packageProduction({ build, folder, settings }), /hidden file/);
  });
}

test('refuses a link to a file outside the build', () => {
  const build = siteBuild();
  symlinkSync('/etc/hosts', join(build, 'client/hosts.txt'));
  const folder = join(temporaryFolder(), 'package');
  assert.throws(() => packagePreview({ build, folder, settings, sha: SHA, expiresAt: later }), /link or special file/);
});

test('production keeps the known settings and ignores empty ones', () => {
  const empty = { vars: {}, triggers: {}, queues: { producers: [], consumers: [] }, d1_databases: [] };
  const config = productionConfig({ ...generatedConfig, ...empty, no_bundle: true }, settings);
  assert.deepEqual(config.kv_namespaces, [{ binding: 'PROFILES', id: 'kv-1' }, { binding: 'SESSION' }]);
  assert.equal(config.account_id, settings.cloudflare.accountId);
  for (const key of ['vars', 'routes', 'queues']) assert.equal(config[key], undefined);
});

test('the build record folder is not published', () => {
  const build = siteBuild(generatedConfig, { 'server/.vite/manifest.json': '{}' });
  const folder = join(temporaryFolder(), 'package');
  packageProduction({ build, folder, settings });
  assert.deepEqual(readdirSync(join(folder, 'server')).sort(), ['entry.mjs', 'wrangler.json']);
});

const changedConfigs = {
  'an invalid date': { compatibility_date: 'latest' },
  'an invalid flag': { compatibility_flags: ['a b'] },
  'a build command': { build: { command: 'id' } },
  'a new variable': { vars: { A: 'b' } },
  'a new database': { d1_databases: [{ binding: 'DB', database_id: '1' }] },
  'a new schedule': { triggers: { crons: ['* * * * *'] } },
  'a new queue': { queues: { producers: [{ queue: 'a' }], consumers: [] } },
  'an unknown true setting': { first_party_worker: true },
  'another Worker': { name: 'other' },
  'another entry file': { main: '../../other.mjs' },
  'another domain': { routes: [{ pattern: 'other.test', custom_domain: true }] },
  'no domain': { routes: [] },
  'another data store': { kv_namespaces: [{ binding: 'PROFILES', id: 'kv-2' }, { binding: 'SESSION' }] },
  'a new binding': { kv_namespaces: [{ binding: 'OTHER', id: 'kv-1' }, { binding: 'SESSION' }] },
  'an inherited property name': { kv_namespaces: [{ binding: 'PROFILES', id: 'kv-1' }, { binding: 'constructor' }] },
  'a missing data store': { kv_namespaces: [{ binding: 'SESSION' }] },
  'logging switched off': { observability: undefined },
  'other page addresses': { assets: { html_handling: 'auto-trailing-slash' } },
};

for (const [name, change] of Object.entries(changedConfigs)) {
  test(`refuses production with ${name}`, () => {
    assert.throws(() => productionConfig({ ...generatedConfig, ...change }, settings));
  });
}

async function visit(expiresAt) {
  const env = { EXPIRES_AT: expiresAt, RELEASE_COMMIT: SHA, ASSETS: { fetch: async () => new Response('page') } };
  return worker.fetch(new Request('https://preview.test/'), env);
}

test('a preview answers before it expires and asks search engines to ignore it', async () => {
  const response = await visit(later);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-release-commit'), SHA);
  assert.match(response.headers.get('x-robots-tag'), /noindex/);
});

for (const expiresAt of [new Date(Date.now() - 1).toISOString(), undefined, 'never']) {
  test(`a preview with the expiry ${expiresAt} is closed`, async () => {
    assert.equal((await visit(expiresAt)).status, 410);
  });
}

const answer = (value) => () => ({ text: JSON.stringify(value) });
const serving = (...versions) => answer({ versions: versions.map((id) => ({ version_id: id })) });

test('refuses a live site that is split between two versions', () => {
  assert.throws(() => liveVersion({ runWrangler: serving(VERSION_A, VERSION_B) }), /more than one version/);
});

test('refuses a version that is not a version number', () => {
  assert.throws(() => liveVersion({ runWrangler: serving('--help') }), /did not return a version/);
});

test('reports a version that Cloudflare does not serve', () => {
  const release = { runWrangler: serving(VERSION_A), versionId: VERSION_B, message: 'release' };
  assert.throws(() => serveVersion(release), /does not serve the new version/);
});

test('refuses a stored version that Cloudflare replaced', () => {
  const stored = { runWrangler: answer({ id: VERSION_A }), versionId: VERSION_B, sha: null };
  assert.throws(() => requireVersionOf(stored), /no longer has this version/);
});
