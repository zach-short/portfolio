import { appendFileSync, readFileSync } from 'node:fs';

import { publishPreviewRelease, publishProductionRelease, publishRollback, resolveRelease } from './lib/actions.mjs';
import { githubClient } from './lib/github.mjs';
import { host } from './lib/host.mjs';
import { Refusal, requireThat } from './lib/refusal.mjs';

const COMMANDS = {
  resolve: resolveRelease,
  preview: publishPreviewRelease,
  production: publishProductionRelease,
  rollback: publishRollback,
  ...host.commands,
};

function readContext(env) {
  const settings = JSON.parse(readFileSync(new URL('./config.json', import.meta.url), 'utf8'));
  return {
    settings,
    github: githubClient({ token: env.GITHUB_TOKEN, repository: settings.repository }),
    run: readRun(env),
    sha: env.RELEASE_SHA,
    source: env.RELEASE_SOURCE,
    expected: {
      sha: env.RELEASE_SHA,
      artifactId: env.RELEASE_ARTIFACT_ID ?? '',
      target: env.RELEASE_TARGET,
      live: env.RELEASE_LIVE,
    },
    runUrl: runUrl(env),
    ...host.readTools(env, settings),
  };
}

function readRun(env) {
  return {
    id: Number(env.GITHUB_RUN_ID),
    url: runUrl(env),
    attempt: env.GITHUB_RUN_ATTEMPT,
    event: env.GITHUB_EVENT_NAME,
    repository: env.GITHUB_REPOSITORY,
    ref: env.GITHUB_REF,
    workflowRef: env.GITHUB_WORKFLOW_REF,
    actorId: env.GITHUB_ACTOR_ID,
    triggeringActor: env.GITHUB_TRIGGERING_ACTOR,
    action: env.RELEASE_ACTION,
    version: env.RELEASE_VERSION,
  };
}

function runUrl(env) {
  return `https://github.com/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`;
}

function writeOutputs(outputs, env) {
  for (const [name, value] of Object.entries(outputs)) {
    requireThat(!/[\r\n]/.test(String(value)), `The ${name} value has a line break.`);
    appendFileSync(env.GITHUB_OUTPUT, `${name}=${value}\n`);
  }
}

async function main(command, env) {
  requireThat(Object.hasOwn(COMMANDS, command), 'Unknown release command.');
  const { outputs, summary, confirm } = await COMMANDS[command](readContext(env));
  writeOutputs(outputs, env);
  await confirm?.();
  if (summary) appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
}

main(process.argv[2], process.env).catch((error) => {
  const message = error instanceof Refusal ? error.message : (error.stack ?? String(error));
  if (error instanceof Refusal) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Stopped\n\n${message}\n`);
  console.error(message);
  process.exitCode = 1;
});
