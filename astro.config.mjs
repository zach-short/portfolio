// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import mdx from '@astrojs/mdx';
import preact from '@astrojs/preact';
import { ogCards } from './src/lib/og/integration.ts';

export default defineConfig({
  // Without this Astro.site is undefined and Base.astro emits no canonical link at all.
  //
  // **`www`, not the apex.** Verified 2026-09-16: `dig zacharyshort.com A` returns only an SOA —
  // the apex has no A/AAAA/CNAME record and does not resolve, and `curl https://zacharyshort.com/`
  // fails with exit 6 (could not resolve host). The live site is `www.zacharyshort.com`, which is
  // also the only custom domain on the Pages project. Until this was changed every canonical link
  // and every `og:url` on the site named a hostname that does not exist.
  site: 'https://www.zacharyshort.com',
  output: 'static',

  // Item 7 promoted the Worker config over `wrangler.jsonc` on 2026-09-16 and retired the Pages
  // project it used to configure, so the adapter reads the default path and needs no `configPath`.
  //
  // `imageService: 'compile'` is item 10's BD-10, and it is load-bearing rather than cosmetic.
  // @astrojs/cloudflare 14.3.1 defaults this to `'cloudflare-binding'`, whose `transformAtBuild`
  // is false (`dist/utils/image-config.js:3-12`): `<Image>` then copies the original file
  // untouched and defers every resize to the Images binding at request time. Measured
  // 2026-09-16 on the five Furlough captures, that emitted the source PNGs byte for byte —
  // 172–978 KB each, against PLAN.md S-10's 150 KB cap. `'compile'` runs sharp at build time
  // and leaves the runtime service as passthrough, which is what BD-1 assumed all along. Every
  // page here is prerendered, so nothing needs the runtime path. Safe to set now because
  // nothing else on the site uses `astro:assets` (grep over `src/`, 2026-09-16).
  adapter: cloudflare({ imageService: 'compile' }),

  integrations: [mdx(), preact(), ogCards()],

  redirects: {
    '/blog/leetcode/roman-to-interger': '/blog/leetcode/roman-to-integer',
    '/setup': '/personal-config',
  },

  // @tailwindcss/postcss's plugin shape. Item 7 deleted that file on 2026-09-16 — along with
});
