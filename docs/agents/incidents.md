# Incidents behind the rules

The rules in `CLAUDE.md` are short. This file keeps the history that earned them.

The "rules that get broken" list was seeded 2026-09-15 from the Part 0 inventory. It was
rewritten 2026-09-16 by the Workers cutover, which deleted most of the files the original
entries pointed at. Replace an entry with a real incident the first time one happens.

## Zach's uncommitted changes

The seeding incident is closed and the rule is what outlives it. On 2026-09-15 the checkout
carried uncommitted deletions of two PNGs that a post imported, so `bun run build` exited 1
before reaching anything a session wrote. He decided the images come back (`PLAN.md` §0.1,
`HANDOFF` step 3). Standing rule: when a gate is red because of something in his uncommitted
work, say so and name the file. Do not restore, delete or edit your way around it. He
decides; you report.

## The leetcode slugs

The filename is the published URL (`src/pages/blog/leetcode/[slug].astro`) and the outbound
link to leetcode.com. `roman-to-interger` is a typo and an indexed URL. Since 2026-09-15 it is
served by a 301 to `roman-to-integer` (D10), and both must keep answering.

## Wrong directory in a git command (rule earned 2026-09-16)

Item 7 was built on branch `item7-cutover` in `.claude/worktrees/item7-cutover`, and its
hand-back put the directory in prose above the git commands. Both were run from the main tree
instead, and both failed on exactly `wrangler.worker.jsonc` and `src/env.d.ts`, the two files
item 6 created in `34175ae`, which do not exist on `astro-rebuild`. Every other path existed in
both trees, so the error named only those two and looked like a git problem rather than a
wrong-directory problem. The danger is the near miss: had the paths all happened to exist in
both trees, the command would have run clean against the wrong branch. Prefix the `cd` in the
same command, do not describe it.

## The accidental npm publish (2026-09-16)

npm is logged in as `zach-short` from 2026-09-16. That day a publish meant for
`~/Developer/zach-short/personal-config` was run here instead. npm 11.19.0 ignored
`package.json`'s `"private": true`, packed 123 files, 571.8 kB of this repo and sent it to the
registry as `my-next-app@0.1.0`. The only thing that stopped it was a stranger owning that name
(`pavankumar_2211`, 2023-12-10), so the registry refused the version.

Two consequences, both deliberate. First, `package.json`'s `name` is still `my-next-app` even
though nothing here is a Next app. Verified 2026-09-16 that `zacharyshort-com` is free on the
registry, so renaming to it would delete the collision that saved this repo. Second, a
`prepublishOnly` script now exits 1, which guards regardless of the name. Do not rename the
package and do not remove that script.

## Work files

`HANDOFF.md` holds what is true: environment, settled decisions, the step log. Read it first.
`PASSOFF.md` holds what is next, one standalone prompt per item. Both are gitignored globally
(`~/.config/git/ignore:5-6`), so they live only in the main working tree, not in any worktree,
and never in a commit. Edit them at `/Users/zachshort/Developer/zach-short/portfolio/`, and
never list them in a git command.
