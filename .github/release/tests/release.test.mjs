import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';

import { publishPreviewRelease, publishProductionRelease, publishRollback, resolveRelease } from '../lib/actions.mjs';
import { cleanUp } from '../lib/cleanup.mjs';
import {
  MAIN,
  OLDER,
  SHA,
  VERSION_A,
  VERSION_B,
  fakeGitHub,
  fakeWrangler,
  ownerApproval,
  ownerRun,
  previewRun,
  protectedEnvironments,
  reviewedCommit,
  settings,
  siteBuild,
  temporaryFolder,
} from './fixtures.mjs';

const runUrl = ownerRun().url;
const healthy = { attempts: 1, pause: async () => {}, fetch: async () => new Response('ok', { headers: { 'x-release-commit': SHA } }) };
const broken = { ...healthy, fetch: async () => new Response('no', { status: 500 }) };
const saved = { 'POST /deployments': { id: 1 }, 'POST /deployments/*': {} };

function context({ run, routes, wrangler = fakeWrangler(), ...rest }) {
  const fake = fakeGitHub({ ...saved, ...routes });
  return {
    fake,
    wrangler,
    value: {
      settings,
      github: fake.github,
      run: ownerRun(run),
      runUrl,
      runWrangler: wrangler.runWrangler,
      folder: join(temporaryFolder(), 'package'),
      build: siteBuild(),
      health: healthy,
      ...rest,
    },
  };
}

test('a preview publishes only the preview Worker and records the commit', async () => {
  const { value, fake, wrangler } = context({ routes: protectedEnvironments, sha: SHA, source: 'branch page' });
  const { outputs, summary } = await publishPreviewRelease(value);
  assert.equal(outputs.url, 'https://v.site.workers.dev');
  assert.match(summary, new RegExp(SHA));
  assert.deepEqual(wrangler.state.commands, [`preview --name v-${SHA.slice(0, 12)} --ignore-base-config --json`]);
  assert.equal(fake.writes()[0].body.payload.sha, SHA);
  assert.equal(fake.writes()[0].body.production_environment, false);
});

test('a preview stops before the build when the environment is open to other branches', async () => {
  const routes = { ...protectedEnvironments, 'GET /environments/preview/deployment-branch-policies': { branch_policies: [] } };
  await assert.rejects(resolveRelease(context({ routes, run: { action: 'preview' } }).value), /must allow only the main branch/);
});

const production = { action: 'production', version: SHA };
const approvedCommit = { ...reviewedCommit, 'GET /actions/runs/900/approvals': ownerApproval };
const expected = { sha: SHA, artifactId: '77' };

test('production needs the full commit', async () => {
  for (const version of ['', 'main', SHA.slice(0, 12), '12']) {
    const { value } = context({ routes: reviewedCommit, run: { action: 'production', version } });
    await assert.rejects(resolveRelease(value), /full commit/);
  }
});

test('production refuses a commit that is not merged', async () => {
  const routes = {
    ...reviewedCommit,
    'GET /branches*': [{ name: 'page', commit: { sha: SHA } }],
    [`GET /compare/main...${SHA}`]: { status: 'ahead' },
  };
  await assert.rejects(resolveRelease(context({ routes, run: production }).value), /Merge this version/);
});

test('production shows the exact commit before approval', async () => {
  const { outputs, summary } = await resolveRelease(context({ routes: reviewedCommit, run: production }).value);
  assert.deepEqual(outputs, { sha: SHA, preview_run_id: 500, artifact_id: '77' });
  assert.match(summary, new RegExp(SHA));
  assert.match(summary, /Nothing changes until owner approves/);
});

test('production publishes the approved build and records both versions', async () => {
  const { value, fake, wrangler } = context({ routes: approvedCommit, run: production, expected });
  await publishProductionRelease(value);
  assert.equal(wrangler.state.live, VERSION_B);
  const { payload } = fake.writes()[0].body;
  assert.deepEqual(payload, { run_id: 900, version_id: VERSION_B, previous_version_id: VERSION_A, sha: SHA });
});

test('production records the release even when the site does not answer', async () => {
  const { value, fake } = context({ routes: approvedCommit, run: production, expected, health: broken });
  await assert.rejects(publishProductionRelease(value), /did not answer/);
  assert.equal(fake.writes()[0].body.payload.version_id, VERSION_B);
});

const unsafeProduction = {
  'no approval': { routes: { ...approvedCommit, 'GET /actions/runs/900/approvals': [] } },
  'a second attempt': { run: { ...production, attempt: '2' } },
  'a branch workflow': { run: { ...production, ref: 'refs/heads/page' } },
  'a different commit': { expected: { ...expected, sha: MAIN } },
  'a different build': { expected: { ...expected, artifactId: '78' } },
  'a removed reviewer': { routes: { ...approvedCommit, 'GET /environments/production': undefined } },
};

