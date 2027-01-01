import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { githubClient } from '../lib/github.mjs';

export const SHA = 'a'.repeat(40);
export const MAIN = 'b'.repeat(40);
export const OLDER = 'c'.repeat(40);
export const VERSION_A = '11111111-1111-4111-8111-111111111111';
export const VERSION_B = '22222222-2222-4222-8222-222222222222';
export const OWNER = { login: 'owner', id: 7 };
export const REPOSITORY = 'owner/site';

export const settings = {
  repository: REPOSITORY,
  defaultBranch: 'main',
  owner: OWNER,
  previewDays: 7,
  cloudflare: {
    accountId: 'f'.repeat(32),
    previewWorker: 'site-preview',
    productionWorker: 'site',
    productionUrl: 'https://site.test/',
    htmlHandling: 'drop-trailing-slash',
    notFoundHandling: '404-page',
    compatibilityDate: '2026-09-15',
    observability: true,
    kvNamespaces: { PROFILES: 'kv-1', SESSION: null },
    customDomains: ['site.test'],
  },
};

export function fakeGitHub(routes) {
  const calls = [];
  const fetch = async (url, { method, body }) => {
    const path = url.replace(`https://api.github.com/repos/${REPOSITORY}`, '');
    calls.push({ method, path, body: body && JSON.parse(body) });
    const key = Object.keys(routes).find((route) => matches(route, `${method} ${path}`));
    const found = key && routes[key];
    const value = typeof found === 'function' ? found(body && JSON.parse(body)) : found;
    return value === undefined ? new Response('{}', { status: 404 }) : Response.json(value);
  };
  const github = githubClient({ token: 'test', repository: REPOSITORY, fetch });
  return { github, calls, writes: () => calls.filter(({ method }) => method !== 'GET') };
}

function matches(route, request) {
  return route.endsWith('*') ? request.startsWith(route.slice(0, -1)) : request === route;
}

export function ownerRun(overrides = {}) {
  return {
    id: 900,
    url: 'https://github.com/owner/site/actions/runs/900',
    attempt: '1',
    event: 'workflow_dispatch',
    repository: REPOSITORY,
    ref: 'refs/heads/main',
    workflowRef: `${REPOSITORY}/.github/workflows/release.yml@refs/heads/main`,
    actorId: '7',
    triggeringActor: 'owner',
    action: 'preview',
    version: '',
    ...overrides,
  };
}

export const mainOnly = { total_count: 1, branch_policies: [{ name: 'main', type: 'branch' }] };

export function environment({ reviewers = [] } = {}) {
  return {
    deployment_branch_policy: { protected_branches: false, custom_branch_policies: true },
    protection_rules: [{ type: 'required_reviewers', reviewers }],
  };
}

export const ownerReviewer = { type: 'User', reviewer: OWNER };

export const protectedEnvironments = {
  'GET /environments/preview': environment(),
  'GET /environments/release': environment({ reviewers: [ownerReviewer] }),
  'GET /environments/preview/deployment-branch-policies': mainOnly,
  'GET /environments/release/deployment-branch-policies': mainOnly,
};

export function previewRun(overrides = {}) {
  return {
    id: 500,
    path: '.github/workflows/release.yml',
    event: 'workflow_dispatch',
    conclusion: 'success',
    display_title: 'preview page',
    head_branch: 'main',
    head_sha: MAIN,
    head_repository: { full_name: REPOSITORY },
    actor: OWNER,
    ...overrides,
  };
}

export const ownerApproval = [{ state: 'approved', user: OWNER, environments: [{ name: 'release' }] }];

export function releaseRun(id, overrides = {}) {
  return previewRun({ id, display_title: 'production version', ...overrides });
}

export function receiptJob({ sha, live, previous }) {
  return { jobs: [{ name: `Released ${sha} as ${live} after ${previous}`, conclusion: 'success' }] };
}

export const reviewedCommit = {
  ...protectedEnvironments,
  [`GET /git/commits/${SHA}`]: { sha: SHA },
  [`GET /compare/main...${SHA}`]: { status: 'behind' },
  [`GET /compare/main...${MAIN}`]: { status: 'identical' },
  'GET /actions/workflows/release.yml/runs*': { workflow_runs: [previewRun()] },
  'GET /actions/runs/500/jobs*': { jobs: [{ name: `Preview ${SHA} artifact 77`, conclusion: 'success' }] },
  'GET /actions/artifacts/77': { name: 'site', expired: false, digest: 'sha256:1', workflow_run: { id: 500 } },
};

export function temporaryFolder() {
  return mkdtempSync(join(tmpdir(), 'release-test-'));
}

export function writeFiles(root, files) {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}

export const generatedConfig = {
  name: 'site',
  main: 'entry.mjs',
  compatibility_date: '2026-09-15',
  compatibility_flags: ['nodejs_compat'],
  observability: { enabled: true },
  assets: { directory: '../client', binding: 'ASSETS', html_handling: 'drop-trailing-slash' },
  kv_namespaces: [{ binding: 'PROFILES', id: 'kv-1' }, { binding: 'SESSION' }],
  routes: [{ pattern: 'site.test', custom_domain: true }],
};

export function siteBuild(config = generatedConfig, extra = {}) {
  return writeFiles(temporaryFolder(), {
    'client/index.html': '<h1>Site</h1>',
    'server/entry.mjs': 'export default {};',
    'server/wrangler.json': JSON.stringify(config),
    ...extra,
  });
}

export function fakeWrangler({ live = VERSION_A, uploaded = VERSION_B, tags = {}, previewUrl = 'https://v.site.workers.dev' } = {}) {
  const state = { live, commands: [] };
  const answers = {
    'preview --name': () => ({ events: [{ type: 'preview', preview_urls: [previewUrl] }] }),
    'deployments status': () => ({ text: JSON.stringify({ versions: [{ version_id: state.live, percentage: 100 }] }) }),
    'versions upload': () => ({ events: [{ type: 'version-upload', version_id: uploaded }] }),
    'versions view': ([, , id]) => ({ text: JSON.stringify({ id, annotations: { 'workers/tag': tags[id] } }) }),
    'versions deploy': ([, , target]) => {
      state.live = target.split('@')[0];
      return {};
    },
  };
  const runWrangler = (_folder, args) => {
    state.commands.push(args.join(' '));
    return answers[args.slice(0, 2).join(' ')]?.(args) ?? {};
  };
  return { runWrangler, state };
}
