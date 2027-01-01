# Gates, dev servers and how the site ships

Every command below was run once in a clean worktree at `34175ae` on 2026-09-16 before it was
written here.

## Commands

Fresh checkout or new worktree. Run this before believing any gate:

```bash
bun install && bun run build
```

Gates:

```bash
bun run build
```

```bash
bunx tsc --noEmit
```

```bash
bunx wrangler deploy --dry-run -c dist/server/wrangler.json
```

Dev server, plain Astro, no KV binding:

```bash
bun run dev
```

A real Worker, with the KV binding, which is what the two on-demand routes need:

```bash
bunx wrangler dev -c dist/server/wrangler.json --port 8788 --persist-to ./.wrangler/state
```

`bun run build` is the real gate, and it is a smaller claim than it used to be. See below.

## Gates that lie

- **`bun run build` typechecks almost nothing.** It is `astro build`. No `astro check` is
  installed, so a green build means it compiled and every content file imported. That last
  part is real and worth having: a content file that throws at import fails the build rather
  than silently 404ing.
- **`bunx tsc --noEmit` exits 0 over a program that may not contain what you think.** Check with
  `--listFiles` rather than assuming. A type check that sees nothing also exits 0.
- **A gate piped into `head`, `tail` or `grep` reports the pipe's exit code.** Verified
  2026-09-15: `bunx tsc --noEmit | head -40` printed two real errors and reported `exit=0`.
- **`env.d.ts` is no longer load-bearing, and the rule that used to sit here said the opposite.**
  It is 237 KB of generated Cloudflare types for the retired Pages project. Verified 2026-09-16:
  `tsconfig.json` excludes it, nothing in the program references `CloudflareEnv`, and
  `bunx tsc --noEmit` exits 0. The live binding types are hand-written in `src/env.d.ts`
  instead. It survives only because deleting it was outside the cutover's confirmed scope.
  Raise it rather than deleting it on your own. If you ever do regenerate it,
  `bun run cf-typegen` rewrites the whole file and buries the real diff.
- **A green build says nothing about the URL shape.** The cutover found that Workers' default
  `auto-trailing-slash` inverted the trailing-slash convention against the Pages site. Every
  one of the 61 indexed URLs would have gained a redirect hop, with the build green throughout.
  Only `curl -sI` against a real `wrangler dev` catches that class of thing.
- **"Gates green" is a small claim here.** There are no tests and no runtime checks. Anything a
  screen shows needs a runtime entry walked, and you can walk one yourself: the desktop app's
  browser drives `wrangler dev` fine.

## How it ships

Merged is not shipped. A push does not deploy. `docs/release.md` describes the manual release workflow.
Verified 2026-09-16 with `bunx wrangler pages project list`: the Pages project was not wired to
the GitHub repo (`Git Provider: No`), so pushing has never published this site. That was an
open worry from 2026-09-15 and it is now closed.

A person can also deploy by hand with `bun run deploy`, which is now `wrangler deploy`. `bunx wrangler
whoami` returns an authenticated OAuth token with `workers (write)`, so that command from this
machine publishes for real. The token must belong to the account that owns the Worker,
`29c95ba6869e6c4cf5e070ff6979b795`. On 2026-12-07 wrangler was logged in to the US DEED account
(`cdcf93b3…`), and `bun run deploy` failed with `Authentication error [code: 10000]` after the
build. `bunx wrangler whoami` shows the account. `wrangler logout` and `wrangler login` switch it.

The site's canonical host is `www.zacharyshort.com`: `site` in `astro.config.mjs` names it,
so every canonical link and share image URL points there. The apex `zacharyshort.com` had no DNS
record when this was first written (2026-09-16). Since then it has become a custom domain of the
Worker: verified 2026-12-07, `wrangler deploy` lists both domains, `dig` returns Cloudflare
addresses for both, and the apex answers 200 with the same pages, not a redirect. Their canonical
link still names `www`, so search engines get one URL. Keep `site` on `www`: changing it to the
apex would move the canonical URL of every indexed page.
