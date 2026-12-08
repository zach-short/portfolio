// The one description of a project on this site (PLAN.md BD-3). The home page and the story
// page both read it; nothing else describes a project, but a share image the blurb does not fit
// shows a shorter form of it (`cardLine`). The eight blurbs were rewritten plainly
// on 2026-12-06 at Zach's request ("An iOS and Mac app to block apps on a schedule and with an
// NFC tag" was his model), and every frame's eyebrow, headline and sub after them, so none of
// this copy comes from docs/incomplete/project-stories/DESIGN.md any more. The terminal
// transcripts are unchanged: they are real output.
import furlough01 from '@/src/assets/projects/furlough/01.png';
import furlough02 from '@/src/assets/projects/furlough/02.png';
import furlough03 from '@/src/assets/projects/furlough/03.png';
import furlough04 from '@/src/assets/projects/furlough/04.png';
import furlough05 from '@/src/assets/projects/furlough/05.png';
import ezh01 from '@/src/assets/projects/ezhomesteading/01.png';
import ezh02 from '@/src/assets/projects/ezhomesteading/02.png';
import ezh03 from '@/src/assets/projects/ezhomesteading/03.png';
import ezh04 from '@/src/assets/projects/ezhomesteading/04.png';
import pdfmailer01 from '@/src/assets/projects/pdfmailer/01.png';
import pdfmailer02 from '@/src/assets/projects/pdfmailer/02.png';
import pdfmailer03 from '@/src/assets/projects/pdfmailer/03.png';
import pdfmailer04 from '@/src/assets/projects/pdfmailer/04.png';
import pdfmailer05 from '@/src/assets/projects/pdfmailer/05.png';
import pdfmailerCover from '@/src/assets/projects/pdfmailer/cover.png';
import wk01 from '@/src/assets/projects/wk/01.png';
import pc01 from '@/src/assets/projects/personal-config/01.png';
import kessik01 from '@/src/assets/projects/kessik/01.png';
import kessik02 from '@/src/assets/projects/kessik/02.png';
import kessik03 from '@/src/assets/projects/kessik/03.png';
import kessik04 from '@/src/assets/projects/kessik/04.png';
import kessik05 from '@/src/assets/projects/kessik/05.png';
import automachy01 from '@/src/assets/projects/automachy/01.png';
import automachy02 from '@/src/assets/projects/automachy/02.png';
import automachy03 from '@/src/assets/projects/automachy/03.png';
import automachy04 from '@/src/assets/projects/automachy/04.png';
import automachyCover from '@/src/assets/projects/automachy/cover.png';
import furloughBackdrop from '@/src/assets/projects/furlough/backdrop.png';
import ezhBackdrop from '@/src/assets/projects/ezhomesteading/backdrop.png';
import emoneyBackdrop from '@/src/assets/projects/emoney/backdrop.png';
import pdfmailerBackdrop from '@/src/assets/projects/pdfmailer/backdrop.png';
import wkBackdrop from '@/src/assets/projects/wk/backdrop.png';
import kessikBackdrop from '@/src/assets/projects/kessik/backdrop.png';
import automachyBackdrop from '@/src/assets/projects/automachy/backdrop.png';
import buyInBackdrop from '@/src/assets/projects/buy-in/backdrop.png';
import deedBackdrop from '@/src/assets/projects/us-deed/backdrop.png';
import pcBackdrop from '@/src/assets/projects/personal-config/backdrop.png';
import agentStatusBackdrop from '@/src/assets/projects/agent-status/backdrop.png';

/**
 * A drawn picture for a card, in place of its capture: a simplified screen or a diagram that shows
 * only the part the card talks about. Each id is one component in `src/components/art/`.
 */
export type ArtId =
  | 'furlough-block'
  | 'furlough-nfc'
  | 'furlough-limits'
  | 'furlough-delay'
  | 'furlough-shield'
  | 'wk-new'
  | 'wk-setup'
  | 'wk-gc'
  | 'wk-land'
  | 'wk-hooks'
  | 'buyin-table'
  | 'buyin-settle'
  | 'buyin-bar'
  | 'buyin-results'
  | 'deed-map'
  | 'deed-build'
  | 'deed-admin'
  | 'deed-release'
  | 'pc-profile'
  | 'pc-preview'
  | 'pc-auto'
  | 'pc-undo'
  | 'pc-doctor'
  | 'kessik-sessions'
  | 'kessik-remote'
  | 'kessik-keys'
  | 'kessik-prompt'
  | 'kessik-preview'
  | 'kessik-search'
  | 'pdf-convert'
  | 'pdf-preview'
  | 'pdf-lists'
  | 'pdf-open'
  | 'pdf-own'
  | 'as-tabline'
  | 'as-next'
  | 'as-notify'
  | 'as-picker'
  | 'as-flow'
  | 'ezh-loop'
  | 'ezh-radius'
  | 'ezh-listing'
  | 'ezh-sell'
  | 'em-room'
  | 'em-pay'
  | 'em-buy'
  | 'em-offer'
  | 'em-kick'
  | 'am-round'
  | 'am-board'
  | 'am-minigames'
  | 'am-players';