for (const [name, change] of Object.entries(unsafeProduction)) {
  test(`production changes nothing with ${name}`, async () => {
    const { value, fake, wrangler } = context({ routes: approvedCommit, run: production, expected, ...change });
    await assert.rejects(publishProductionRelease(value));
    assert.deepEqual(wrangler.state.commands, []);
    assert.deepEqual(fake.writes(), []);
  });
}

function record(id, payload) {
  return { id, creator: { login: 'github-actions[bot]' }, payload };
}

const records = [
  record(3, { sha: SHA, run_id: 801, version_id: VERSION_A, previous_version_id: VERSION_B }),
  record(2, { sha: OLDER, run_id: 800, version_id: VERSION_B, previous_version_id: null }),
];

const rollbackRoutes = {
  ...protectedEnvironments,
  [`GET /compare/main...${MAIN}`]: { status: 'identical' },
  'GET /deployments?environment=release-production*': records,
  'GET /actions/runs/800': previewRun({ id: 800 }),
  'GET /actions/runs/801': previewRun({ id: 801, conclusion: 'failure' }),
  'GET /actions/runs/900/approvals': ownerApproval,
};
const tags = { [VERSION_B]: OLDER.slice(0, 12) };
const rollbackExpected = { target: VERSION_B, live: VERSION_A };

function rollback(change = {}) {
  return context({
    routes: rollbackRoutes,
    run: { action: 'rollback' },
    wrangler: fakeWrangler({ tags }),
    expected: rollbackExpected,
    ...change,
  });
}

for (const version of ['', 'previous', OLDER]) {
  test(`rollback to ${version || 'nothing entered'} restores the earlier version`, async () => {
    const { value, wrangler } = rollback({ run: { action: 'rollback', version } });
    assert.equal((await resolveRelease(value)).outputs.target, VERSION_B);
    await publishRollback(value);
    assert.equal(wrangler.state.live, VERSION_B);
  });
}

const unsafeRollbacks = {
  'no approval': { routes: { ...rollbackRoutes, 'GET /actions/runs/900/approvals': [] } },
  'a target that changed after approval': { expected: { ...rollbackExpected, target: VERSION_A }, message: /approved version changed/ },
  'a version somebody changed by hand': { wrangler: fakeWrangler({ tags, live: '33333333-3333-4333-8333-333333333333' }) },
  'a stored version of another commit': { wrangler: fakeWrangler({ tags: { [VERSION_B]: 'other' } }) },
  'an unknown commit': { run: { action: 'rollback', version: 'e'.repeat(40) }, message: /did not publish that version/ },
  'the live commit': { run: { action: 'rollback', version: SHA }, message: /already live/ },
  'a branch name': { run: { action: 'rollback', version: 'main' }, message: /previous or a full commit/ },
  'no earlier release': { routes: { ...rollbackRoutes, 'GET /deployments?environment=release-production*': [] }, message: /has not published/ },
  'a record from another workflow': { routes: { ...rollbackRoutes, 'GET /actions/runs/801': previewRun({ path: 'other.yml' }) } },
  'a record by a person': {
    routes: { ...rollbackRoutes, 'GET /deployments?environment=release-production*': records.map((entry) => ({ ...entry, creator: { login: 'x' } })) },
  },
};

for (const [name, { message = /./, ...change }] of Object.entries(unsafeRollbacks)) {
  test(`rollback stops with ${name}`, async () => {
    const { value, fake, wrangler } = rollback(change);
    await assert.rejects(publishRollback(value), message);
    assert.equal(wrangler.state.commands.some((command) => command.startsWith('versions deploy')), false);
    assert.deepEqual(fake.writes(), []);
  });
}

const cleanupRun = { event: 'schedule', workflowRef: 'owner/site/.github/workflows/release-cleanup.yml@refs/heads/main' };
const past = new Date(Date.now() - 1000).toISOString();
const future = new Date(Date.now() + 100_000).toISOString();

test('cleanup removes only expired previews', async () => {
  const routes = {
    ...protectedEnvironments,
    'GET /deployments?environment=release-preview*': [
      record(1, { sha: SHA, expires_at: past }),
      record(2, { sha: MAIN, expires_at: past }),
      record(3, { sha: MAIN, expires_at: future }),
      record(4, { sha: OLDER, expires_at: past }),
    ],
    'GET /deployments/1/statuses*': [{ state: 'success' }],
    'GET /deployments/2/statuses*': [{ state: 'success' }],
    'GET /deployments/4/statuses*': [{ state: 'inactive' }],
  };
  const { value, wrangler } = context({ routes, run: cleanupRun });
  await cleanUp(value);
  assert.deepEqual(wrangler.state.commands, [
    `preview delete --name v-${SHA.slice(0, 12)} --worker-name site-preview --skip-confirmation`,
  ]);
});

test('cleanup does not run from another branch', async () => {
  const { value } = context({ routes: protectedEnvironments, run: { ...cleanupRun, ref: 'refs/heads/page' } });
  await assert.rejects(cleanUp(value));
});
