import { requireThat } from './refusal.mjs';

const FULL_COMMIT = /^[0-9a-f]{40}$/;
const BRANCH = /^(?![-/.])(?!.*(?:\.\.|\/\/|@\{))[\w./+@-]+(?<![/.])$/;

export function isFullCommit(text) {
  return FULL_COMMIT.test(text ?? '');
}

export function parseVersion(text, settings) {
  const request = (text ?? '').trim();
  if (request === '') return { kind: 'branch', value: settings.defaultBranch };
  if (request.startsWith('https://')) return parseLink(request, settings);
  if (isFullCommit(request)) return { kind: 'commit', value: request };
  if (/^#?\d{1,9}$/.test(request)) return { kind: 'pull', value: Number(request.replace('#', '')) };
  return parseBranch(request);
}

function parseBranch(name) {
  requireThat(BRANCH.test(name), 'Enter a branch, a pull request number, a full commit or a GitHub link.');
  return { kind: 'branch', value: name };
}

function parseLink(link, settings) {
  const prefix = `https://github.com/${settings.repository}/`;
  requireThat(link.startsWith(prefix), `The link is not in ${settings.repository}.`);
  const path = decodeURIComponent(new URL(link).pathname).slice(settings.repository.length + 2);
  const pull = path.match(/^pull\/(\d{1,9})(?:\/|$)/);
  if (pull) return { kind: 'pull', value: Number(pull[1]) };
  const commit = path.match(/^commit\/([0-9a-f]{40})$/);
  if (commit) return { kind: 'commit', value: commit[1] };
  const branch = path.match(/^tree\/(.+)$/);
  requireThat(branch, 'The link is not a branch, a pull request or a commit.');
  return parseBranch(branch[1]);
}

export async function resolveVersion(github, settings, text) {
  const request = parseVersion(text, settings);
  const resolve = { branch: resolveBranch, pull: resolvePull, commit: resolveCommit }[request.kind];
  const resolved = await resolve(github, settings, request.value);
  requireThat(isFullCommit(resolved.sha), 'GitHub did not return a full commit.');
  return resolved;
}

async function resolveBranch(github, _settings, name) {
  const ref = await github.find(`/git/ref/heads/${name.split('/').map(encodeURIComponent).join('/')}`);
  requireThat(ref?.ref === `refs/heads/${name}`, `The branch ${name} does not exist.`);
  return { sha: ref.object.sha, source: `branch ${name}` };
}

async function resolvePull(github, _settings, number) {
  const pull = await github.find(`/pulls/${number}`);
  requireThat(pull, `Pull request ${number} does not exist.`);
  requireThat(pull.state === 'open', `Pull request ${number} is not open.`);
  requireThat(pull.head.repo?.id === pull.base.repo.id, `Pull request ${number} comes from a fork.`);
  return { sha: pull.head.sha, source: `pull request ${number}` };
}

async function resolveCommit(github, settings, sha) {
  requireThat(await github.find(`/git/commits/${sha}`), 'The commit does not exist.');
  const known = (await isOnDefaultBranch(github, settings, sha)) || (await isOnSomeBranch(github, sha));
  requireThat(known, `The commit is not on a branch of ${settings.repository}.`);
  return { sha, source: 'commit' };
}

async function isOnSomeBranch(github, sha) {
  const branches = await github.get('/branches?per_page=100');
  for (const { commit } of branches) {
    const comparison = commit.sha === sha ? { status: 'identical' } : await github.find(`/compare/${sha}...${commit.sha}`);
    if (comparison?.status === 'identical' || comparison?.status === 'ahead') return true;
  }
  return false;
}

export async function isOnDefaultBranch(github, settings, sha) {
  const comparison = await github.find(`/compare/${settings.defaultBranch}...${sha}`);
  return comparison?.status === 'identical' || comparison?.status === 'behind';
}
