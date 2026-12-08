import { getCollection, type CollectionEntry } from 'astro:content';

import { formatSlug } from '@/src/lib/format-slug';
import type { Card } from '@/src/lib/og/card';
import { firstSentence } from '@/src/lib/og/text';
import { hasStory, projects, storyPath, type Project } from '@/src/lib/projects';
import { PAGE } from '@/src/lib/setup-copy';
import { site } from '@/src/site';

type Post = CollectionEntry<'leetcode'>;

// The file on disk of the art at the head of a project's page. A project with no backdrop gets
// a share card without a picture. Astro serves an imported image as a Proxy whose `get` trap
// answers `fsPath` and whose `has` trap does not, so an `in` check says no where a read says yes.
// Its own types leave the property out. The render step needs the original, not the hashed copy
// the page serves, and a `/_astro/` URL does not exist yet when this list is built.
function artFile(project: Project): string | undefined {
  if (!project.backdrop) return undefined;
  const { fsPath } = project.backdrop as ImageMetadata & { fsPath?: string };
  if (fsPath) return fsPath;
  throw new Error(`og cards: no file path on the backdrop of "${project.slug}"`);
}

const titleCase = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

// No picture: the home page is a list of names and shows none.
function homeCard(): Card {
  return {
    path: '/',
    eyebrow: site.name,
    // The h1 in `pages/index.astro`. Kept in step by hand: the page's copy is not importable.
    title: 'Apps and developer tools I built and ship.',
    chips: projects.map((project) => project.title),
  };
}

function projectCard(project: Project): Card {
  return {
    path: storyPath(project) ?? `/projects/${project.slug}`,
    eyebrow: 'Project',
    title: project.title,
    blurb: project.cardLine ?? firstSentence(project.blurb),
    chips: project.tech,
    art: artFile(project),
  };
}

function postCard(post: Post): Card {
  const { leetcodeNumber, difficulty, languages, tags, complexity } = post.data;
  return {
    path: `/blog/leetcode/${post.id}`,
    eyebrow: `LeetCode · #${leetcodeNumber} · ${titleCase(difficulty)}`,
    title: post.data.title ?? formatSlug(post.id),
    mono: complexity ? `${complexity.time} time · ${complexity.space} space` : undefined,
    chips: [...languages, ...tags],
    figure: String(leetcodeNumber),
  };
}

function leetcodeIndexCard(posts: Post[]): Card {
  const count = (level: string) => posts.filter((post) => post.data.difficulty === level).length;
  return {
    path: '/blog/leetcode',
    eyebrow: 'Blog · LeetCode',
    title: 'LeetCode Solutions',
    blurb: `${posts.length} problems solved and written up.`,
    chips: ['easy', 'medium', 'hard'].map((level) => `${count(level)} ${level}`),
    figure: String(posts.length),
  };
}

const blogCard: Card = {
  path: '/blog',
  eyebrow: 'Blog',
  title: 'Blog',
  blurb: 'LeetCode solutions and write-ups.',
};

// personal-config's page keeps the survey's card: it was `/setup` until 2026-10-16, and its
// title and line are the survey's settled copy (setup-tracks DESIGN.md §7.1).
const setupCard: Card = {
  path: '/personal-config',
  eyebrow: PAGE.eyebrow,
  title: PAGE.title,
  blurb: PAGE.lede,
  // The command `PAGE.noscript` tells a visitor to run when they would rather skip the page.
  mono: 'npx personal-config setup',
};

// `/privacy` exists for the Google OAuth consent screen of home-agent (the page says why); a
// card so the build's every-page check passes, not because anyone shares the link.
const privacyCard: Card = {
  path: '/privacy',
  eyebrow: 'Privacy',
  title: 'home-agent privacy policy',
  blurb: 'A personal mail and calendar assistant that keeps everything on one machine.',
};

/**
 * Every page that has a share image, as data. This is the one list: the endpoint serialises it
 * for the build step, which renders each entry and then checks every built page against the
 * files it wrote, so a page missing from here fails the build rather than shipping a broken link.
 */
export async function getCards(): Promise<Card[]> {
  const posts = await getCollection('leetcode');
  return [
    homeCard(),
    setupCard,
    blogCard,
    privacyCard,
    leetcodeIndexCard(posts),
    ...posts.map(postCard),
    // Every story page but the one `setupCard` already draws, since one path gets one card.
    ...projects.filter((project) => hasStory(project) && storyPath(project) !== setupCard.path).map(projectCard),
  ];
}