/**
 * The diagram at the top of a project page (`src/components/art/overview.astro`): what goes in,
 * the product with its parts, and what comes out. Every fact in it comes from the same sources as
 * the project's copy below it.
 */
export interface Overview {
  from: { title: string; items: string[] };
  core: { label: string; parts: string[] };
  to: { title: string; items: string[] };
}

/** One panel of a story: the copy on the left, the screen that proves it on the phone. */
export interface Frame {
  eyebrow: string;
  headline: string;
  sub: string;
  /** A real capture of the product (D4). Its `alt` is the headline — BD-8. Phone stories only. */
  screen?: ImageMetadata;
  /**
   * A terminal story's panel: real output from the tool, run against a throwaway repo under a
   * stand-in home folder. A line that starts with `$ ` is a command the reader types.
   */
  terminal?: { title: string; body: string };
  /** When set, the card draws this in place of `screen` or `terminal`. The hero still uses them. */
  art?: ArtId;
}

export interface Project {
  /** Published at `/projects/<slug>` the moment Zach deploys, and only redirectable after — BD-2. */
  slug: string;
  title: string;
  /**
   * Two or three words for the home page's index row and the project page's label. Added
   * 2026-12-06 with the mono redesign, whose home page lists titles only; Zach saw these on the
   * "Portfolio redesign directions" canvas before they went in.
   */
  tag: string;
  blurb: string;
  /**
   * The description on the share image, for a project whose first blurb sentence is cut there:
   * the image has two lines of 640 px beside the art. A shorter form of that sentence, in its
   * own words and with no new fact.
   */
  cardLine?: string;
  tech: string[];
  /**
   * Where a reader can get the thing. Optional since 2026-10-16 because wk has no public home
   * yet (its repo is private), and a link a reader cannot open is worse than none.
   */
  link?: string;
  /** Per project, because Furlough's link is a store page and not a site — Zach, 2026-09-16. */
  linkLabel?: string;
  /** The public source repository, shown on the story page beside the main link. */
  source?: string;
  /**
   * The story's own path when it is not `/projects/<slug>`. wk answers at `/wk`, and
   * personal-config's story heads the page that was `/setup`, which also carries the survey.
   */
  page?: string;
  /**
   * Five (D8); S-1 is this array's length and is written nowhere else. Empty means the story
   * is not built yet: the project gets a home-page card and no `/projects/<slug>` page.
   */
  frames: Frame[];
  /**
   * `phone` (the default) shows each frame's `screen` on a phone. `terminal` is for command-line
   * tools, which have no phone screen: each frame's `terminal` shows in a wide window instead.
   * `desktop` is for a web app captured at desktop width: each frame's `screen` shows in a
   * browser window.
   */
  display?: 'phone' | 'terminal' | 'desktop';
  /**
   * A phone-shaped picture for a story that has no `screen`s. Nothing reads it since 2026-12-08:
   * the home page shows no pictures, and a share image shows the `backdrop`.
   */
  cover?: ImageMetadata;
  /**
   * The diagram at the top of the project page. Since 2026-12-07 every page heads with one in
   * place of its captures, and it is never the same drawing as one of the cards (Zach).
   */
  overview: Overview;
  /**
   * How the page lays out its frames, so pages next to each other do not look the same. `grid`
   * (the default) is two columns of cards. `rows` is one full-width row for each frame, with the
   * picture on alternate sides. `staggered` is rows of one wide and one narrow card, the wide one
   * on alternate sides. `tabs` lists the headlines beside one large picture of the chosen frame.
   */
  layout?: 'grid' | 'rows' | 'staggered' | 'tabs';
  /**
   * How the page's head is set, so a project page shows what kind of thing it is before a word
   * is read. `center` (the default) sets the name large and italic in the middle of an open
   * screen. `left` sets it upright against the left edge, with the facts in a column beside the
   * blurb. `prompt` is for a tool a reader types: the name is set in the mono face after a
   * prompt and is typed in when the page loads.
   */
  hero?: 'center' | 'left' | 'prompt';
  /**
   * One sentence of opinion under the name: why the thing exists, in Zach's words. The blurb
   * says what it is. Optional, and a project with none shows the blurb alone. The four set on
   * 2026-12-07 are sentences from the copy this site had before the plain rewrite of 2026-12-06.
   */
  line?: string;
  /**
   * A picture from the project's own art, shown dim behind the name: the app icon, an
   * illustration from the product, or the mark of the thing. A capture of a screen was tried
   * first (2026-12-07) and read as noise, because a screen is mostly small text. Each file is
   * `backdrop.png` in the project's asset folder: the light parts of the source in white on a
   * clear ground, so the page only dims it. The project's share image shows the same file
   * (`og/cards.ts`). `scripts/backdrops.py` makes the files and names the source of each one in
   * that project's own repository. Three are drawn and not taken from a file. The capture of
   * the real wk hive is mostly small labels, and personal-config and agent-status.nvim have no
   * picture in their repositories, so each of those two is a mark of what the tool shows.
   */
  backdrop?: ImageMetadata;
}

