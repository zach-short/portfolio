import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { SHA, temporaryFolder } from './fixtures.mjs';

const SCRIPT = new URL('../../../scripts/local-preview', import.meta.url).pathname;
const OLDER_FOLDER = 'portfolio-preview.older';
const FAKE_SERVER = `exec "${process.execPath}" -e "console.log('serving'); setTimeout(() => {}, 30000)"`;

const FAKE_TOOLS = {
  node: 'echo "$(dirname "$0")/node"',
  git: `echo "git $*" >> "$(dirname "$0")/log"
[[ "$1" == rev-parse ]] && echo ${SHA}
exit 0`,
  bun: `echo "bun $*" >> "$(dirname "$0")/log"
env >> "$(dirname "$0")/environment"
[[ -f "$(dirname "$0")/fail-$1" ]] && exit 1
[[ "$1" == x && -f "$(dirname "$0")/keep-serving" ]] && ${FAKE_SERVER}
exit 0`,
};

function setUp(flags = []) {
  const tools = temporaryFolder();
  for (const [name, body] of Object.entries(FAKE_TOOLS)) {
    writeFileSync(join(tools, name), `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(join(tools, name), 0o755);
  }
  for (const flag of flags) writeFileSync(join(tools, flag), '');
  const temporary = temporaryFolder();
  mkdirSync(join(temporary, OLDER_FOLDER));
  writeFileSync(join(temporary, OLDER_FOLDER, 'keep'), 'older work');
  return { tools, temporary };
}

function start({ tools, temporary }, args) {
  const env = { PATH: `${tools}:${process.env.PATH}`, TMPDIR: temporary, CLOUDFLARE_API_TOKEN: 'owner-token' };
  const child = spawn(SCRIPT, args, { env, detached: true });
  const output = { stdout: '', stderr: '' };
  child.stdout.on('data', (chunk) => (output.stdout += chunk));
  child.stderr.on('data', (chunk) => (output.stderr += chunk));
  const ended = new Promise((resolve) => child.on('close', (status) => resolve({ status, ...output })));
  return { child, ended };
}

function read(folder, name) {
  const path = join(folder, name);
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

function assertOnlyOlderFolderRemains({ temporary }) {
  assert.deepEqual(readdirSync(temporary), [OLDER_FOLDER]);
  assert.equal(read(temporary, `${OLDER_FOLDER}/keep`), 'older work');
}

test('a local preview builds the version, serves this Mac only and removes its folder', async () => {
  const place = setUp();
  const { status, stdout } = await start(place, ['claude/page', '9000']).ended;
  assert.equal(status, 0);
  assert.match(stdout, new RegExp(`Commit: ${SHA}`));
  assert.match(stdout, /Preview: http:\/\/127\.0\.0\.1:9000/);
  const calls = read(place.tools, 'log');
  assert.match(calls, /git fetch --quiet --depth 1 https:\/\/github\.com\/zach-short\/portfolio\.git claude\/page/);
  assert.match(calls, /bun x wrangler dev .*--local --ip 127\.0\.0\.1 --port 9000/);
  assert.doesNotMatch(calls, /deploy|upload|--remote|push/);
  assertOnlyOlderFolderRemains(place);
});

test('the project code gets a new home folder and no credentials', async () => {
  const place = setUp();
  await start(place, []).ended;
  const environment = read(place.tools, 'environment');
  assert.doesNotMatch(environment, /owner-token|CLOUDFLARE/);
  assert.match(environment, new RegExp(`^HOME=.*portfolio-preview\\.\\w+/home$`, 'm'));
});

test('a failed build removes the folder and starts no server', async () => {
  const place = setUp(['fail-run']);
  const { status } = await start(place, []).ended;
  assert.notEqual(status, 0);
  assert.doesNotMatch(read(place.tools, 'log'), /wrangler/);
  assertOnlyOlderFolderRemains(place);
});

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  test(`${signal} stops the server and removes the folder`, { timeout: 20_000 }, async () => {
    const place = setUp(['keep-serving']);
    const { child, ended } = start(place, []);
    await new Promise((resolve) => child.stdout.on('data', (chunk) => String(chunk).includes('serving') && resolve()));
    process.kill(-child.pid, signal);
    await ended;
    assertOnlyOlderFolderRemains(place);
  });
}

for (const args of [['--upload-pack=x'], ['main', 'web'], ['main', '8787', 'extra']]) {
  test(`local-preview ${args.join(' ')} makes no folder`, async () => {
    const place = setUp();
    const { status, stderr } = await start(place, args).ended;
    assert.notEqual(status, 0);
    assert.match(stderr, /usage:/);
    assert.equal(read(place.tools, 'log'), '');
    assertOnlyOlderFolderRemains(place);
  });
}
