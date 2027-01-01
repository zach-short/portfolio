import { requireThat } from './refusal.mjs';
import { isOnDefaultBranch } from './version.mjs';

export const RELEASE_WORKFLOW = '.github/workflows/release.yml';
export const APPROVAL_ENVIRONMENT = 'release';
export const CLEANUP_WORKFLOW = '.github/workflows/release-cleanup.yml';

export function requireTrustedWorkflow(run, settings, workflow) {
  const ref = `refs/heads/${settings.defaultBranch}`;
  requireThat(run.repository === settings.repository, `This workflow runs only in ${settings.repository}.`);
  requireThat(run.ref === ref, `This workflow runs only from ${settings.defaultBranch}.`);
  requireThat(
    run.workflowRef === `${settings.repository}/${workflow}@${ref}`,
    'The workflow file is not the trusted one.',
  );
}

export function requireOwnerDispatch(run, settings, action) {
  requireTrustedWorkflow(run, settings, RELEASE_WORKFLOW);
  requireThat(run.event === 'workflow_dispatch', 'A person must start this workflow.');
  requireThat(run.actorId === String(settings.owner.id), `Only ${settings.owner.login} can start this workflow.`);
  requireThat(run.triggeringActor === settings.owner.login, `Only ${settings.owner.login} can run this again.`);
  requireThat(action === 'preview' || run.attempt === '1', 'Start a new run. An approval is good for one attempt.');
}

export async function requireProtectedEnvironment(github, settings, name) {
  const environment = await github.find(`/environments/${name}`);
  requireThat(environment, `The ${name} environment is not set up.`);
  await requireDefaultBranchOnly(github, settings, environment, name);
  if (name === APPROVAL_ENVIRONMENT) requireOwnerReview(environment, settings);
}

async function requireDefaultBranchOnly(github, settings, environment, name) {
  const message = `The ${name} environment must allow only the ${settings.defaultBranch} branch.`;
  requireThat(environment.deployment_branch_policy?.custom_branch_policies === true, message);
  const { branch_policies: policies } = await github.get(`/environments/${name}/deployment-branch-policies`);
  const onlyDefault = policies.length === 1 && policies[0].name === settings.defaultBranch && policies[0].type === 'branch';
  requireThat(onlyDefault, message);
}

function requireOwnerReview(environment, settings) {
  const rule = environment.protection_rules.find(({ type }) => type === 'required_reviewers');
  const reviewers = rule?.reviewers ?? [];
  const onlyOwner = reviewers.length === 1 && reviewers[0].type === 'User' && reviewers[0].reviewer.id === settings.owner.id;
  requireThat(onlyOwner, `The ${APPROVAL_ENVIRONMENT} environment must need approval from ${settings.owner.login} and nobody else.`);
}

export async function requireOwnerApproval(github, settings, runId) {
  const reviews = await github.get(`/actions/runs/${runId}/approvals`);
  const decisions = reviews.filter(({ environments }) => environments.some(({ name }) => name === APPROVAL_ENVIRONMENT));
  const approved = decisions.length === 1 && decisions[0].state === 'approved' && decisions[0].user.id === settings.owner.id;
  requireThat(approved, `${settings.owner.login} did not approve this run.`);
}

export function previewJobName(sha, artifactId) {
  return artifactId ? `Preview ${sha} artifact ${artifactId}` : `Preview ${sha}`;
}

export async function findReviewedPreview(github, settings, sha) {
  const since = new Date(Date.now() - settings.previewDays * 86_400_000).toISOString().slice(0, 10);
  const query = `event=workflow_dispatch&branch=${settings.defaultBranch}&status=success&per_page=100&created=%3E%3D${since}`;
  const { workflow_runs: runs } = await github.get(`/actions/workflows/release.yml/runs?${query}`);
  for (const run of runs) {
    const preview = await readPreview(github, settings, run, sha);
    if (preview) return preview;
  }
  requireThat(false, `No preview of ${sha} finished in the last ${settings.previewDays} days. Run a preview first.`);
}

async function readPreview(github, settings, run, sha) {
  if (!(await isTrustedRun(github, settings, run))) return null;
  const { jobs } = await github.get(`/actions/runs/${run.id}/jobs?per_page=100`);
  const pattern = new RegExp(`^Preview ${sha}(?: artifact (\\d+))?$`);
  const job = jobs.find(({ name, conclusion }) => conclusion === 'success' && pattern.test(name));
  return job ? { runId: run.id, artifactId: job.name.match(pattern)[1] ?? null } : null;
}

export async function isTrustedRun(github, settings, run) {
  const trustedSource =
    run.path.split('@')[0] === RELEASE_WORKFLOW &&
    run.event === 'workflow_dispatch' &&
    run.head_branch === settings.defaultBranch &&
    run.head_repository?.full_name === settings.repository &&
    run.actor.id === settings.owner.id;
  return trustedSource && (await isOnDefaultBranch(github, settings, run.head_sha));
}

export async function requireStoredBuild(github, preview) {
  requireThat(/^\d+$/.test(preview.artifactId ?? ''), 'The preview has no stored build.');
  const artifact = await github.find(`/actions/artifacts/${preview.artifactId}`);
  requireThat(artifact && !artifact.expired, 'The stored build expired. Run the preview again.');
  requireThat(artifact.workflow_run?.id === preview.runId, 'The stored build belongs to another run.');
  requireThat(artifact.name === 'site', 'The stored build has the wrong name.');
  return artifact.digest;
}