// Furlough's five are frames 1, 2, 6, 8 and 10 of its ten (D8), renumbered 01–05 in source
// order.
const furlough: Project = {
  layout: 'rows',
  slug: 'furlough',
  hero: 'left',
  backdrop: furloughBackdrop,
  line: 'The app blocker with no unblock button.',
  title: 'Furlough',
  tag: 'iOS app blocker',
  blurb:
    'An iOS and Mac app that blocks apps on a schedule or with an NFC tag. Set a daily time limit for each app, and any change that loosens a rule waits a day.',
  tech: ['Swift', 'iOS', 'macOS'],
  link: 'https://apps.apple.com/app/id6810006594',
  linkLabel: 'On the App Store',
  overview: {
    from: { title: 'Your rules', items: ['A schedule', 'A daily time limit for each app', 'A paired NFC tag'] },
    core: { label: 'Furlough', parts: ['iOS', 'macOS'] },
    to: { title: 'What happens', items: ['The apps you picked are blocked', 'The block screen names the rule', 'Loosening a rule waits a day'] },
  },
  frames: [
    {
      eyebrow: 'Blocking',
      headline: 'Block the apps you pick',
      art: 'furlough-block',
      sub: 'Choose the apps to block. Furlough blocks them when their time runs out or their schedule starts.',
      screen: furlough01,
    },
    {
      eyebrow: 'NFC tag',
      headline: 'Lock and unlock with an NFC tag',
      art: 'furlough-nfc',
      sub: 'Tap to lock. Only the NFC tag you paired can unlock it, so you can leave the tag at home.',
      screen: furlough02,
    },
    {
      eyebrow: 'Time limits',
      headline: 'Daily time limits for each app',
      art: 'furlough-limits',
      sub: 'Give each app a set amount of time per day and use it whenever you want.',
      screen: furlough03,
    },
    {
      eyebrow: 'Rule changes',
      headline: 'Loosening a rule takes a day',
      art: 'furlough-delay',
      sub: 'Making a rule stricter applies right away. Making it looser waits for the delay you set, and you can cancel it while it waits.',
      screen: furlough04,
    },
    {
      eyebrow: 'Block screen',
      headline: 'The block screen',
      art: 'furlough-shield',
      sub: 'A blocked app shows which rule closed it and what would open it, with one button to close it.',
      screen: furlough05,
    },
  ],
};

// EZHomesteading ships **four** frames, not five. DESIGN §7.4's fallback 4' — "A neighborhood
// stand", whose sub-line ends "and whatever the growers around them dropped off" — was cut by
// Zach on 2026-09-16 after P2 walked all eight store pages reachable from the market feed and
// found every listing on each one attributed to that store itself: nothing public shows a
// stand carrying another grower's goods, and PLAN §5 H2 says a claim that fails its check is
// cut, never softened. The evidence is PLAN.md §5.1; it is not restated here, because G12 bans
// this file from carrying the two words the stores' own badges use. Recorded as an `As built:`
// under D4, which already allows a four-frame story. The surviving fallbacks keep their design
// numbers in the docs (3', 5') and ship here as frames 3 and 4.
const ezhomesteading: Project = {
  slug: 'ezhomesteading',
  hero: 'center',
  line: 'Food from down the road.',
  backdrop: ezhBackdrop,
  title: 'EZHomesteading',
  tag: 'Local food marketplace',
  blurb:
    'A marketplace for buying produce from people who grow food nearby. A web and mobile app with a Go backend.',
  // DESIGN §7.2's table, which the blurb's "on a Go backend" agrees with. Its note calls these
  // "the existing ones (src/pages/index.astro:12,18)" and that note is wrong about line 12,
  // which still reads MongoDB — the table is the copy, so the table wins. Raised, not fixed.
  tech: ['Next.js', 'Expo', 'Go'],
  link: 'https://ezhomesteading.com',
  linkLabel: 'Go to site',
  overview: {
    from: { title: 'Growers', items: ['List extra produce', 'A photo, a price and a pickup place'] },
    core: { label: 'EZHomesteading', parts: ['Next.js web app', 'Expo mobile app', 'Go backend'] },
    to: { title: 'Buyers', items: ['See the stands near them first', 'Pick up close to home'] },
  },
  frames: [
    {
      eyebrow: 'Overview',
      headline: 'Produce from local growers',
      art: 'ezh-loop',
      sub: 'People who grow food at home sell their extra produce, and you pick it up nearby.',
      screen: ezh01,
    },
    {
      eyebrow: 'Market',
      headline: 'Browse stands near you',
      art: 'ezh-radius',
      sub: 'Set your location and how far you will travel. The feed shows the stands inside that area first.',
      screen: ezh02,
    },
    {
      eyebrow: 'Listings',
      headline: 'Every listing shows the grower',
      art: 'ezh-listing',
      sub: 'Each listing names who grew it and where to pick it up.',
      screen: ezh03,
    },
    {
      eyebrow: 'Selling',
      headline: 'List your extra produce',
      art: 'ezh-sell',
      sub: 'Add a photo, a price and a pickup place to put it up for sale.',
      screen: ezh04,
    },
  ],
};

