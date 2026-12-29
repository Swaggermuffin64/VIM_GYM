import type { FeaturedKeyFamily, PracticeStrategyFocus } from '../types/task';

/**
 * One practice Focus option with its own public page (/practice/vim-...). Practice is
 * one mode; a focus narrows which tasks a session serves. The catalog below drives
 * the routes in App.tsx, their SEO metadata (routeMeta.ts), the prerendered explainer
 * (PublicApp.tsx), the Focus picker on the practice menu, and what the session asks
 * the backend for.
 */
interface PracticeFocusRouteBase {
  /** Public URL path; stable, lowercase and keyword-bearing. */
  path: string;
  /** The keys as typed, e.g. `gg G` or `da( da{ da[`. */
  keysLabel: string;
  /** What the keys do, in a few words, shown on the focus's button. */
  whatItDoes: string;
  /** Page title for search results; distinct per route. */
  title: string;
  /** Meta description for search results; distinct per route. */
  description: string;
  /** 2–4 sentences: what the keys do, when they win, one example. */
  explainer: readonly string[];
}

/** A focus that drills one niche featured key (served from pre-generated pools). */
export interface FocusedKeyRoute extends PracticeFocusRouteBase {
  kind: 'featured-key';
  /** The backend featured-key family whose tasks the page serves. */
  family: FeaturedKeyFamily;
}

/** A focus that drills one kind of regular edit, e.g. delete around brackets. */
export interface FocusedStrategyRoute extends PracticeFocusRouteBase {
  kind: 'strategy';
  /** The backend strategy focus whose tasks the page serves. */
  strategyFocus: PracticeStrategyFocus;
}

export type PracticeFocusRoute = FocusedKeyRoute | FocusedStrategyRoute;

/**
 * Every focus page: one per featured-key family in regular play (the backend's
 * getFamiliesInRegularPlay), then one per strategy focus (the backend's
 * PRACTICE_STRATEGY_FOCUSES). practiceFocusRoutes.test.ts keeps both in sync.
 */
