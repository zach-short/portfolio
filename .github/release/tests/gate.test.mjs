import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  findReviewedPreview,
  requireOwnerApproval,
  requireOwnerDispatch,
  requireProtectedEnvironment,
  requireStoredBuild,
} from '../lib/gate.mjs';
import {
  MAIN,
  OWNER,
  SHA,
  environment,
  fakeGitHub,
  mainOnly,
  ownerApproval,
  ownerReviewer,
  ownerRun,
  previewRun,
  protectedEnvironments,
  reviewedCommit,
  settings,
} from './fixtures.mjs';

test('the owner can start each action from the default branch', () => {
  for (const action of ['preview', 'production', 'rollback']) requireOwnerDispatch(ownerRun(), settings, action);
});

const untrustedRuns = {
  'another repository': { repository: 'other/site' },
  'another branch': { ref: 'refs/heads/claude/page' },
  'a tag named main': { ref: 'refs/tags/main' },
  'a branch copy of the workflow': { workflowRef: 'owner/site/.github/workflows/release.yml@refs/heads/claude/page' },
  'another workflow file': { workflowRef: 'owner/site/.github/workflows/other.yml@refs/heads/main' },
  'a push': { event: 'push' },
  'a pull request target event': { event: 'pull_request_target' },
  'another person': { actorId: '8' },
  'a second run by another person': { triggeringActor: 'other' },
};

for (const [name, overrides] of Object.entries(untrustedRuns)) {
  test(`refuses ${name}`, () => assert.throws(() => requireOwnerDispatch(ownerRun(overrides), settings, 'preview')));
}

test('an old approval is not used again', () => {
  const secondAttempt = ownerRun({ attempt: '2' });
  requireOwnerDispatch(secondAttempt, settings, 'preview');
  assert.throws(() => requireOwnerDispatch(secondAttempt, settings, 'production'), /one attempt/);
  assert.throws(() => requireOwnerDispatch(secondAttempt, settings, 'rollback'), /one attempt/);
});

test('accepts environments with the required protection', async () => {
  const { github } = fakeGitHub(protectedEnvironments);
  await requireProtectedEnvironment(github, settings, 'preview');
  await requireProtectedEnvironment(github, settings, 'production');
});

const other = { type: 'User', reviewer: { id: 8, login: 'other' } };
const team = { type: 'Team', reviewer: { id: OWNER.id } };
const weakEnvironments = {
  'a missing environment': { 'GET /environments/production': undefined },
  'no branch limit': { 'GET /environments/production': { ...environment({ reviewers: [ownerReviewer] }), deployment_branch_policy: null } },
  'any protected branch': {
    'GET /environments/production': {
      ...environment({ reviewers: [ownerReviewer] }),
      deployment_branch_policy: { protected_branches: true, custom_branch_policies: false },
    },
  },
  'a second branch': {
    'GET /environments/production/deployment-branch-policies': {
      branch_policies: [...mainOnly.branch_policies, { name: 'claude/*', type: 'branch' }],
    },
  },
  'a tag named main': {
    'GET /environments/production/deployment-branch-policies': { branch_policies: [{ name: 'main', type: 'tag' }] },
  },
  'no reviewer': { 'GET /environments/production': environment() },
  'no protection rules': { 'GET /environments/production': { ...environment(), protection_rules: [] } },
  'another reviewer': { 'GET /environments/production': environment({ reviewers: [other] }) },
  'a second reviewer': { 'GET /environments/production': environment({ reviewers: [ownerReviewer, other] }) },
  'a team with the same number': { 'GET /environments/production': environment({ reviewers: [team] }) },
};

for (const [name, routes] of Object.entries(weakEnvironments)) {
  test(`refuses production with ${name}`, async () => {
    const { github } = fakeGitHub({ ...protectedEnvironments, ...routes });
    await assert.rejects(requireProtectedEnvironment(github, settings, 'production'));
  });
}

async function approve(reviews) {
  await requireOwnerApproval(fakeGitHub({ 'GET /actions/runs/900/approvals': reviews }).github, settings, 900);
}

test('accepts the approval of the owner', () => approve(ownerApproval));

const unapproved = {
  'an administrator bypass': [],
  'another person': [{ ...ownerApproval[0], user: { id: 8 } }],
  'a rejection': [{ ...ownerApproval[0], state: 'rejected' }],
  'an approval of another environment': [{ ...ownerApproval[0], environments: [{ name: 'preview' }] }],
  'two reviews': [ownerApproval[0], ownerApproval[0]],
};

for (const [name, reviews] of Object.entries(unapproved)) {
  test(`refuses ${name} as approval`, () => assert.rejects(approve(reviews), /did not approve/));
}

test('finds the finished preview of the exact commit', async () => {
  const { github } = fakeGitHub(reviewedCommit);
  assert.deepEqual(await findReviewedPreview(github, settings, SHA), { runId: 500, artifactId: '77' });
});

const falsePreviews = {
  'another commit': { 'GET /actions/runs/500/jobs*': { jobs: [{ name: `Preview ${MAIN} artifact 77`, conclusion: 'success' }] } },
  'a failed preview': { 'GET /actions/runs/500/jobs*': { jobs: [{ name: `Preview ${SHA} artifact 77`, conclusion: 'failure' }] } },
  'extra text in the job name': {
    'GET /actions/runs/500/jobs*': { jobs: [{ name: `Preview ${SHA} artifact 77 Preview ${MAIN}`, conclusion: 'success' }] },
  },
  'a run from a tag that is not in the history': {
    'GET /actions/workflows/release.yml/runs*': { workflow_runs: [previewRun({ head_sha: 'd'.repeat(40) })] },
  },
  'a run from another workflow': {
    'GET /actions/workflows/release.yml/runs*': { workflow_runs: [previewRun({ path: '.github/workflows/other.yml' })] },
  },
  'a run from a fork': {
    'GET /actions/workflows/release.yml/runs*': { workflow_runs: [previewRun({ head_repository: { full_name: 'other/site' } })] },
  },
  'a run by another person': { 'GET /actions/workflows/release.yml/runs*': { workflow_runs: [previewRun({ actor: { id: 8 } })] } },
  'a run from a push': { 'GET /actions/workflows/release.yml/runs*': { workflow_runs: [previewRun({ event: 'push' })] } },
};

for (const [name, routes] of Object.entries(falsePreviews)) {
  test(`does not accept ${name} as a preview`, async () => {
    const { github } = fakeGitHub({ ...reviewedCommit, ...routes });
    await assert.rejects(findReviewedPreview(github, settings, SHA), /Run a preview first/);
  });
}

test('refuses a preview without a stored build', async () => {
  await assert.rejects(requireStoredBuild(fakeGitHub({}).github, { runId: 500, artifactId: null }), /no stored build/);
});

const stored = { name: 'site', expired: false, digest: 'sha256:1', workflow_run: { id: 500 } };
const falseBuilds = {
  'an expired build': { ...stored, expired: true },
  'a build from another run': { ...stored, workflow_run: { id: 501 } },
  'another file': { ...stored, name: 'other' },
};

for (const [name, artifact] of Object.entries(falseBuilds)) {
  test(`refuses ${name}`, async () => {
    const { github } = fakeGitHub({ 'GET /actions/artifacts/77': artifact });
    await assert.rejects(requireStoredBuild(github, { runId: 500, artifactId: '77' }));
  });
}
