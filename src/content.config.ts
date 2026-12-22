import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
// `import { z } from 'astro:content'` is deprecated, removed in Astro 8 — verified 2026-09-15
// against this repo's installed astro 7.3.2, `node_modules/astro/types/content.d.ts:13-17`.
import { z } from 'astro/zod';

const leetcode = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/leetcode' }),
  schema: z.object({
    leetcodeNumber: z.number(),
    title: z.string().optional(),
    pubDate: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    difficulty: z.enum(['easy', 'medium', 'hard']).default('easy'),
    languages: z.array(z.string()),
    quote: z.string().optional(),
    testsPassed: z.string().optional(),
    complexity: z
      .object({
        time: z.string(),
        space: z.string(),
        timeExplanation: z.string().optional(),
        spaceExplanation: z.string().optional(),
      })
      .optional(),
    performance: z
      .object({
        time: z.number(),
        memory: z.number(),
      })
      .optional(),
  }),
});

export const collections = { leetcode };
