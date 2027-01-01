import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseVersion, resolveVersion } from '../lib/version.mjs';
import { OLDER, SHA, fakeGitHub, settings } from './fixtures.mjs';

test('reads every accepted form', () => {
  const link = 'https://github.com/owner/site';
  assert.deepEqual(parseVersion('', settings), { kind: 'branch', value: 'main' });
  assert.deepEqual(parseVersion(' claude/new-page ', settings), { kind: 'branch', value: 'claude/new-page' });
  assert.deepEqual(parseVersion('#12', settings), { kind: 'pull', value: 12 });
  assert.deepEqual(parseVersion('12', settings), { kind: 'pull', value: 12 });
  assert.deepEqual(parseVersion(SHA, settings), { kind: 'commit', value: SHA });
  assert.deepEqual(parseVersion(`${link}/pull/12/files`, settings), { kind: 'pull', value: 12 });
  assert.deepEqual(parseVersion(`${link}/tree/claude/new-page`, settings), { kind: 'branch', value: 'claude/new-page' });
  assert.deepEqual(parseVersion(`${link}/commit/${SHA}`, settings), { kind: 'commit', value: SHA });
});

const refused = [
  '--help',
  '../../secrets',
  'a..b',
  'name; curl example.test',
  '$(id)',
  'line\nbreak',
  'https://github.com/other/site/pull/1',
  'https://github.com/owner/site-two/pull/1',
  'https://example.test/owner/site/pull/1',
  'https://github.com/owner/site/settings',
];

for (const text of refused) {
  test(`refuses ${JSON.stringify(text)}`, () => assert.throws(() => parseVersion(text, settings)));
}

test('a branch becomes one commit', async () => {
  const { github } = fakeGitHub({ 'GET /git/ref/heads/claude/page': { ref: 'refs/heads/claude/page', object: { sha: SHA } } });
  assert.equal((await resolveVersion(github, settings, 'claude/page')).sha, SHA);
});

test('a missing branch is refused', async () => {
  await assert.rejects(resolveVersion(fakeGitHub({}).github, settings, 'missing'), /does not exist/);
});

function pull(overrides) {
  return { 'GET /pulls/4': { state: 'open', head: { sha: SHA, repo: { id: 1 } }, base: { repo: { id: 1 } }, ...overrides } };
}

test('a pull request becomes one commit', async () => {
  assert.equal((await resolveVersion(fakeGitHub(pull()).github, settings, '#4')).sha, SHA);
});

test('a pull request from a fork is refused', async () => {
  const fork = pull({ head: { sha: SHA, repo: { id: 2 } } });
  await assert.rejects(resolveVersion(fakeGitHub(fork).github, settings, '4'), /fork/);
});

test('a pull request from a deleted fork is refused', async () => {
  await assert.rejects(resolveVersion(fakeGitHub(pull({ head: { sha: SHA, repo: null } })).github, settings, '4'), /fork/);
});

test('a closed pull request is refused', async () => {
  await assert.rejects(resolveVersion(fakeGitHub(pull({ state: 'closed' })).github, settings, '4'), /not open/);
});

function commit(comparisons, branches = [{ name: 'page', commit: { sha: OLDER } }]) {
  return { [`GET /git/commits/${SHA}`]: { sha: SHA }, 'GET /branches*': branches, ...comparisons };
}

test('a commit that exists only in a fork is refused', async () => {
  const { github } = fakeGitHub(
    commit({
      [`GET /compare/main...${SHA}`]: { status: 'diverged' },
      [`GET /compare/${SHA}...${OLDER}`]: { status: 'diverged' },
    }),
  );
  await assert.rejects(resolveVersion(github, settings, SHA), /not on a branch/);
});

test('a commit that does not exist is refused', async () => {
  await assert.rejects(resolveVersion(fakeGitHub({}).github, settings, SHA), /does not exist/);
});

test('a commit on the default branch is accepted', async () => {
  const { github } = fakeGitHub(commit({ [`GET /compare/main...${SHA}`]: { status: 'behind' } }, []));
  assert.equal((await resolveVersion(github, settings, SHA)).sha, SHA);
});

test('an older commit of a branch is accepted', async () => {
  const { github } = fakeGitHub(
    commit({ [`GET /compare/main...${SHA}`]: { status: 'ahead' }, [`GET /compare/${SHA}...${OLDER}`]: { status: 'ahead' } }),
  );
  assert.equal((await resolveVersion(github, settings, SHA)).sha, SHA);
});
