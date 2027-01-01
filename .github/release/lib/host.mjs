import { join } from 'node:path';

import { cleanUp } from './cleanup.mjs';
import { packagePreview, publishPreview } from './cloudflare-preview.mjs';
import {
  liveVersion,
  packageProduction,
  packageWorkerName,
  requireVersionOf,
  serveVersion,
  uploadVersion,
} from './cloudflare-production.mjs';
import { requireStoredBuild } from './gate.mjs';
import { requireHealthy } from './health.mjs';
import { requireThat } from './refusal.mjs';
import { isOnDefaultBranch } from './version.mjs';
import { wranglerRunner } from './wrangler.mjs';

export const host = {
  commands: { cleanup: cleanUp },
  environments: { preview: ['preview'], production: ['production'], rollback: ['production'] },
  releaseKeys: { current: 'version_id', previous: 'previous_version_id' },

  readTools(env, settings) {
    return {
      build: env.RELEASE_BUILD,
      folder: join(env.RUNNER_TEMP, 'release-package'),
      runWrangler: (folder, args) => {
        requireThat(env.CLOUDFLARE_API_TOKEN, 'The Cloudflare token is not set up in this environment.');
        const { accountId } = settings.cloudflare;
        return wranglerRunner({ token: env.CLOUDFLARE_API_TOKEN, accountId })(folder, args);
      },
    };
  },

  async requireReady({ github, settings, sha, preview }) {
    const merged = await isOnDefaultBranch(github, settings, sha);
    requireThat(merged, `Merge this version into ${settings.defaultBranch}, then run a preview of ${settings.defaultBranch}.`);
    await requireStoredBuild(github, preview);
  },

  async preview({ settings, sha, build, folder, runWrangler, health }) {
    const expiresAt = new Date(Date.now() + settings.previewDays * 86_400_000).toISOString();
    packagePreview({ build, folder, settings, sha, expiresAt });
    const url = publishPreview({ runWrangler, folder, sha });
    await requireHealthy(url, ({ headers }) => headers.get('x-release-commit') === sha, health);
    return { url, expiresAt };
  },

  async publish({ settings, sha, build, folder, runWrangler, runUrl, health }) {
    packageProduction({ build, folder, settings });
    const previous = liveVersion({ runWrangler, folder });
    const versionId = uploadVersion({ runWrangler, folder, sha, runUrl });
    serveVersion({ runWrangler, folder, versionId, message: runUrl });
    return liveResult({ settings, sha, health, details: { version_id: versionId, previous_version_id: previous } });
  },

  async rollback({ settings, choice, folder, runWrangler, runUrl, health }) {
    packageWorkerName({ folder, settings });
    const live = liveVersion({ runWrangler, folder });
    requireThat(live === choice.live, 'Someone changed the live version after the last release. Roll back by hand.');
    requireVersionOf({ runWrangler, folder, versionId: choice.target, sha: choice.sha });
    serveVersion({ runWrangler, folder, versionId: choice.target, message: runUrl });
    return liveResult({ settings, sha: choice.sha, health, details: { version_id: choice.target, previous_version_id: live } });
  },
};

function liveResult({ settings, sha, details, health }) {
  const url = settings.cloudflare.productionUrl;
  return { url, sha, details, confirm: () => requireHealthy(url, () => true, health) };
}
