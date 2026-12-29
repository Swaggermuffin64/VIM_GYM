/**
 * Per-route search metadata — the single source of truth.
 *
 * Consumed by three places that must never disagree: the <PageMeta>
 * component (client-side navigation), the prerender script (static HTML at
 * build time), and the sitemap generator. Titles and descriptions are
 * deliberately distinct per route; identical metadata across routes is the
 * exact defect this table exists to prevent, and routeMeta.test.ts enforces it.
 */

import {
  PRACTICE_FOCUS_ROUTES,
  type PracticeFocusPath,
} from '../practice/practiceFocusRoutes';

/**
 * The site's name as search engines and link previews should read it.
 *
 * Deliberately two words. Spelled "VIM_GYM" or "VIMGYM" it is a single token
 * to a search engine, so the site matched "vimgym" but never "vim gym". The
 * underscore survives only in the visible wordmark, which is a logo.
 */
export const SITE_NAME = 'VIM GYM';

/** One-word spellings people may still search for; see StructuredData. */
export const SITE_NAME_ALTERNATES = ['VIM_GYM', 'VIMGYM', 'VimGym'] as const;

/** The one host we want indexed. The apex domain 301s here. */
export const CANONICAL_ORIGIN = 'https://www.vimgym.app';

export type RouteMeta = {
  title: string;
  description: string;
  /** sitemap <priority>; relative importance, not a ranking lever. */
  priority: number;
};

/** The site's own pages; focused key practice pages are added from their catalog. */
const SITE_ROUTES = [
  '/',
  '/about',
  '/practice',
  '/multiplayer',
  '/daily',
  '/privacy',
  '/terms',
] as const;

export type PublicRoute = (typeof SITE_ROUTES)[number] | PracticeFocusPath;

/**
 * Every public, indexed route: the site's pages, then one focused key practice page
 * per featured key (practice/practiceFocusRoutes.ts).
 */
export const PUBLIC_ROUTES: readonly PublicRoute[] = [
  ...SITE_ROUTES,
  ...PRACTICE_FOCUS_ROUTES.map((route) => route.path),
];

/** Sitemap priority of a focused key page: below /practice, which links to them all. */
const PRACTICE_FOCUS_ROUTE_PRIORITY = 0.6;

/**
 * Public routes whose page cannot be rendered in Node, so the prerender
 * writes their <head> metadata over an empty #root instead of a full body.
 * /practice is the editor's own Ready screen, and that module imports
 * CodeMirror at top level; /daily imports the same race engine. Crawlers that
 * run JavaScript (Google) still see the page; link unfurlers only read <head>,
 * which is complete either way.
 */
export const HEAD_ONLY_ROUTES = [
  '/practice',
  '/daily',
] as const satisfies readonly PublicRoute[];

export type HeadOnlyRoute = (typeof HEAD_ONLY_ROUTES)[number];
/** Public routes the prerender renders to full static HTML. */
export type BodyPrerenderedRoute = Exclude<PublicRoute, HeadOnlyRoute>;

export function isHeadOnlyRoute(route: PublicRoute): route is HeadOnlyRoute {
  return (HEAD_ONLY_ROUTES as readonly string[]).includes(route);
}

const SITE_ROUTE_META: Record<(typeof SITE_ROUTES)[number], RouteMeta> = {
  '/': {
    title: 'VIM GYM — Practice Vim Motions by Racing',
    description:
      'VIM GYM is where you learn Vim motions by racing the clock and other people. Daily challenges, multiplayer races, and drills. Free to play.',
    priority: 1.0,
  },
  '/about': {
    title: 'About VIM GYM — Why Practice Vim Motions',
    description:
      'What VIM GYM is, why Vim motions are worth drilling, and where the project is headed. Built to make practising Vim feel like a game instead of a chore.',
    priority: 0.7,
  },
  '/practice': {
    title: 'Vim Practice Mode — Drill Motions Solo | VIM GYM',
    description:
      'Drill Vim motions solo at your own pace. Targeted exercises with instant feedback on the optimal keystrokes, so you stop reaching for the arrow keys.',
    priority: 0.9,
  },
  '/multiplayer': {
    title: 'Vim Multiplayer Races — Quick Play | VIM GYM',
    description:
      'Race other developers through Vim editing challenges in real time. Quick play matches you with an opponent in seconds and fastest correct motions win.',
    priority: 0.9,
  },
  '/daily': {
    title: 'Race of the Day — Daily Vim Challenge | VIM GYM',
    description:
      'One shared set of Vim tasks for everyone, three attempts, a live leaderboard, and a new race every day at midnight UTC. See who is fastest today.',
    priority: 0.8,
  },
  // The legal pages are registered with Google OAuth and served without a
  // session. Listing them here gives them a real description and og: tags;
  // otherwise they ship from the bare app shell with no metadata at all.
  '/privacy': {
    title: 'Privacy Policy | VIM GYM',
    description:
      'What VIM GYM collects when you sign in and play, why it is stored, and how to have it deleted. Plain English, no tracking beyond the game itself.',
    priority: 0.3,
  },
  '/terms': {
    title: 'Terms of Service | VIM GYM',
    description:
      'The short terms for playing VIM GYM: fair play in races, account conduct, and the as-is disclaimer for a free community project.',
    priority: 0.3,
  },
};

/** Search metadata for each focused key page, taken from its catalog entry. */
const PRACTICE_FOCUS_ROUTE_META = Object.fromEntries(
  PRACTICE_FOCUS_ROUTES.map((route) => [
    route.path,
    {
      title: route.title,
      description: route.description,
      priority: PRACTICE_FOCUS_ROUTE_PRIORITY,
    },
  ])
) as Record<PracticeFocusPath, RouteMeta>;

export const ROUTE_META: Record<PublicRoute, RouteMeta> = {
  ...SITE_ROUTE_META,
  ...PRACTICE_FOCUS_ROUTE_META,
};

/** Absolute canonical URL for a public route, always on the www host. */
export function canonicalUrl(route: PublicRoute): string {
  return `${CANONICAL_ORIGIN}${route}`;
}
