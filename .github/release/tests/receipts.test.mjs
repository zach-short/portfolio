import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseReceipt } from '../lib/receipts.mjs';
import { SHA, VERSION_A, VERSION_B } from './fixtures.mjs';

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
