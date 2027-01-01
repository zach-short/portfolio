import { join } from 'node:path';

import { packagePreview, publishPreview, removePreview } from '../lib/cloudflare-preview.mjs';
import { packageProduction, packageWorkerName, serveVersion, uploadVersion } from '../lib/cloudflare-production.mjs';
import { wranglerRunner } from '../lib/wrangler.mjs';
import { MAIN, SHA, VERSION_A, settings, siteBuild, temporaryFolder } from './fixtures.mjs';

const runWrangler = wranglerRunner({
  token: 'test-token',
  accountId: settings.cloudflare.accountId,
  apiBaseUrl: process.env.TEST_API,
});
const folder = join(temporaryFolder(), 'package');
const build = siteBuild();
const expiresAt = new Date(Date.now() + 60_000).toISOString();

function runPreview() {
  packagePreview({ build, folder, settings, sha: SHA, expiresAt });
  const url = publishPreview({ runWrangler, folder, sha: SHA });
  for (const sha of [SHA, MAIN]) removePreview({ runWrangler, folder, settings, sha });
  return { url };
}

function runProduction() {
  packageProduction({ build, folder, settings });
  const versionId = uploadVersion({ runWrangler, folder, sha: SHA, runUrl: 'https://github.com/owner/site/actions/runs/900' });
  serveVersion({ runWrangler, folder, versionId, message: 'release' });
  return { versionId };
}

function runRollback() {
  packageWorkerName({ folder, settings });
  serveVersion({ runWrangler, folder, versionId: VERSION_A, message: 'rollback' });
  return {};
}

const releases = { preview: runPreview, production: runProduction, rollback: runRollback };
console.log(JSON.stringify(releases[process.env.TEST_RELEASE]()));
