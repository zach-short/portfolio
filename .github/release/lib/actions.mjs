import {
  APPROVAL_ENVIRONMENT,
  findReviewedPreview,
  requireOwnerApproval,
  requireOwnerDispatch,
  requireProtectedEnvironment,
} from './gate.mjs';
import { host } from './host.mjs';
import { findReleases } from './receipts.mjs';
import { PREVIEW_RECORDS, PRODUCTION_RECORDS, recordRelease } from './records.mjs';
import { requireThat } from './refusal.mjs';
import { chooseRollback } from './rollback.mjs';
import { approvalSummary, previewSummary, releaseSummary } from './summary.mjs';
import { isFullCommit, resolveVersion } from './version.mjs';

export async function resolveRelease(context) {
  const { run, settings, github } = context;
  const action = { preview: resolvePreview, production: resolveProduction, rollback: resolveRollback }[run.action];
  requireThat(action, 'Choose preview, production or rollback.');
  requireOwnerDispatch(run, settings, run.action);
  for (const name of host.environments[run.action]) await requireProtectedEnvironment(github, settings, name);
  return action(context);
}

async function resolvePreview({ github, settings, run }) {
  const { sha, source } = await resolveVersion(github, settings, run.version);
  return { outputs: { sha, source } };
}

async function resolveProduction({ github, settings, run }) {
  const { sha, preview } = await reviewedVersion({ github, settings, version: run.version });
  const previewRunUrl = `https://github.com/${settings.repository}/actions/runs/${preview.runId}`;
  const detail = `The checks passed and the preview of this exact commit was ready.${await ageWarning({ github, settings, sha })}`;
  return {
    outputs: { sha, preview_run_id: preview.runId, artifact_id: preview.artifactId ?? '' },
    summary: approvalSummary(settings, { action: 'production', sha, previewRunUrl, detail }),
  };
}

async function ageWarning({ github, settings, sha }) {
  const [latest] = await findReleases(github, settings);
  if (!latest?.sha) return '';
  const comparison = await github.find(`/compare/${latest.sha}...${sha}`);
  return comparison?.status === 'behind' ? ' **This version is older than the live one.**' : '';
}

async function reviewedVersion({ github, settings, version }) {
  const sha = (version ?? '').trim();
  requireThat(isFullCommit(sha), 'Production needs the full commit from the preview page.');
  await resolveVersion(github, settings, sha);
  const preview = await findReviewedPreview(github, settings, sha);
  await host.requireReady({ github, settings, sha, preview });
  return { sha, preview };
}

async function resolveRollback({ github, settings, run }) {
  const choice = await rollbackChoice({ github, settings, version: run.version });
  const origin = choice.sha ? '' : ' This workflow did not release that version.';
  const detail = `The live version is \`${choice.live}\`. This puts back \`${choice.target}\`.${origin} It does not change stored data.`;
  return {
    outputs: { sha: choice.sha ?? '', target: choice.target, live: choice.live },
    summary: approvalSummary(settings, { action: 'rollback', sha: choice.sha, detail }),
  };
}

async function rollbackChoice({ github, settings, version }) {
  return chooseRollback(await findReleases(github, settings), version);
}

export async function publishPreviewRelease(context) {
  const { run, settings, github, sha, source } = context;
  requireOwnerDispatch(run, settings, 'preview');
  requireThat(isFullCommit(sha), 'The preview has no full commit.');
  const { url, expiresAt } = await host.preview(context);
  await recordRelease(github, settings, {
    environment: PREVIEW_RECORDS,
    sha,
    url,
    runUrl: run.url,
    description: 'Preview',
    details: { run_id: run.id, expires_at: expiresAt },
  });
  return { outputs: { url }, summary: previewSummary(settings, { url, sha, source, expiresAt }) };
}

export async function publishProductionRelease(context) {
  const { run, settings, github, expected } = context;
  await requireApprovedRun(context, 'production');
  const { sha, preview } = await reviewedVersion({ github, settings, version: run.version });
  requireThat(sha === expected.sha, 'The approved version changed.');
  requireThat((preview.artifactId ?? '') === expected.artifactId, 'A newer preview exists. Start a new run.');
  const release = await host.publish({ ...context, sha });
  return finishRelease(context, release, 'Published');
}

export async function publishRollback(context) {
  const { run, settings, github, expected } = context;
  await requireApprovedRun(context, 'rollback');
  const choice = await rollbackChoice({ github, settings, version: run.version });
  requireThat(choice.target === expected.target && choice.live === expected.live, 'The approved version changed.');
  const release = await host.rollback({ ...context, choice });
  return finishRelease(context, release, 'Rolled back');
}

async function requireApprovedRun({ run, settings, github }, action) {
  requireOwnerDispatch(run, settings, action);
  await requireProtectedEnvironment(github, settings, APPROVAL_ENVIRONMENT);
  await requireOwnerApproval(github, settings, run.id);
}

function finishRelease({ run, settings, github }, release, description) {
  const record = {
    environment: PRODUCTION_RECORDS,
    sha: release.sha,
    url: release.url,
    runUrl: run.url,
    description,
    details: { run_id: run.id, live: release.live, previous: release.previous },
  };
  return {
    outputs: { url: release.url, released: release.sha ?? 'unknown', live: release.live, previous: release.previous },
    summary: releaseSummary({ url: release.url, sha: release.sha, detail: `${description}.` }),
    async confirm() {
      await recordRelease(github, settings, record);
      await release.confirm();
    },
  };
}
