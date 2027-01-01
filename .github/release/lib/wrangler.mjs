import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BINARY = new URL('../node_modules/.bin/wrangler', import.meta.url).pathname;

export function wranglerRunner({ token, accountId, apiBaseUrl }) {
  return function runWrangler(folder, args) {
    const outputFile = join(mkdtempSync(join(tmpdir(), 'wrangler-')), 'output.ndjson');
    const result = spawnSync(BINARY, [...args, '--config', join(folder, 'wrangler.json')], {
      cwd: folder,
      encoding: 'utf8',
      env: wranglerEnvironment({ token, accountId, apiBaseUrl, outputFile }),
    });
    if (result.status !== 0) {
      throw new Error(`wrangler ${args.slice(0, 2).join(' ')} failed.\n${result.stdout}\n${result.stderr}`);
    }
    return { text: result.stdout, events: readEvents(outputFile) };
  };
}

function wranglerEnvironment({ token, accountId, apiBaseUrl, outputFile }) {
  return {
    PATH: process.env.PATH,
    HOME: mkdtempSync(join(tmpdir(), 'wrangler-home-')),
    CI: 'true',
    WRANGLER_SEND_METRICS: 'false',
    WRANGLER_OUTPUT_FILE_PATH: outputFile,
    CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false',
    CLOUDFLARE_API_TOKEN: token,
    CLOUDFLARE_ACCOUNT_ID: accountId,
    ...(apiBaseUrl ? { CLOUDFLARE_API_BASE_URL: apiBaseUrl } : {}),
  };
}

function readEvents(outputFile) {
  if (!existsSync(outputFile)) return [];
  return readFileSync(outputFile, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
}