// E-Money's story was added 2026-12-07 at Zach's request, drawn instead of captured: every real
// screen needs a live room (DESIGN G13). The facts are from DESIGN G14 (the frontend's component
// tree and the backend README, read 2026-09-16) and the emoney archive's kick-player notes (the
// banker's BANK, FREEZE and AUCTION choices, on `main` and deployed 2026-09-25). This builds
// `/projects/emoney`, whose slug is permanent from its first deploy (BD-2).
const emoney: Project = {
  layout: 'staggered',
  slug: 'emoney',
  hero: 'left',
  backdrop: emoneyBackdrop,
  line: 'A Monopoly bank that never runs out of bills.',
  title: 'E-Money',
  tag: 'Multiplayer bank',
  blurb:
    "A Monopoly bank that runs on everyone's phone. Join with a room code and pay other players in real time.",
  tech: ['Go', 'WebSocket', 'Next.js'],
  link: 'https://emoney.club',
  linkLabel: 'Go to site',
  overview: {
    from: { title: "Each player's phone", items: ['Join with a room code', 'Pay, request rent, buy and make offers'] },
    core: { label: 'The room', parts: ['Go and Gin', 'One WebSocket per room'] },
    to: { title: 'Every phone in the room', items: ['Balances update at once', 'Properties show on each player card'] },
  },
  frames: [
    {
      eyebrow: 'Rooms',
      headline: 'Join a game with a room code',
      art: 'em-room',
      sub: 'One player creates a room. Everyone else joins it on their own phone with the code, a name and a colour.',
    },
    {
      eyebrow: 'Payments',
      headline: 'Pay anyone in the room',
      art: 'em-pay',
      sub: 'Pay rent, request it, or send any amount to another player. Every phone in the room updates at once.',
    },
    {
      eyebrow: 'Properties',
      headline: 'Buy properties from the bank',
      art: 'em-buy',
      sub: 'Buy a property from the bank and it shows on your player card, with the rest of your properties.',
    },
    {
      eyebrow: 'Offers',
      headline: 'Make offers to other players',
      art: 'em-offer',
      sub: 'Offer to trade with another player. They accept the offer or turn it down.',
    },
    {
      eyebrow: 'The banker',
      headline: 'The banker can remove a player',
      art: 'em-kick',
      sub: "The player's properties go back to the bank, stay frozen, or go up for an auction that the banker closes.",
    },
  ],
};

// PDF Mailer was added 2026-10-05 and is the one project here whose copy was picked in chat, not
// read from DESIGN §7: Zach chose the plain register for the blurb and the headlines. Its five
// captures are of the app running on localhost against a local Supabase, signed in as a test
// account with made-up addresses and a generated PDF — nothing in them is a real person's data.
// The slug has no hyphen, like the other three, and is permanent from the first deploy (BD-2).
const pdfmailer: Project = {
  layout: 'tabs',
  slug: 'pdfmailer',
  hero: 'center',
  backdrop: pdfmailerBackdrop,
  title: 'PDF Mailer',
  tag: 'Web app',
  blurb:
    'A web app that turns a PDF into an email. Each page becomes an image in a new message in Gmail, Outlook, Yahoo or your mail app.',
  tech: ['Next.js', 'Supabase', 'PDF.js'],
  link: 'https://pdfmailer.app',
  linkLabel: 'Go to site',
  display: 'desktop',
  cover: pdfmailerCover,
  overview: {
    from: { title: 'You bring', items: ['A PDF', 'A saved contact list'] },
    core: { label: 'PDF Mailer', parts: ['Each page becomes an image', 'Email preview'] },
    to: { title: 'Opens in', items: ['Gmail', 'Outlook', 'Yahoo', 'Your mail app'] },
  },
  frames: [
    {
      eyebrow: 'Overview',
      headline: 'Turn a PDF into an email',
      art: 'pdf-convert',
      sub: 'Each page shows in the body of the email instead of as an attachment.',
      screen: pdfmailer01,
    },
    {
      eyebrow: 'Preview',
      headline: 'Preview the email',
      art: 'pdf-preview',
      sub: 'See the finished email with every page in the body before you save it.',
      screen: pdfmailer02,
    },
    {
      eyebrow: 'Contact lists',
      headline: 'Save contact lists',
      art: 'pdf-lists',
      sub: 'Each list keeps its own To, Cc and Bcc addresses.',
      screen: pdfmailer03,
    },
    {
      eyebrow: 'Sending',
      headline: 'Open it in your mail app',
      art: 'pdf-open',
      sub: 'Gmail, Outlook, Yahoo or your desktop mail app opens with the recipients and subject filled in. Paste the email and send.',
      screen: pdfmailer04,
    },
    {
      eyebrow: 'Your account',
      headline: 'Sends from your own email',
      art: 'pdf-own',
      sub: 'No sending service is in between, so replies come straight to you.',
      screen: pdfmailer05,
    },
  ],
};

