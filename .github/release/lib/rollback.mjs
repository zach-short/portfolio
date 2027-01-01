import { isTrustedRun } from './gate.mjs';
import { requireThat } from './refusal.mjs';
import { isFullCommit } from './version.mjs';

export async function chooseRollback(github, settings, releases, text, { current, previous }) {
  const request = (text ?? '').trim() || 'previous';
  requireThat(request === 'previous' || isFullCommit(request), 'Enter previous or a full commit.');
  const [latest] = releases;
  requireThat(latest, 'This workflow has not published a version yet. Use the host dashboard to roll back.');
  await requireReleaseRun(github, settings, latest);
  const target = request === 'previous' ? earlierVersion(releases, latest, previous, current) : releases.find(({ sha }) => sha === request);
  requireThat(target?.[current], 'This workflow did not publish that version.');
  requireThat(target[current] !== latest[current], 'That version is already live.');
  if (target.run_id) await requireReleaseRun(github, settings, target);
  return { live: latest[current], target: target[current], sha: target.sha };
}

function earlierVersion(releases, latest, previous, current) {
  const value = latest[previous];
  return releases.find((release) => release[current] === value) ?? { [current]: value, sha: null };
}

async function requireReleaseRun(github, settings, release) {
  const run = await github.find(`/actions/runs/${Number(release.run_id)}`);
  const trusted = run && (await isTrustedRun(github, settings, run));
  requireThat(trusted, 'The release record did not come from the trusted workflow.');
}
