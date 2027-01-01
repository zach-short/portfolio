# Preview and publish

The [Release workflow](https://github.com/zach-short/portfolio/actions/workflows/release.yml) makes a preview link, publishes a previewed version and puts back an earlier one. It works in a phone browser.

## Make a preview

1. Open the [Release workflow](https://github.com/zach-short/portfolio/actions/workflows/release.yml) and select **Run workflow**. Keep the workflow branch on `main`.
2. Keep **preview**. Enter a branch, a pull request number or a GitHub link. Leave it empty for `main`.
3. Open the run when it is done. Its summary has the link and the full commit.

The link works for seven days. A preview has the pages and images only. The survey cannot save an answer there, because a preview has no access to saved profiles.

## Look at a version on this Mac

This works before the setup below and uses no account. It needs git, Node.js and bun.

```bash
bash <(gh api 'repos/zach-short/portfolio/contents/scripts/local-preview' -H 'Accept: application/vnd.github.raw') my-branch
```

Enter a branch or a full commit, then a port if 8787 is in use. The script copies that version into a new temporary folder, builds it and serves it at `http://127.0.0.1:8787`. Press Ctrl-C to stop. The script then removes that folder and no other. The survey saves into the folder, not into the site's data. The build gets a new home folder and no sign-ins. This is not a sandbox: the code of that version runs on your Mac as you. Enter only a version that you trust, not a commit from another person's pull request.

## Publish

1. Merge the change to `main`, then make a preview of `main`.
2. Run the workflow with **production** and the full commit from that preview.
3. Check the commit, then select **Review deployments** and approve `release`.

The workflow publishes the files from the preview. It does not build them again. It refuses a commit without a finished preview, and a build that changes the domains, the saved data bindings or the address rules. Publish such a change with `bun run deploy`.

## Roll back

Run the workflow with **rollback**. Leave the version empty for the version before the live one, or enter the full commit of an earlier release. Approve it as above. Saved profiles do not change.

The approval page says if this workflow did not release the earlier version. The workflow refuses if the live version did not come from its last release. Use the Cloudflare dashboard then.

## From a terminal

Install the shortcut once:

```bash
gh api repos/zach-short/portfolio/contents/scripts/ship -H 'Accept: application/vnd.github.raw' > ~/bin/ship && chmod +x ~/bin/ship
```

```bash
ship portfolio my-branch
ship portfolio publish <full commit>
ship portfolio rollback
```

## Set up once

1. In the Cloudflare account that has the site, create a Worker with the name `portfolio-preview`. Turn on its `workers.dev` preview links.
2. Create two account API tokens with the Workers **Editor** role. Limit one to `portfolio-preview` and the other to `zacharyshort-com`. Give them no other access.
3. Run `ship portfolio setup`. It makes the `preview` and `release` environments, and asks for each token.

Both environments accept only the workflow on `main`. `release` also waits for approval by `zach-short`. The workflow checks these settings each time and stops if one is missing.

An agent that uses the GitHub sign-in of `zach-short` can also approve. GitHub cannot tell the two apart. Agents must not approve a release.
