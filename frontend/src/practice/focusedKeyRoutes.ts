import type { FeaturedKeyFamily } from '../types/task';

/**
 * One focused key practice page: a public route that drills a single featured Vim key.
 * The catalog below drives the routes in App.tsx, their SEO metadata (routeMeta.ts),
 * the prerendered explainer (PublicApp.tsx), the "Drill one key" picker on /practice,
 * and which family the session asks the backend for.
 */
export interface FocusedKeyRoute {
  /** The backend featured-key family whose tasks the page serves. */
  family: FeaturedKeyFamily;
  /** Public URL path; stable, lowercase and keyword-bearing. */
  path: string;
  /** The keys as typed, e.g. `gg G`. */
  keysLabel: string;
  /** A few words on what the keys do, for the picker. */
  shortLabel: string;
  /** Page title for search results; distinct per route. */
  title: string;
  /** Meta description for search results; distinct per route. */
  description: string;
  /** 2–4 sentences: what the key does, when it wins, one example. */
  explainer: readonly string[];
}

/**
 * Every focused key page, one per featured-key family in regular play (the backend's
 * getFamiliesInRegularPlay; focusedKeyRoutes.test.ts keeps the two in sync).
 */
export const FOCUSED_KEY_ROUTES = [
  {
    family: 'LINE_FIRST_CHAR',
    path: '/practice/vim-plus-minus-line-motions',
    keysLabel: '+ -',
    shortLabel: 'Next / previous line start',
    title: 'Practice the Vim + and - Motions | VIM GYM',
    description:
      'Drill the Vim + and - motions: jump to the first non-blank character of the next or previous line. Timed tasks where + and - beat j, k and ^.',
    explainer: [
      '`+` moves to the first non-blank character of the next line, and `-` does the same for the previous line.',
      'With a count, like `4+`, it skips straight down several lines and lands on the code instead of the indentation.',
      'That replaces `4j` followed by `^`, which is one keystroke more every time.',
    ],
  },
  {
    family: 'MATCH_BRACKET',
    path: '/practice/vim-percent-match-bracket',
    keysLabel: '%',
    shortLabel: 'Matching bracket',
    title: 'Practice the Vim % Motion (Match Bracket) | VIM GYM',
    description:
      'Drill the Vim % motion: jump between matching parentheses, brackets and braces. Timed tasks where % beats walking there with w and f.',
    explainer: [
      '`%` jumps to the partner of the next bracket on the current line: from `(` to its `)`, from `}` back to its `{`.',
      'It is the fastest way across a long argument list or to the end of a block, however far away the partner is.',
      'From the start of `if (a && b) {`, one `%` lands on the `)`.',
    ],
  },
  {
    family: 'FILE_EDGES',
    path: '/practice/vim-gg-g-file-start-end',
    keysLabel: 'gg G',
    shortLabel: 'First / last line',
    title: 'Practice the Vim gg and G Motions | VIM GYM',
    description:
      'Drill the Vim gg and G motions: jump to the first or last line of the file. Timed tasks where gg and G beat counting lines with j and k.',
    explainer: [
      '`gg` jumps to the first line of the file and `G` to the last, both landing on the first non-blank character.',
      'They win whenever the target is near the top or bottom of the file, because no count is needed.',
      'To reach a closing brace on the last line, `G` is one keystroke.',
    ],
  },
  {
    family: 'SCREEN_LINES',
    path: '/practice/vim-m-middle-of-screen',
    keysLabel: 'M',
    shortLabel: 'Middle of the screen',
    title: 'Practice the Vim M Motion (Middle of Screen) | VIM GYM',
    description:
      'Drill the Vim M motion: jump to the middle line of the screen in one keystroke. Timed tasks where M beats counting lines with j and k.',
    explainer: [
      '`M` jumps to the middle line of the screen and lands on its first non-blank character.',
      'When the target sits in the middle of what you can see, it beats counting lines from where the cursor happens to be.',
      'It is one keystroke no matter where on screen you start.',
    ],
  },
  {
    family: 'WORD_SEARCH',
    path: '/practice/vim-star-hash-word-search',
    keysLabel: '* #',
    shortLabel: 'Next / previous same word',
    title: 'Practice the Vim * and # Word Search | VIM GYM',
    description:
      'Drill the Vim * and # commands: jump to the next or previous match of the word under the cursor. Timed tasks where * and # beat typing a search.',
    explainer: [
      '`*` jumps to the next match of the word under the cursor, and `#` to the previous one.',
      'They are a search you never have to type: put the cursor on a variable and jump to where it is used next.',
      'From the `left` in `int left = 0;`, `*` lands on the next `left` in the function.',
    ],
  },
  {
    family: 'DELETE_TO_EOL',
    path: '/practice/vim-d-delete-to-end-of-line',
    keysLabel: 'D',
    shortLabel: 'Delete to line end',
    title: 'Practice the Vim D Command (Delete to End of Line) | VIM GYM',
    description:
      'Drill the Vim D command: delete from the cursor to the end of the line in one keystroke. Timed tasks where D beats d$ and visual mode.',
    explainer: [
      '`D` deletes from the cursor to the end of the line and leaves the rest of the line in place.',
      'It does what `d$` does in one keystroke instead of two.',
      'To drop everything after `return` on a line, put the cursor after it and press `D`.',
    ],
  },
  {
    family: 'YANK_LINE',
    path: '/practice/vim-y-yank-line',
    keysLabel: 'Y',
    shortLabel: 'Yank the whole line',
    title: 'Practice the Vim Y Command (Yank Line) | VIM GYM',
    description:
      'Drill the Vim Y command: copy the whole line in one keystroke, then paste it with p. Timed yank-and-paste tasks where Y beats yy.',
    explainer: [
      '`Y` yanks (copies) the whole current line, wherever the cursor is on it.',
      'It does what `yy` does in one keystroke, and `p` then pastes the line below the cursor.',
      'To duplicate a line, press `Y` then `p`.',
    ],
  },
] as const satisfies readonly FocusedKeyRoute[];

/** The public path of a focused key page. */
export type FocusedKeyPath = (typeof FOCUSED_KEY_ROUTES)[number]['path'];

/** The focused key page at `path`, if there is one. */
export function findFocusedKeyRoute(path: string): FocusedKeyRoute | undefined {
  return FOCUSED_KEY_ROUTES.find((route) => route.path === path);
}