export const PRACTICE_FOCUS_ROUTES = [
  {
    kind: 'featured-key',
    family: 'LINE_FIRST_CHAR',
    path: '/practice/vim-plus-minus-line-motions',
    keysLabel: '+ -',
    whatItDoes: "Jump to the next line's start",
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
    kind: 'featured-key',
    family: 'MATCH_BRACKET',
    path: '/practice/vim-percent-match-bracket',
    keysLabel: '%',
    whatItDoes: 'Jump to the matching bracket',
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
    kind: 'featured-key',
    family: 'FILE_EDGES',
    path: '/practice/vim-gg-g-file-start-end',
    keysLabel: 'gg G',
    whatItDoes: 'Jump to the first or last line',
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
    kind: 'featured-key',
    family: 'SCREEN_LINES',
    path: '/practice/vim-m-middle-of-screen',
    keysLabel: 'M',
    whatItDoes: 'Jump to the middle of the screen',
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
    kind: 'featured-key',
    family: 'WORD_SEARCH',
    path: '/practice/vim-star-hash-word-search',
    keysLabel: '* #',
    whatItDoes: 'Jump to the next use of a word',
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
    kind: 'featured-key',
    family: 'DELETE_TO_EOL',
    path: '/practice/vim-d-delete-to-end-of-line',
    keysLabel: 'D',
    whatItDoes: 'Delete to the end of the line',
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
    kind: 'featured-key',
    family: 'YANK_LINE',
    path: '/practice/vim-y-yank-line',
    keysLabel: 'Y',
    whatItDoes: 'Copy the whole line',
    title: 'Practice the Vim Y Command (Yank Line) | VIM GYM',
    description:
      'Drill the Vim Y command: copy the whole line in one keystroke, then paste it with p. Timed yank-and-paste tasks where Y beats yy.',
    explainer: [
      '`Y` yanks (copies) the whole current line, wherever the cursor is on it.',
      'It does what `yy` does in one keystroke, and `p` then pastes the line below the cursor.',
      'To duplicate a line, press `Y` then `p`.',
    ],
  },
  {
    kind: 'strategy',
    strategyFocus: 'FIND_ON_LINE',
    path: '/practice/vim-f-t-find-character-on-line',
    keysLabel: 'f F t T',
    whatItDoes: 'Jump to a character on this line',
    title: 'Practice Vim f, F, t and T (Find on Line) | VIM GYM',
    description:
      'Drill the Vim f, F, t and T motions: jump straight to a character on the current line, forward or back. Timed tasks where a find beats w, b, h and l.',
    explainer: [
      '`f` followed by a character jumps forward to its next appearance on the line, and `t` stops just before it; `F` and `T` do the same going left.',
      'Pick a character that is rare on the line and one find replaces a run of `w`, `b`, `h` or `l`.',
      'To reach the `(` in `if (count > 0)`, type `f(` from anywhere before it.',
    ],
  },
  {
    kind: 'strategy',
    strategyFocus: 'DELETE_AROUND_BRACKETS',
    path: '/practice/vim-da-delete-around-brackets',
    keysLabel: 'da( da{ da[',
    whatItDoes: 'Delete a block, brackets included',
    title: 'Practice Vim da( da{ da[ (Delete Around Brackets) | VIM GYM',
    description:
      'Drill the Vim da( da{ and da[ text objects: delete a parenthesised, braced or bracketed block, brackets included. Timed tasks on real code.',
    explainer: [
      '`da(` deletes the parentheses around the cursor and everything between them; `da{` and `da[` do the same for braces and brackets.',
      'The cursor can be anywhere inside the pair, so there is no need to walk to either end first.',
      'From inside `max(a, b)`, `da(` leaves just `max`.',
    ],
  },
  {
    kind: 'strategy',
    strategyFocus: 'DELETE_INSIDE_BRACKETS',
    path: '/practice/vim-di-delete-inside-brackets',
    keysLabel: 'di( di{ di[',
    whatItDoes: 'Delete inside the brackets, keep them',
    title: 'Practice Vim di( di{ di[ (Delete Inside Brackets) | VIM GYM',
    description:
      'Drill the Vim di( di{ and di[ text objects: delete everything inside a pair of brackets and keep the brackets. Timed tasks on real code.',
    explainer: [
      '`di(` deletes everything inside the parentheses around the cursor and keeps the parentheses; `di{` and `di[` do the same for braces and brackets.',
      'It is the fastest way to clear an argument list or a block body before typing a new one.',
      'From inside `max(a, b)`, `di(` leaves `max()`.',
    ],
  },
  {
    kind: 'strategy',
    strategyFocus: 'YANK_BRACKETS',
    path: '/practice/vim-y-percent-yank-brackets',
    keysLabel: 'y%',
    whatItDoes: 'Copy a bracketed block, then paste it',
    title: 'Practice Vim y% (Yank a Bracketed Block) | VIM GYM',
    description:
      'Drill yanking a whole bracketed block in Vim with y% or ya( ya{ ya[, then pasting it with p. Timed yank-and-paste tasks on real code.',
    explainer: [
      'With the cursor on a bracket, `y%` yanks (copies) from it to its matching bracket, both included.',
      'From anywhere inside the pair, `ya(`, `ya{` or `ya[` yanks the same block without moving first.',
      'Then `p` pastes the block after the cursor, so copying a call like `clamp(v, 0, 10)` takes a few keys.',
    ],
  },
] as const satisfies readonly PracticeFocusRoute[];

/** The public path of a practice focus page. */
export type PracticeFocusPath = (typeof PRACTICE_FOCUS_ROUTES)[number]['path'];

/** The practice focus page at `path`, if there is one. */
export function findPracticeFocusRoute(
  path: string
): PracticeFocusRoute | undefined {
  return PRACTICE_FOCUS_ROUTES.find((route) => route.path === path);
}
