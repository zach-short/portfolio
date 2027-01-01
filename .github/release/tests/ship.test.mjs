import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { SHA, temporaryFolder } from './fixtures.mjs';

const SHIP = new URL('../../../scripts/ship', import.meta.url).pathname;
const RUN = 'https://github.com/zach-short/portfolio/actions/runs/123';

const fakeGh = (dispatch) => `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "$GH_LOG"
case "$*" in
  'workflow run'*) ${dispatch} ;;
  *'/statuses'*) echo 'https://v-preview.test.workers.dev' ;;
  *'/deployments?'*) printf '9\\t${SHA}\\n' ;;
  *'--method PUT'*) cat >> "$GH_LOG" ;;
esac
`;

function ship(args, dispatch = `echo 'Created ${RUN}'`) {
  const folder = temporaryFolder();
  const log = join(folder, 'log');
  writeFileSync(join(folder, 'gh'), fakeGh(dispatch));
  chmodSync(join(folder, 'gh'), 0o755);
  const env = { PATH: `${folder}:${process.env.PATH}`, GH_LOG: log };
  const { status, stdout, stderr } = spawnSync(SHIP, args, { encoding: 'utf8', env, cwd: folder });
  return { status, stdout, stderr, calls: existsSync(log) ? readFileSync(log, 'utf8') : '' };
}

test('a preview prints its link and full commit', () => {
  const { stdout, calls } = ship(['portfolio', 'claude/page']);
  assert.match(stdout, /Preview: https:\/\/v-preview\.test\.workers\.dev/);
  assert.match(stdout, new RegExp(`Commit: {2}${SHA}`));
  assert.match(calls, /--ref main --raw-field action=preview --raw-field version=claude\/page/);
});

test('publish asks for approval and does not approve', () => {
  const { stdout, calls } = ship(['portfolio', 'publish', SHA]);
  assert.match(stdout, new RegExp(`Check and approve: ${RUN}`));
  assert.match(calls, new RegExp(`action=production --raw-field version=${SHA}`));
  assert.doesNotMatch(calls, /pending_deployments|approve/);
});

test('rollback can leave out the commit', () => {
  assert.match(ship(['emoney', 'rollback']).calls, /--repo zach-short\/emoney .*action=rollback --raw-field version=\n/);
});

test('a missing run link gives the workflow page', () => {
  assert.match(ship(['farm', 'rollback'], 'true').stdout, /S\.H\.O\.R\.T\.-Farms\/actions\/workflows\/release\.yml/);
});

test('a refused start is an error', () => {
  const { status, stderr } = ship(['portfolio', 'publish', SHA], "echo 'HTTP 403' >&2; exit 1");
  assert.notEqual(status, 0);
  assert.match(stderr, /HTTP 403/);
});

for (const args of [['unknown'], ['portfolio', 'publish'], ['portfolio', 'publish', 'main'], ['portfolio', 'rollback', 'main']]) {
  test(`ship ${args.join(' ')} starts nothing`, () => {
    const { status, calls } = ship(args);
    assert.notEqual(status, 0);
    assert.equal(calls, '');
  });
}

test('setup limits both environments to main and production to one reviewer', () => {
  const { calls } = ship(['portfolio', 'setup']);
  assert.match(calls, /environments\/production --input/);
  assert.match(calls, /"reviewers": \[\{"type": "User", "id": 142799236\}\]/);
  assert.equal(calls.match(/"custom_branch_policies": true/g).length, 2);
  assert.equal(calls.match(/deployment-branch-policies --raw-field name=main --raw-field type=branch/g).length, 2);
});
