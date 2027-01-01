import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';

const ANSWERS = [
  ['POST', /\/assets-upload-session$/, () => ({ jwt: 'upload', buckets: [] })],
  ['POST', /\/previews(\?|$)/, () => preview],
  ['POST', /\/previews\/p1\/deployments/, () => ({ id: 'd1', urls: ['https://d1-site-preview.test.workers.dev'] })],
  ['POST', /\/scripts\/site\/versions/, (state) => storedVersion(state.uploaded)],
  ['GET', /\/scripts\/site\/deployments/, (state) => ({ deployments: [liveDeployment(state)] })],
  ['POST', /\/scripts\/site\/deployments/, deployVersion],
  ['GET', /\/scripts\/site\/versions\/[^/]+$/, (_state, _body, path) => storedVersion(path.split('/').at(-1))],
  ['GET', /\/workers\/services\/site$/, () => ({ default_environment: { script: { tag: 't', last_deployed_from: 'wrangler' } } })],
  ['GET', /\/scripts\/site\/secrets$/, () => []],
  ['GET', /\/scripts\/site\/settings$/, () => ({ bindings: [{ type: 'kv_namespace', name: 'SESSION', namespace_id: 'kv-session' }] })],
  ['GET', /\/scripts\/site\/versions$/, (state) => ({ items: [storedVersion(state.uploaded), storedVersion(state.live)] })],
  ['GET', /\/workers\/subdomain$/, () => ({ subdomain: 'test' })],
  ['PATCH', /\/scripts\/site\/script-settings$/, (_state, body) => JSON.parse(body)],
  ['DELETE', /\/previews\/v-a+$/, () => ({})],
  ['GET', /\/workers\/workers\/site-preview$/, () => ({ id: 'w1', name: 'site-preview' })],
];
const preview = { id: 'p1', name: 'v', slug: 'v', urls: ['https://v-site-preview.test.workers.dev'] };

function liveDeployment({ live }) {
  return { id: 'current', created_on: '2026-12-01T00:00:00Z', versions: [{ version_id: live, percentage: 100 }] };
}

function storedVersion(id) {
  return { id, number: 1, annotations: {}, metadata: { created_on: '2026-12-01T00:00:00Z', author_email: 'test', source: 'wrangler' }, resources: { bindings: [], script: {}, script_runtime: {} } };
}

function deployVersion(state, body) {
  state.live = JSON.parse(body).versions[0].version_id;
  return { id: 'next' };
}

export async function startCloudflareApi(state) {
  const requests = [];
  const server = createServer(async (request, response) => {
    const body = Buffer.concat(await Array.fromAsync(request)).toString();
    requests.push({ method: request.method, url: request.url, body });
    const answer = ANSWERS.find(([method, pattern]) => method === request.method && pattern.test(request.url.split('?')[0]));
    response.writeHead(answer ? 200 : 404, { 'Content-Type': 'application/json' });
    const result = answer?.[2](state, body, request.url) ?? null;
    const errors = answer ? [] : [{ code: 10025, message: 'not found' }];
    response.end(JSON.stringify({ success: Boolean(answer), errors, messages: [], result }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { url: `http://127.0.0.1:${server.address().port}`, requests, close: () => server.close() };
}

export async function runScript(script, env) {
  const child = spawn(process.execPath, [script], { env: { ...process.env, ...env } });
  const output = Array.fromAsync(child.stdout);
  const errors = Array.fromAsync(child.stderr);
  const [code] = await once(child, 'close');
  if (code !== 0) throw new Error(Buffer.concat(await errors).toString());
  return JSON.parse(Buffer.concat(await output).toString());
}

export function uploadMetadata({ body }) {
  return JSON.parse(body.match(/name="metadata"\r\n\r\n(.*?)\r\n/s)[1]);
}

export function uploadedFiles({ body }) {
  return [...body.matchAll(/filename="([^"]+)"/g)].map(([, name]) => name);
}
