import { isTrustedRun } from './gate.mjs';

const RECEIPT = /^Released ([0-9a-f]{40}|unknown) as ([0-9a-f-]{36,40}) after ([0-9a-f-]{36,40})$/;

export function parseReceipt(name) {
  const receipt = name.match(RECEIPT);
  if (!receipt) return null;
  const [, sha, live, previous] = receipt;
  return { sha: sha === 'unknown' ? null : sha, live, previous };
}

export async function findReleases(github, settings) {
  const query = `event=workflow_dispatch&branch=${settings.defaultBranch}&per_page=100`;
  const { workflow_runs: runs } = await github.get(`/actions/workflows/release.yml/runs?${query}`);
  const releases = [];
  for (const run of runs.filter(({ display_title: title }) => /^(production|rollback) /.test(title))) {
    const release = (await isTrustedRun(github, settings, run)) && (await readReceipt(github, run));
    if (release) releases.push(release);
  }
  return releases;
}

async function readReceipt(github, run) {
  const { jobs } = await github.get(`/actions/runs/${run.id}/jobs?filter=all&per_page=100`);
  const finished = jobs.filter(({ conclusion }) => conclusion === 'success');
  return finished.map(({ name }) => parseReceipt(name)).find(Boolean) ?? null;
}