// wk and personal-config were added 2026-10-16 and brought up to date 2026-10-20, to wk's
// README and the 0.9.0 source of personal-config. Nothing here says why they were built or how
// well they work; that is Zach's to write. They are command-line tools, so their stories use
// `display: 'terminal'` and show their own output, not a phone. Each panel is a real run against
// a throwaway repo under a stand-in home folder, so no real repo, file content or private path is
// in it. Where a line was trimmed it was cut whole, never reworded; the demo repo's path is
// shortened to ~/code/demo.
//
// wk's repo is private on 2026-10-20, so it has no `link` and no `source`. Making it public is
// one line here: `source: 'https://github.com/zach-short/wk'` (and a `link` if the CTA should
// show too).
const wk: Project = {
  layout: 'rows',
  slug: 'wk',
  hero: 'prompt',
  backdrop: wkBackdrop,
  line: 'Warm git workspaces for parallel coding agents.',
  title: 'wk',
  tag: 'Git worktree CLI',
  blurb:
    'A CLI that makes git worktrees for running several coding agents at once, with the dependencies already installed.',
  cardLine: 'A CLI that makes git worktrees for coding agents, with the dependencies installed.',
  tech: ['Go', 'Bubble Tea', 'APFS'],
  page: '/wk',
  display: 'terminal',
  cover: wk01,
  overview: {
    from: { title: 'You run', items: ['wk new 21'] },
    core: { label: 'wk', parts: ['A template with node_modules', 'Copied, not installed again'] },
    to: { title: 'You get', items: ['A worktree on branch wk/21', 'One for each coding agent'] },
  },
  frames: [
    {
      eyebrow: 'New worktree',
      headline: 'Create a worktree with one command',
      art: 'wk-new',
      sub: 'wk new 21 makes a worktree on branch wk/21 and copies node_modules from a template, so nothing is installed again.',
      terminal: {
        title: '~/code/demo · wk new',
        body: `$ cd "$(wk new 21)"
wk: worktree add --no-checkout         0.02s
wk: clone node_modules                 0.00s
wk: checkout                           0.01s
wk: skip the post-clone commands: the clones were made at this commit
$ pwd
~/code/demo/.claude/worktrees/wk-21`,
      },
    },
    {
      eyebrow: 'Setup',
      headline: 'Guided setup or defaults',
      art: 'wk-setup',
      sub: 'wk finds the manifests, lockfiles and .env files in a repo and asks which to use. wk setup --yes uses the defaults with no questions.',
      terminal: {
        title: '~/code/demo · wk setup --yes',
        body: `$ wk setup --yes
wk setup: base main
wk setup: clone dir node_modules
~/.wk/demo.toml
$ wk config show | head -6
# ~/.wk/demo.toml (found)
[template]
  path = ".claude/worktrees/wk-template"
  refresh_on = ""
  follow_base = true
  clone_dirs = ["node_modules"]`,
      },
    },
    {
      eyebrow: 'Cleanup',
      headline: 'Removes finished worktrees',
      art: 'wk-gc',
      sub: 'wk removes a worktree only when it is clean, idle and already merged into the base branch, and it shows the reason for each one.',
      terminal: {
        title: '~/code/demo · wk gc',
        body: `$ wk gc
kept, run /land-worktrees  .claude/worktrees/wk-21        it changed 0 minutes ago and a session may still be in it; 1 changed path
skip                       .claude/worktrees/wk-template  the wk template
skip                       .claude/worktrees/wk-trial     the wk gate trial; the landing worker reuses it
0 of 3 removable; dry run, nothing removed (wk gc --apply removes them)`,
      },
    },
    {
      eyebrow: 'Landing',
      headline: 'A queue for merging agent work',
      art: 'wk-land',
      sub: 'Agents run wk submit instead of git commit. wk runs the checks once on the final result and merges only if they pass.',
      terminal: {
        title: '~/code/demo · wk submit',
        body: `$ wk submit -m "add the page"
wk: includes page.txt
5fa624343778
$ wk status
landing.enabled = true
last gate run: green, 5fa624343778 on tree 5f8adee0a2ef
  page pass (0.0s)
5fa624343778  landed  ~/code/demo/.claude/worktrees/wk-21  add the page
  commit: 17f9d6624afa995fd06ec4475ae8099314821108
  reason: gates: page pass
$ git log --oneline
17f9d66 add the page
c526dfb init`,
      },
    },
    {
      eyebrow: 'Claude Code',
      headline: 'Claude Code hooks',
      art: 'wk-hooks',
      sub: 'wk hooks install makes every Claude Code worktree come from the template and marks finished subagent worktrees for cleanup.',
      terminal: {
        title: '~/code/demo · wk hooks install',
        body: `$ wk hooks install
~/code/demo/.claude/settings.local.json: updated
~/code/demo/.claude/worktrees/wk-template/.claude/settings.local.json: updated
$ jq '.hooks | keys' .claude/settings.local.json
[
  "PreToolUse",
  "SubagentStop",
  "WorktreeCreate",
  "WorktreeRemove"
]`,
      },
    },
  ],
};

