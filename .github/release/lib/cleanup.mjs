import { removePreview } from './cloudflare-preview.mjs';
import { packageWorkerName } from './cloudflare-production.mjs';
import { CLEANUP_WORKFLOW, requireProtectedEnvironment, requireTrustedWorkflow } from './gate.mjs';
import { PREVIEW_RECORDS, isRetired, listReleases, setRecordState } from './records.mjs';

export async function checkCleanup({ github, settings, run }) {
  requireTrustedWorkflow(run, settings, CLEANUP_WORKFLOW);
  const ready = (await github.find('/environments/preview')) !== null;
  if (ready) await requireProtectedEnvironment(github, settings, 'preview');
  return { outputs: { ready } };
}

export async function cleanUp(context) {
  const { github, settings, run } = context;
  requireTrustedWorkflow(run, settings, CLEANUP_WORKFLOW);
  await requireProtectedEnvironment(github, settings, 'preview');
  const removed = await removeExpiredPreviews(context);
  return { outputs: {}, summary: `Expired previews removed: ${removed}.\n` };
}

async function removeExpiredPreviews({ github, settings, folder, runWrangler }) {
  packageWorkerName({ folder, settings });
  const releases = await listReleases(github, PREVIEW_RECORDS);
  const open = new Set(releases.filter((release) => !isExpired(release)).map(({ sha }) => sha));
  let removed = 0;
  for (const release of releases.filter(isExpired)) {
    if (await isRetired(github, release.id)) continue;
    if (!open.has(release.sha)) removePreview({ runWrangler, folder, settings, sha: release.sha });
    await setRecordState(github, release.id, 'inactive');
    removed += 1;
  }
  return removed;
}

function isExpired({ expires_at: end }) {
  return Date.parse(end) <= Date.now();
}
