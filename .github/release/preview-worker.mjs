const PREVIEW_HEADERS = { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' };

export default {
  async fetch(request, env) {
    const open = Date.now() < Date.parse(env.EXPIRES_AT);
    if (!open) return new Response('This preview has expired.', { status: 410, headers: PREVIEW_HEADERS });
    const page = await env.ASSETS.fetch(request);
    const response = new Response(page.body, page);
    for (const [name, value] of Object.entries(PREVIEW_HEADERS)) response.headers.set(name, value);
    response.headers.set('X-Release-Commit', env.RELEASE_COMMIT);
    return response;
  },
};