// The page at `/personal-config` was the survey at `/setup` until 2026-10-16; `/setup` now
// redirects to it (astro.config.mjs). The story heads that page and the survey follows it.
const personalConfig: Project = {
  layout: 'staggered',
  slug: 'personal-config',
  hero: 'prompt',
  backdrop: pcBackdrop,
  title: 'personal-config',
  tag: 'Agent setup CLI',
  blurb:
    'A CLI on npm that sets up the docs and rules that coding agents read in your repos.',
  tech: ['TypeScript', 'Node', 'Bun'],
  link: 'https://www.npmjs.com/package/personal-config',
  linkLabel: 'On npm',
  source: 'https://github.com/zach-short/personal-config',
  page: '/personal-config',
  display: 'terminal',
  cover: pc01,
  overview: {
    from: { title: 'Your answers', items: ['A Light, Medium, Heavy or Writing preset', 'Saved as a profile'] },
    core: { label: 'personal-config', parts: ['A CLI on npm'] },
    to: { title: 'In each repo', items: ['The docs and rules that coding agents read'] },
  },
  frames: [
    {
      eyebrow: 'Profiles',
      headline: 'Save your answers as a profile',
      art: 'pc-profile',
      sub: 'Start from the Light, Medium, Heavy or Writing preset and apply the same answers to many folders.',
      terminal: {
        title: '~/code · personal-config profile',
        body: `$ personal-config profile new light light
This run would write:

~/.config/personal-config/profiles
  light.json  — profile "light"  [new]

1 file(s) to write, 0 to remove, 0 already current.

Wrote 1 file(s).
$ personal-config profile list
light                light — up to sonnet, 0 folders`,
      },
    },
    {
      eyebrow: 'Preview',
      headline: 'Preview every file first',
      art: 'pc-preview',
      sub: 'See every file it will write before anything changes. With --dry-run it writes nothing.',
      terminal: {
        title: '~/code · personal-config profile apply',
        body: `$ personal-config profile apply light ~/code/api --dry-run
  api: remote owner unknown ≠ you — untracked mode.
light → ~/code/api

This run would write:

~/.config/personal-config/profiles
  light.json  — profile "light"  [+3 −1]
~/code/api
  CLAUDE.local.md  — personal router (untracked)  [new]
  HANDOFF.md  — the ledger — what is true  [new]
  .personal-config.json  — per-repo config  [new]
  AGENT-PRACTICES.local.md  — the working standard, short form  [new]
~/code/api/.git/info
  exclude  — ignore entries  [+5 −0]
~/code/api/.claude
  settings.local.json  — settings.local.json — tier ceiling merged in  [new]

7 file(s) to write, 0 to remove, 0 already current.

--dry-run: nothing was written.`,
      },
    },
    {
      eyebrow: 'Automation',
      headline: 'Runs without questions',
      art: 'pc-auto',
      sub: 'setup --yes and profile apply --yes ask nothing, so an agent or a script can run them.',
      terminal: {
        title: '~/code/notes · personal-config setup --yes --dry-run',
        body: `$ personal-config setup --yes --dry-run
personal-config — setup (non-interactive)

Found 2 repo(s) under ~/code:

  repo                   languages          pm          existing
  api                    typescript         bun         —
  site                   go                 —           —
Configuring 2 of 2 found.

This run would write:

~/.claude/rules
  commits.md  — global rule — commit policy  [new]
  model-routing.md  — global rule — model routing  [new]
  language-style.md  — global rule — chat style  [new]

24 file(s) to write, 0 already current.

--dry-run: nothing was written.`,
      },
    },
    {
      eyebrow: 'Undo',
      headline: 'Undo a run',
      art: 'pc-undo',
      sub: 'It backs up every file it overwrites, and personal-config undo puts them back.',
      terminal: {
        title: '~/code/api · personal-config undo',
        body: `$ personal-config profile apply light ~/code/api --yes
7 file(s) to write, 0 to remove, 0 already current.

Wrote 7 file(s).
Backed up 2 overwritten file(s) — \`personal-config undo\` restores them.
$ personal-config undo
The backup taken at 2026-10-20T19-59-08 holds 2 file(s):
  ~/.config/personal-config/profiles/light.json
  ~/code/api/.git/info/exclude

No terminal to ask in, so nothing was restored. The list above is what \`--yes\` would put
back: run \`personal-config undo --yes\` to restore it.`,
      },
    },
    {
      eyebrow: 'Checks and updates',
      headline: 'Checks and updates',
      art: 'pc-doctor',
      sub: 'doctor checks the files it wrote. update installs the latest release from npm.',
      terminal: {
        title: '~/code/api · personal-config doctor',
        body: `$ personal-config doctor
~/code/api — 3 markdown file(s) checked

doctor: no findings.
$ personal-config -v
0.9.0
$ personal-config update --dry-run
personal-config 0.9.0 is up to date.`,
      },
    },
  ],
};

