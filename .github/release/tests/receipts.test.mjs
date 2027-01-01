import assert from 'node:assert/strict';
import { test } from 'node:test';

import { findReleases, parseReceipt } from '../lib/receipts.mjs';
import { MAIN, SHA, VERSION_A, VERSION_B, fakeGitHub, receiptJob, releaseRun, settings } from './fixtures.mjs';

test('reads a receipt', () => {
  const release = { live: VERSION_A, previous: VERSION_B };
  assert.deepEqual(parseReceipt(`Released ${SHA} as ${VERSION_A} after ${VERSION_B}`), { sha: SHA, ...release });
  assert.deepEqual(parseReceipt(`Released unknown as ${VERSION_A} after ${VERSION_B}`), { sha: null, ...release });
});

const malformed = [
  `Released ${SHA} as  after `,
  `Released ${SHA} as ${VERSION_A}`,
  `Released ${SHA} as ${VERSION_A} after ${VERSION_B} extra`,
  `Preview ${SHA} artifact 1`,
];

for (const name of malformed) test(`ignores ${JSON.stringify(name)}`, () => assert.equal(parseReceipt(name), null));

test('a second attempt does not hide the receipt', async () => {
  const { github } = fakeGitHub({
    [`GET /compare/main...${MAIN}`]: { status: 'identical' },
    'GET /actions/workflows/release.yml/runs*': { workflow_runs: [releaseRun(801, { run_attempt: 2, conclusion: 'failure' })] },
    'GET /actions/runs/801/jobs?filter=all*': {
      jobs: [
        { name: 'Released', conclusion: 'skipped', run_attempt: 2 },
        { ...receiptJob({ sha: SHA, live: VERSION_A, previous: VERSION_B }).jobs[0], run_attempt: 1 },
      ],
    },
    'GET /actions/runs/801/jobs*': { jobs: [{ name: 'Released', conclusion: 'skipped', run_attempt: 2 }] },
  });
  assert.deepEqual(await findReleases(github, settings), [{ sha: SHA, live: VERSION_A, previous: VERSION_B }]);
});
