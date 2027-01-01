# Stack and architecture

Verified 2026-09-16 from `package.json` and `bun install` output in a clean worktree at
`34175ae`, after the Workers cutover removed the Next.js tree.

## Stack

- **Runtime / package manager:** bun. Lockfile `bun.lock`, 292 packages, down from 575
  before the cutover dropped Next, React, Tailwind, `@cloudflare/next-on-pages` and `vercel`.
- **Framework:** Astro 7.3.2, `output: 'static'`, with `@astrojs/mdx` 8.0.1 and
  `@astrojs/preact` 6.0.5 / `preact` 10.29.8.
- **Styling:** a hand-written token system in `src/styles/global.css`. No Tailwind and no
  PostCSS plugins, both deleted 2026-09-16. `--accent` and `--accent-2` at the head of
  `:root` are the only two hex literals. Anything else `color-mix`es off them.
- **TypeScript:** 5.x via `astro/tsconfigs/strict`, path alias `@/*` points to the repo root, not `src/`.
- **Other deps:** `date-fns`, `satori` (draws the share images, `src/lib/og/`), and
  `personal-config` pinned as a git dependency (D6) for the survey catalog.
- **Hosting:** Cloudflare Workers with static assets, via `@astrojs/cloudflare` 14.3.1 and
  wrangler `^4.132.0`. Worker name `zacharyshort-com` (`wrangler.jsonc`). The Pages project
  `my-next-app` is retired by this cutover.
- **CI:** the manual release workflow and its tests. See `docs/release.md`.
- **Tests:** none.

## Architecture

1. **Static by default, with exactly two on-demand routes.** Every page is prerendered at build
   time. Only `src/pages/api/profile.ts` and `src/pages/p/[id].ts` set
   `export const prerender = false`, because both need the KV binding. 65 pages in `dist/client`.
2. **Posts are MDX, not TSX.** Each `src/content/leetcode/<slug>.mdx` carries frontmatter
   validated by the zod schema in `src/content.config.ts` (D2). Astro's content layer cannot
   load TSX, which is why the 61 posts were converted on 2026-09-15.
3. **Filename = slug = URL = LeetCode link.** See the leetcode rule in `CLAUDE.md`.
4. **The survey is the only interactive thing on the site.** One Preact island at
   `/personal-config` (`/setup` until 2026-10-16, now a 301) (`client:load`), 30 questions,
   posting to `/api/profile` and reading back from `/p/<id>`. Everything else ships zero client JavaScript.
5. **The deploy artifact is `dist/`.** The adapter writes the resolved Worker config to
   `dist/server/wrangler.json`, filling in `main` and `assets`. That generated file is what
   `wrangler dev` and `wrangler deploy` read, not `wrangler.jsonc` directly.
6. **Trailing slashes are the asset server's business, not Astro's.** `wrangler.jsonc` sets
   `assets.html_handling: "drop-trailing-slash"` so the 61 published URLs are served at their
   canonical, no-slash form, the way the Pages site served them. Astro's own `trailingSlash`
   option cannot do this for prerendered pages (its own types say so). Do not simplify that
   line away. It decides the shape of every indexed URL on the site.
7. **Every page's share image is rendered after the build, in Node.** `Base.astro` points
   `og:image` at `/og/<path>.jpg` (`cardPath`), and the `ogCards` integration in
   `astro.config.mjs` writes those files into `dist/client/og/` once the pages exist, then
   fails the build if any built page names an image it did not write. A new page therefore
   needs an entry in `src/lib/og/cards.ts` or `bun run build` stops and names it. The card list
   reaches the integration as `/og/cards.json`, an endpoint it deletes before the build ends,
   because the pages prerender inside workerd, where sharp and satori cannot load. Do not set
   `prerenderEnvironment: 'node'` to get around that. Tried 2026-10-01, it changes how all of
   the site's CSS compiles (the `-webkit-backdrop-filter` prefix disappears). The card colours
   are read out of `:root` in `global.css`, so re-skinning the site re-skins the cards.
   `/p/<id>` is JSON on purpose and has no card.

## Directory map (full)

| Path | Belongs here | Does not |
|---|---|---|
| `src/pages/` | Route files, including the two on-demand ones | Shared components, post content |
| `src/layouts/` | `Base.astro`, which takes `title` and `description` and emits the canonical link | Route files |
| `src/components/` | Shared `.astro` components; `leetcode/` holds helpers imported by post content | Post content |
| `src/components/survey/` | The Preact island and its CSS, the only `.tsx` in the repo | Anything a static route renders |
| `src/content/leetcode/` | One `.mdx` per solved problem. 61 files | Components, helpers, drafts |
| `src/lib/` | Build-time and request-time helpers: the catalog, the profile store, the short id | React components |
| `src/lib/og/` | The share-image pipeline: card data, layout, render, the build integration, and the subset ttf fonts it paints with | Anything a page renders at request time |
| `src/styles/` | `global.css`, the token system | Component-scoped CSS |
| `public/` | Static assets served from `/`; post images under `public/leetcode/images/` | Generated output |
| repo root | `env.d.ts` (see `docs/agents/gates.md`) | Application code |
