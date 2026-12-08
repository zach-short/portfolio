<!-- personal-config v0.1.0 · 2026-09-15 · config 8b28a65e · standard v1.0.2 · adapted -->
# portfolio

Zach's portfolio site: Astro 7 static output on Cloudflare Workers, bun, 61 LeetCode posts as MDX
and one Preact survey island. No CI, no tests, no lint.

> **Before writing or editing code, read `docs/conventions-typescript.md` in full.** Not optional,
> not conditional on task size.

> **Before scoping, planning or building a feature, read `docs/AGENT-PRACTICES.md`.** It is the
> process standard. Do not ask how the flow works. (It is gitignored, so it may exist only in
> the main working tree.)

## Rules that get broken

1. Never fix a red build by reaching into Zach's uncommitted changes. If a gate is red because
   of them, say so, name the file, and do not restore, delete or edit around it.
2. Never rename, delete or re-slug a file in `src/content/leetcode/`. The filename is the live
   URL and the leetcode.com link. `roman-to-interger` (typo) 301s to `roman-to-integer`; both
   must keep answering.
3. A green `bunx tsc --noEmit` does not mean the site builds. Run `bun run build` before
   claiming anything.
4. Never pipe a gate into `head`, `tail` or `grep` and read `$?`. Redirect to a file, echo `$?`,
   then read the file.
5. There is no lint gate. `bun run lint` is gone. Do not add one without a decision.
6. No drive-by fixes. Note what you find and raise it.
7. A git command for work in a worktree carries its own `cd` in the same command. Do not
   describe the directory in prose.
8. Ask Zach in one batched message, in chat, in the same turn, before building.

## Gates

Fresh checkout or worktree: `bun install && bun run build`. Then:

```bash
bun run build
```

```bash
bunx tsc --noEmit
```

```bash
bunx wrangler deploy --dry-run -c dist/server/wrangler.json
```

`bun run build` is the real gate, and it only proves the code compiled and content imported.
Anything a screen shows or a URL shape needs a runtime check (`bun run dev`, or `wrangler dev`
for the KV routes). Details: `docs/agents/gates.md`.

## Never do this

- Never run `bun run deploy` or `wrangler deploy` without `--dry-run`. Wrangler is logged in
  and the deploy is real. Print the command; Zach runs it.
- Never create, rename or delete a Cloudflare resource (KV namespace, Worker, custom domain).
  Print the command; Zach runs it.
- Never run `npm publish` here, and `"private": true` is not a guard. Do not rename the package
  (`my-next-app`) and do not remove the `prepublishOnly` script.
- Never rename, delete or re-slug a file in `src/content/leetcode/`.
- Never restore or delete anything in Zach's uncommitted changes to make a gate go green.
- Never `git checkout --` or `git stash` to undo an experiment. Both reach files that are not
  yours, and the stash stack is shared across worktrees. Copy the file aside and restore it
  with `cp`.
- Never run `git add -A` or `git add .`. Stage the files this session changed by name, commit
  them with a short lowercase message, then push. No `Co-Authored-By` trailer and no
  "Generated with" line.
- Do not delete `env.d.ts` (237 KB, unused) on your own; raise it. `HANDOFF.md` and `PASSOFF.md`
  are gitignored: never commit them or list them in a git command.
- Keep `site` in `astro.config.mjs` on `www.zacharyshort.com`. Keep `assets.html_handling:
  "drop-trailing-slash"` in `wrangler.jsonc`. Do not set `prerenderEnvironment: 'node'`.
- A new page needs an entry in `src/lib/og/cards.ts` or the build fails.

## Map

- `src/pages/`: routes. Only `api/profile.ts` and `p/[id].ts` are on-demand (`prerender = false`).
- `src/layouts/Base.astro`, `src/components/` (`survey/` is the only `.tsx`), `src/lib/`,
  `src/lib/og/` (share images), `src/styles/global.css` (tokens), `public/`.
- `src/content/leetcode/*.mdx`: posts, schema in `src/content.config.ts`.
- Deploy artifact: `dist/`, config `dist/server/wrangler.json`. Alias `@/*` is the repo root.
- `HANDOFF.md` (what is true) and `PASSOFF.md` (what is next): work files, main tree only.

## Read when needed

| File | Question it answers |
|---|---|
| `docs/conventions-typescript.md` | How do I write TypeScript here? |
| `docs/AGENT-PRACTICES.md` | How does scoping, planning and building a feature work? |
| `docs/agents/stack-and-architecture.md` | Which versions and deps? How does static, on-demand, MDX, survey, trailing-slash or og-image work? Full directory map? |
| `docs/agents/gates.md` | Which dev server commands exist? Why can a gate lie? How and where does it deploy, which account, which host? |
| `docs/agents/incidents.md` | Why does each rule exist? What happened with the npm publish, the worktree `cd`, the PNGs? Where do HANDOFF and PASSOFF live? |
