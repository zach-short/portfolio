export class GitHubError extends Error {
  constructor(method, path, status) {
    super(`GitHub answered ${status} to ${method} ${path}`);
    this.status = status;
  }
}

export function githubClient({ token, repository, fetch = globalThis.fetch }) {
  async function request(method, path, body) {
    const response = await fetch(`https://api.github.com/repos/${repository}${path}`, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new GitHubError(method, path, response.status);
    return response.json();
  }

  return {
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body),
    patch: (path, body) => request('PATCH', path, body),
    async find(path) {
      try {
        return await request('GET', path);
      } catch (error) {
        if (error.status === 404 || error.status === 422) return null;
        throw error;
      }
    },
  };
}
