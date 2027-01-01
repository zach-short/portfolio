export function previewSummary(settings, { url, sha, source, expiresAt }) {
  const until = expiresAt ? `The link works until ${expiresAt.slice(0, 10)}.` : 'The link stays on Vercel until you delete it there.';
  return [
    `## [Open the preview](${url})`,
    '',
    `Built from ${source}. ${until}`,
    '',
    'To publish this version, [run the workflow again](' + workflowUrl(settings) + ') with **production** and this commit:',
    '',
    '```',
    sha,
    '```',
    '',
  ].join('\n');
}

export function approvalSummary(settings, { action, sha, previewRunUrl, detail }) {
  const verb = action === 'rollback' ? 'Roll back to' : 'Publish';
  const version = sha ? `[\`${sha}\`](https://github.com/${settings.repository}/commit/${sha})` : 'the version that was live before';
  const preview = previewRunUrl ? `\n\n[See the preview](${previewRunUrl}).` : '';
  return `## ${verb} ${version}\n\n${detail}${preview}\n\nNothing changes until ${settings.owner.login} approves.\n`;
}

export function releaseSummary({ url, sha, detail }) {
  return `## [Open the live site](${url})\n\n${sha ? `Commit \`${sha}\`. ` : ''}${detail}\n\nTo undo this, run the workflow with **rollback** and leave the version empty.\n`;
}

export function workflowUrl(settings) {
  return `https://github.com/${settings.repository}/actions/workflows/release.yml`;
}
