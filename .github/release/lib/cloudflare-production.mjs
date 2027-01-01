import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { requireThat } from './refusal.mjs';
import { copySiteFiles } from './site-files.mjs';

const CHECKED_SETTINGS = [
  'name',
  'main',
  'routes',
  'compatibility_date',
  'compatibility_flags',
  'observability',
  'assets',
  'kv_namespaces',
];
const BUILD_ONLY_SETTINGS = [
  'configPath',
  'userConfigPath',
  'topLevelName',
  'definedEnvironments',
  'jsx_factory',
  'jsx_fragment',
  'rules',
  'python_modules',
  'previews',
  'dev',
  'no_bundle',
];
const KNOWN_SETTINGS = new Set([...CHECKED_SETTINGS, ...BUILD_ONLY_SETTINGS]);
const VERSION_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function versionTag(sha) {
  return sha.slice(0, 12);
}

export function productionConfig(generated, settings) {
  const { cloudflare } = settings;
  requireThat(generated.name === cloudflare.productionWorker, 'The build names a different Worker.');
  requireThat(generated.main === 'entry.mjs', 'The build has a different entry file.');
  requireNoOtherSettings(generated);
  requireSameDomains(generated.routes ?? [], cloudflare.customDomains);
  return {
    name: cloudflare.productionWorker,
    account_id: cloudflare.accountId,
    main: 'server/entry.mjs',
    no_bundle: true,
    rules: [{ type: 'ESModule', globs: ['**/*.js', '**/*.mjs'] }],
    compatibility_date: requireDate(generated.compatibility_date),
    compatibility_flags: requireFlags(generated.compatibility_flags ?? []),
    observability: requireObservability(generated.observability, cloudflare.observability),
    assets: productionAssets(generated.assets, cloudflare),
    kv_namespaces: productionNamespaces(generated.kv_namespaces ?? [], cloudflare.kvNamespaces),
  };
}

function requireNoOtherSettings(generated) {
  const added = Object.keys(generated).find((key) => !KNOWN_SETTINGS.has(key) && !isEmpty(generated[key]));
  requireThat(!added, `The build adds the Worker setting ${added}. Publish this change by hand.`);
}

function isEmpty(value) {
  if (value === null || value === undefined) return true;
  return typeof value === 'object' && Object.values(value).every(isEmpty);
}

function requireSameDomains(routes, customDomains) {
  const domains = routes.map(({ pattern, custom_domain: custom }) => (custom ? pattern : null)).sort();
  const same = JSON.stringify(domains) === JSON.stringify([...customDomains].sort());
  requireThat(same, 'The build changes the domains. Change domains by hand.');
}

function requireDate(date) {
  requireThat(/^\d{4}-\d{2}-\d{2}$/.test(date ?? ''), 'The build has no compatibility date.');
  return date;
}

function requireObservability(generated, expected) {
  requireThat((generated?.enabled === true) === expected, 'The build changes the logging setting. Change it by hand.');
  return { enabled: expected };
}

function requireFlags(flags) {
  requireThat(flags.every((flag) => /^[a-z0-9_]+$/.test(flag)), 'The build has an invalid compatibility flag.');
  return flags;
}

function productionAssets(assets, cloudflare) {
  requireThat(assets?.html_handling === cloudflare.htmlHandling, 'The build changes how page addresses work.');
  return {
    directory: 'client',
    binding: 'ASSETS',
    html_handling: assets.html_handling,
    ...(assets.not_found_handling ? { not_found_handling: assets.not_found_handling } : {}),
  };
}

function productionNamespaces(namespaces, known) {
  requireThat(namespaces.length === Object.keys(known).length, 'The build adds or removes a stored data binding.');
  return namespaces.map(({ binding, id }) => {
    const expected = Object.hasOwn(known, binding) && (known[binding] ?? undefined) === id;
    requireThat(expected, 'The build changes the stored data bindings. Change bindings by hand.');
    return id ? { binding, id } : { binding };
  });
}

export function packageProduction({ build, folder, settings }) {
  mkdirSync(folder, { recursive: true });
  const generated = JSON.parse(readFileSync(join(build, 'server/wrangler.json'), 'utf8'));
  copySiteFiles(join(build, 'client'), join(folder, 'client'));
  copySiteFiles(join(build, 'server'), join(folder, 'server'));
  writeFileSync(join(folder, 'wrangler.json'), JSON.stringify(productionConfig(generated, settings), null, 2));
}

export function packageWorkerName({ folder, settings }) {
  const { productionWorker, accountId, observability } = settings.cloudflare;
  const config = { name: productionWorker, account_id: accountId, observability: { enabled: observability } };
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'wrangler.json'), JSON.stringify(config));
}

export function liveVersion({ runWrangler, folder }) {
  const { versions } = JSON.parse(runWrangler(folder, ['deployments', 'status', '--json']).text);
  requireThat(versions?.length === 1, 'Production serves more than one version. Finish that release first.');
  return requireVersionId(versions[0].version_id);
}

function requireVersionId(id) {
  requireThat(VERSION_ID.test(id ?? ''), 'Cloudflare did not return a version.');
  return id;
}

export function uploadVersion({ runWrangler, folder, sha, runUrl }) {
  const args = ['versions', 'upload', '--tag', versionTag(sha), '--message', runUrl];
  const { events } = runWrangler(folder, args);
  return requireVersionId(events.find(({ type }) => type === 'version-upload')?.version_id);
}

export function serveVersion({ runWrangler, folder, versionId, message }) {
  runWrangler(folder, ['versions', 'deploy', `${requireVersionId(versionId)}@100%`, '--yes', '--message', message]);
  requireThat(liveVersion({ runWrangler, folder }) === versionId, 'Cloudflare does not serve the new version.');
}

export function requireVersionOf({ runWrangler, folder, versionId, sha }) {
  const version = JSON.parse(runWrangler(folder, ['versions', 'view', requireVersionId(versionId), '--json']).text);
  const tag = version.annotations?.['workers/tag'];
  requireThat(version.id === versionId, 'Cloudflare no longer has this version.');
  requireThat(sha === null || tag === versionTag(sha), 'The stored version belongs to another commit.');
}
