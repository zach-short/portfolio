import { requireThat } from './refusal.mjs';
import { isFullCommit } from './version.mjs';

export function chooseRollback(releases, text) {
  const request = (text ?? '').trim() || 'previous';
  requireThat(request === 'previous' || isFullCommit(request), 'Enter previous or a full commit.');
  const [latest] = releases;
  requireThat(latest, 'This workflow has not published a version yet. Use the host dashboard to roll back.');
  const target = request === 'previous' ? earlierRelease(releases, latest) : releases.find(({ sha }) => sha === request);
  requireThat(target, 'This workflow did not publish that version.');
  requireThat(target.live !== latest.live, 'That version is already live.');
  return { live: latest.live, target: target.live, sha: target.sha };
}

function earlierRelease(releases, { previous }) {
  return releases.find(({ live }) => live === previous) ?? { live: previous, sha: null };
}