// Kessik was added 2026-10-20. Its five captures are the app running in the iPhone 17 Pro Max
// simulator, logged in over SSH to a throwaway server on localhost, with demo folders and made-up
// build output. The sentences below are checked against Kessik's README. None of the five shows
// Claude Code itself: the demo sessions are plain shells, so no caption claims a Claude screen.
const kessik: Project = {
  layout: 'tabs',
  slug: 'kessik',
  hero: 'left',
  backdrop: kessikBackdrop,
  title: 'Kessik',
  tag: 'Claude Code on iPhone',
  blurb:
    'An iPhone app to use Claude Code on your Mac over SSH. Sessions run in tmux, so they keep going when your phone locks.',
  tech: ['Swift', 'SwiftUI', 'SSH'],
  link: 'https://kessik.com',
  linkLabel: 'Go to site',
  source: 'https://github.com/zach-short/kessik',
  overview: {
    from: { title: 'iPhone', items: ['Kessik'] },
    core: { label: 'Your Mac', parts: ['SSH', 'tmux sessions', 'Claude Code'] },
    to: { title: 'Back on the phone', items: ['Sessions that keep running when it locks', 'A preview of your dev server'] },
  },
  frames: [
    {
      eyebrow: 'Sessions',
      headline: 'Sessions that keep running',
      art: 'kessik-sessions',
      sub: 'See the tmux sessions on your Mac. They keep running when your phone locks or loses signal.',
      screen: kessik01,
    },
    {
      eyebrow: 'Remote',
      headline: 'Use the phone as a remote',
      art: 'kessik-remote',
      sub: 'For a Mac on a TV or a monitor, the Remote tab is a trackpad and arrow keys, with buttons for volume, playback and Spotlight. It works over the same SSH connection.',
    },
    {
      eyebrow: 'Keys',
      headline: 'Extra terminal keys',
      art: 'kessik-keys',
      sub: 'Esc, ctrl, tab, shift+tab, the arrow keys, copy and paste sit above the keyboard.',
      screen: kessik02,
    },
    {
      eyebrow: 'Prompt box',
      headline: 'Write long prompts',
      art: 'kessik-prompt',
      sub: 'A long or dictated prompt is sent as one paste, so a new line does not send it early.',
      screen: kessik03,
    },
    {
      eyebrow: 'Port preview',
      headline: 'Preview your dev server',
      art: 'kessik-preview',
      sub: 'Forward a port from your Mac over SSH to open a local server in the app.',
      screen: kessik04,
    },
    {
      eyebrow: 'Search',
      headline: 'Search terminal history',
      art: 'kessik-search',
      sub: 'Search the last 10,000 lines of tmux history, with each match highlighted.',
      screen: kessik05,
    },
  ],
};

// Automachy was added 2026-12-04 (the game repository's board item 142). Its four captures are
// real screens of the game at 1280 x 720, copied from the game repository's own proof pictures:
// the main menu, the Cinder Works board, a first-person minigame with CPU players, and four
// players in split screen. The cover is a tall slice of the board picture. The facts in the copy
// are from the game's README. It has no `link`: the downloads come from the manifest at request
// time, and its page (`pages/projects/automachy.astro`) carries them, so the slug route skips it.
const automachy: Project = {
  slug: 'automachy',
  hero: 'center',
  backdrop: automachyBackdrop,
  title: 'Automachy',
  tag: 'Party game',
  blurb:
    'A party board game for 2 to 8 players on Mac and Windows, with more than 40 minigames.',
  cardLine: 'A party board game for 2 to 8 players, with more than 40 minigames.',
  tech: ['Godot', 'GDScript', 'macOS', 'Windows'],
  page: '/projects/automachy',
  display: 'desktop',
  cover: automachyCover,
  overview: {
    from: { title: '2 to 8 players', items: ['Keyboards and gamepads', 'CPU players fill empty places'] },
    core: { label: 'Automachy', parts: ['A turn on the board', 'A minigame for everyone'] },
    to: { title: 'Play on', items: ['One computer, in split screen', 'Several computers on a local network'] },
  },
  frames: [
    {
      eyebrow: 'Overview',
      headline: 'A party board game for 2 to 8 players',
      art: 'am-round',
      sub: 'Each round, every player takes a turn on the board, then everyone plays a minigame.',
      screen: automachy01,
    },
    {
      eyebrow: 'Board',
      headline: 'Collect coins, buy gems',
      art: 'am-board',
      sub: 'Roll the die to land on spaces for coins, items and events. The player with the most gems wins.',
      screen: automachy02,
    },
    {
      eyebrow: 'Minigames',
      headline: 'More than 40 minigames',
      art: 'am-minigames',
      sub: 'Shooters, races, arenas and skill games. CPU players fill empty places at three levels.',
      screen: automachy03,
    },
    {
      eyebrow: 'Multiplayer',
      headline: 'Split screen or local network',
      art: 'am-players',
      sub: 'Play on one computer with keyboards and gamepads, or on several computers over a local network.',
      screen: automachy04,
    },
  ],
};

// Added 2026-12-06 at Zach's request. Neither has captures, so every card draws its picture
// (`art`). Every fact here is from the repo's README.
const buyIn: Project = {
  layout: 'staggered',
  slug: 'buy-in',
  hero: 'left',
  backdrop: buyInBackdrop,
  title: 'Buy-In',
  tag: 'Poker night app',
  blurb:
    'A web app for running a home poker night. It tracks buy-ins, cash-outs and drink orders, then shows who owes whom.',
  tech: ['Next.js', 'Supabase', 'TypeScript'],
  link: 'https://buy-in.win',
  linkLabel: 'Go to site',
  source: 'https://github.com/zach-short/buy-in',
  overview: {
    from: { title: 'During the night', items: ['Buy-ins', 'Cash-outs', 'Drink orders'] },
    core: { label: 'Buy-In', parts: ['Next.js', 'Supabase, live for everyone'] },
    to: { title: 'At the end', items: ['Who owes whom, with Venmo links', 'Each player\'s history'] },
  },
  frames: [
    {
      eyebrow: 'Live table',
      headline: 'Run the table live',
      art: 'buyin-table',
      sub: 'Seat players and record buy-ins, cash-outs and drinks during the night. The table updates for everyone in real time.',
    },
    {
      eyebrow: 'Settle-up',
      headline: 'Settle up at the end',
      art: 'buyin-settle',
      sub: 'Each player gets a balance and a Venmo link. The app records who owes whom but never moves money.',
    },
    {
      eyebrow: 'The bar',
      headline: 'Track the bar',
      art: 'buyin-bar',
      sub: 'Keep a drink menu with recipes and prices, and an inventory that shows when to reorder.',
    },
    {
      eyebrow: 'Results',
      headline: 'See how you have done',
      art: 'buyin-results',
      sub: 'Every player has a page with their full history, and the Results page charts it over time.',
    },
  ],
};

