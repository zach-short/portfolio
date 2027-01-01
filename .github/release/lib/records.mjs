const TASK = 'release';

export const PREVIEW_RECORDS = 'release-preview';
export const PRODUCTION_RECORDS = 'release-production';

export async function recordRelease(github, settings, release) {
  const production = release.environment === PRODUCTION_RECORDS;
  const deployment = await github.post('/deployments', {
    ref: release.sha ?? settings.defaultBranch,
    task: TASK,
    environment: release.environment,
    description: release.description,
    payload: { ...release.details, sha: release.sha },
    auto_merge: false,
    required_contexts: [],
    production_environment: production,
    transient_environment: !production,
  });
  await setRecordState(github, deployment.id, 'success', { environment_url: release.url, log_url: release.runUrl });
}

export async function isRetired(github, id) {
  const [status] = await github.get(`/deployments/${id}/statuses?per_page=1`);
  return status?.state === 'inactive';
}

export async function setRecordState(github, id, state, links = {}) {
  await github.post(`/deployments/${id}/statuses`, { state, auto_inactive: false, ...links });
}

export async function listReleases(github, environment) {
  const deployments = await github.get(`/deployments?environment=${environment}&task=${TASK}&per_page=100`);
  return deployments
    .filter(({ creator }) => creator?.login === 'github-actions[bot]')
    .map(({ id, payload }) => ({ id, ...(typeof payload === 'string' ? JSON.parse(payload) : payload) }));
}