const usDeed: Project = {
  layout: 'rows',
  slug: 'us-deed',
  hero: 'center',
  backdrop: deedBackdrop,
  title: 'US DEED',
  tag: 'Research database',
  blurb:
    'The public website and internal tool for DEED, a William & Mary database of democratic erosion events across all 50 U.S. states. Both run on sample data for now.',
  cardLine: 'The website for DEED, a William & Mary database of democratic erosion events.',
  tech: ['Astro', 'Next.js', 'Postgres', 'D3'],
  link: 'https://us-deed.org',
  linkLabel: 'Go to site',
  overview: {
    from: { title: 'Research team', items: ['Adds and edits events in the internal tool'] },
    core: { label: 'DEED', parts: ['Postgres', 'Releases'] },
    to: { title: 'Public site', items: ['Every figure computed at build time', 'A map of events by state'] },
  },
  frames: [
    {
      eyebrow: 'Map',
      headline: 'Events on a map',
      art: 'deed-map',
      sub: 'A map shows how many events each state has, from 2008 to 2024.',
    },
    {
      eyebrow: 'Data',
      headline: 'Every number comes from the data',
      art: 'deed-build',
      sub: 'The public site computes every figure from the dataset at build time, so no number is typed by hand.',
    },
    {
      eyebrow: 'Admin',
      headline: 'A tool for the research team',
      art: 'deed-admin',
      sub: 'The database and GIS teams add and edit events, review load issues and see the history of every change.',
    },
    {
      eyebrow: 'Releases',
      headline: 'Releases to the public site',
      art: 'deed-release',
      sub: 'The team publishes a release from the internal tool, and the public site reads it.',
    },
  ],
};

// Module order is card order (D5). The two added 2026-10-16 go last until Zach says otherwise,
// and Automachy goes after them on the same terms.
// agent-status.nvim, added 2026-12-07. Drawings only: it is a plugin with no screen of its own
// to capture.
const agentStatus: Project = {
  layout: 'rows',
  slug: 'agent-status',
  hero: 'prompt',
  backdrop: agentStatusBackdrop,
  title: 'agent-status.nvim',
  tag: 'Neovim plugin',
  blurb:
    'A Neovim plugin that shows the state of each Claude Code session. See which one is working and which one waits for you, and go to it with one key.',
  tech: ['Lua', 'Neovim', 'Claude Code hooks', 'Shell'],
  source: 'https://github.com/zach-short/agent-status.nvim',
  overview: {
    from: { title: 'Claude Code sessions', items: ['Working', 'Waiting for you', 'Done'] },
    core: { label: 'agent-status.nvim', parts: ['One status file for each session', 'Neovim watches the folder'] },
    to: { title: 'In Neovim', items: ['The tabline', 'A notification', 'A picker of every session'] },
  },
  frames: [
    {
      eyebrow: 'Tabline',
      headline: 'Every session in the tabline',
      art: 'as-tabline',
      sub: 'Each tab shows whether its Claude Code session is working, waiting for you or done, with the repository and branch as its name.',
    },
    {
      eyebrow: 'Next',
      headline: 'Go to the one that waits',
      art: 'as-next',
      sub: 'One key goes to the session that has waited longest. Press it again for the next one.',
    },
    {
      eyebrow: 'Notifications',
      headline: 'Know when one needs you',
      art: 'as-notify',
      sub: 'A notification says when a session starts to wait, and one reminder follows two minutes later.',
    },
    {
      eyebrow: 'Picker',
      headline: 'A list of every session',
      art: 'as-picker',
      sub: 'Pick from every session on the machine, waiting ones first, including ones that run outside Neovim.',
    },
    {
      eyebrow: 'How it works',
      headline: 'Hooks write a file, Neovim reads it',
      art: 'as-flow',
      sub: 'A Claude Code plugin writes one small file for each session on every event. Neovim watches the folder and links each session to its terminal.',
    },
  ],
};

export const projects: Project[] = [furlough, ezhomesteading, emoney, pdfmailer, wk, personalConfig, kessik, agentStatus, automachy, buyIn, usDeed];

export function hasStory(project: Project): boolean {
  return project.frames.length > 0;
}

/** Where a project's story is published, or nothing when it has no story yet. */
export function storyPath(project: Project): string | undefined {
  if (!hasStory(project)) return undefined;
  return project.page ?? `/projects/${project.slug}`;
}

export function findProject(slug: string): Project | undefined {
  return projects.find((project) => project.slug === slug);
}
