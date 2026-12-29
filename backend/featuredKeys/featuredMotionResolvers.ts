import type { codeSnippet, IntTuple } from '../types.js';
import { getLineFromOffset } from '../multiplayer/graphInfra.js';

/**
 * Pure cursor-resolution functions for the "featured" Vim motions (+ - % gg G H M L
 * [{ ]} [( ]) * #). The backend solver (vimGraph.ts, via resolveKeyOffset in
 * graphInfra.ts) uses them to compute where one keystroke lands, mirroring what
 * @replit/codemirror-vim does in the real editor. Behaviour was recorded in
 * featuredMotionParityCases.json and is checked by featuredMotionResolvers.test.ts.
 *
 * Every resolver takes the current offset and returns [newOffset, newPreferredX], where
 * preferredX is the landing column. A motion that cannot move returns the input unchanged.
 */

/** A cursor position as zero-indexed line and column. */
interface LineColumn {
  line: number;
  column: number;
}

const MOTION_KEYS_HANDLED = new Set([
  '+',
  '-',
  '%',
  'gg',
  'G',
  'M',
  '[{',
  ']}',
  '[(',
  '])',
  '*',
  '#',
]);

/** Text of one line without its trailing newline. */
function getLineText(codeSnippet: codeSnippet, line: number): string {
  const range = codeSnippet.lineOffsetRanges[line];
  if (!range) return '';
  return codeSnippet.code.slice(range[0], range[1]);
}

function toLineColumn(offset: number, codeSnippet: codeSnippet): LineColumn {
  const line = getLineFromOffset(offset, codeSnippet);
  const lineStart = codeSnippet.lineOffsetRanges[line]?.[0] ?? 0;
  return { line, column: offset - lineStart };
}

function toOffset(position: LineColumn, codeSnippet: codeSnippet): number {
  return codeSnippet.lineOffsetRanges[position.line]![0] + position.column;
}

/** Column of the first non-blank character; whole-line length for blank lines (vim's rule). */
function findFirstNonBlankColumn(lineText: string): number {
  const index = lineText.search(/\S/);
  return index === -1 ? lineText.length : index;
}

/** Cursor landing on the first non-blank character of `line`. */
function landOnFirstNonBlank(line: number, codeSnippet: codeSnippet): IntTuple {
  const column = findFirstNonBlankColumn(getLineText(codeSnippet, line));
  return [toOffset({ line, column }, codeSnippet), column];
}

/**
 * `+` / `-`: move one line down / up and land on its first non-blank character.
 * Mirrors moveByLines with toFirstChar. Edges (codemirror-vim index.js ~L2425):
 * `-` on the first line goes to column 0, `+` on the last line goes to the last character.
 */
function resolveLineFirstChar(
  offset: number,
  key: '+' | '-',
  codeSnippet: codeSnippet,
  preferredX: number
): IntTuple {
  const { line } = toLineColumn(offset, codeSnippet);
  if (line < 0) return [offset, preferredX];
  const lastLine = codeSnippet.lineOffsetRanges.length - 1;
  if (key === '-') {
    if (line === 0) return [codeSnippet.lineOffsetRanges[0]![0], 0];
    return landOnFirstNonBlank(line - 1, codeSnippet);
  }
  if (line === lastLine) {
    const [lineStart, lineEndExclusive] = codeSnippet.lineOffsetRanges[line]!;
    const lastCharOffset = Math.max(lineStart, lineEndExclusive - 1);
    return [lastCharOffset, lastCharOffset - lineStart];
  }
  return landOnFirstNonBlank(line + 1, codeSnippet);
}

/**
 * Largest count the solver may put in front of `+` / `-` from `offset` without running
 * past the first / last line. Counts that overshoot are never emitted because the editor
 * and the chained single-key resolver disagree there: from a non-last line, the editor's
 * `3+` overshoot lands on the last line's first character (moveByLines, codemirror-vim
 * index.js ~L2415), whereas chaining single `+` ends on the last character. Within this
 * cap the two agree. Returns 0 when the cursor is already on the edge line, and
 * Infinity for keys that are not `+` / `-`.
 */
export function getMaxLineCountWithoutOvershoot(
  offset: number,
  key: string,
  codeSnippet: codeSnippet
): number {
  if (key !== '+' && key !== '-') return Infinity;
  if (!codeSnippet.lineOffsetRanges) return Infinity;
  const { line } = toLineColumn(offset, codeSnippet);
  if (line < 0) return 0;
  const lastLine = codeSnippet.lineOffsetRanges.length - 1;
  return key === '+' ? lastLine - line : line;
}

const MATCHABLE_BRACKETS: Record<
  string,
  { partner: string; forward: boolean }
> = {
  '(': { partner: ')', forward: true },
  '[': { partner: ']', forward: true },
  '{': { partner: '}', forward: true },
  ')': { partner: '(', forward: false },
  ']': { partner: '[', forward: false },
  '}': { partner: '{', forward: false },
};

/**
 * `%`: find the first bracket at or after the cursor on this line and jump to its partner
 * (moveToMatchedSymbol, index.js ~L2542). Does nothing when the line has no bracket after
 * the cursor or the bracket has no partner. Unlike the editor, strings/comments are not skipped.
 */
function resolveMatchedBracket(
  offset: number,
  codeSnippet: codeSnippet,
  preferredX: number
): IntTuple {
  const position = toLineColumn(offset, codeSnippet);
  if (position.line < 0) return [offset, preferredX];
  const lineEndExclusive = codeSnippet.lineOffsetRanges[position.line]![1];
  const code = codeSnippet.code;

  let bracketOffset = offset;
  while (
    bracketOffset < lineEndExclusive &&
    !MATCHABLE_BRACKETS[code[bracketOffset]!]
  ) {
    bracketOffset++;
  }
  if (bracketOffset >= lineEndExclusive) return [offset, preferredX];

  const bracket = code[bracketOffset]!;
  const { partner, forward } = MATCHABLE_BRACKETS[bracket]!;
  const step = forward ? 1 : -1;
  let depth = 0;
  for (let i = bracketOffset + step; i >= 0 && i < code.length; i += step) {
    if (code[i] === bracket) depth++;
    else if (code[i] === partner) {
      if (depth === 0) {
        return [i, toLineColumn(i, codeSnippet).column];
      }
      depth--;
    }
  }
  return [offset, preferredX];
}

/**
 * `gg` / `G`: jump to the first / last line's first non-blank character
 * (moveToLineOrEdgeOfDocument, index.js ~L2569). No count form is supported.
 */
function resolveFileEdge(key: 'gg' | 'G', codeSnippet: codeSnippet): IntTuple {
  const lastLine = codeSnippet.lineOffsetRanges.length - 1;
  return landOnFirstNonBlank(key === 'gg' ? 0 : lastLine, codeSnippet);
}

/**
 * `M`: middle line of the screen, first non-blank character. Snippets are short enough
 * to be fully on screen, so the middle is floor(last line / 2) (moveToMiddleLine,
 * index.js ~L2211). `H` / `L` are not modelled: on screen-sized snippets they equal
 * `gg` / `G`.
 */
function resolveMiddleScreenLine(codeSnippet: codeSnippet): IntTuple {
  const lastLine = codeSnippet.lineOffsetRanges.length - 1;
  return landOnFirstNonBlank(Math.floor(lastLine / 2), codeSnippet);
}

/** Opening/closing partner pairs used by `[{ ]} [( ])` (the symbol is the second key). */
const ENCLOSING_BRACKET_KEYS: Record<
  string,
  { forward: boolean; symbol: string; reverseSymbol: string }
> = {
  '[{': { forward: false, symbol: '{', reverseSymbol: '}' },
  ']}': { forward: true, symbol: '}', reverseSymbol: '{' },
  '[(': { forward: false, symbol: '(', reverseSymbol: ')' },
  '])': { forward: true, symbol: ')', reverseSymbol: '(' },
};

/**
 * `[{` `]}` `[(` `])`: jump to the unmatched opening / closing bracket enclosing the
 * cursor. Ports findSymbol's "bracket" mode (index.js ~L4177, ~L4243): scan away from the
 * cursor (the cursor character itself is skipped), nested pairs are skipped by depth.
 * Does nothing when there is no enclosing bracket in that direction.
 */
function resolveEnclosingBracket(
  offset: number,
  key: string,
  codeSnippet: codeSnippet,
  preferredX: number
): IntTuple {
  const { forward, symbol, reverseSymbol } = ENCLOSING_BRACKET_KEYS[key]!;
  const code = codeSnippet.code;
  const step = forward ? 1 : -1;
  let depth = 0;
  for (let i = offset + step; i >= 0 && i < code.length; i += step) {
    if (code[i] === symbol) {
      // Deliberately mirrors the editor's bracket isComplete (index.js ~L4178).
      depth++;
      if (depth >= 1) return [i, toLineColumn(i, codeSnippet).column];
    } else if (code[i] === reverseSymbol) {
      depth--;
    }
  }
  return [offset, preferredX];
}

/** Word under or after the cursor, as vim's `*` / `#` pick it, with its start offset. */
interface WordUnderCursor {
  text: string;
  startOffset: number;
  isKeyword: boolean;
}

const isWordCharacter = (character: string) => /\w/.test(character);
const isSymbolCharacter = (character: string) =>
  character !== '' && !isWordCharacter(character) && !/\s/.test(character);

/**
 * Finds the word `*` / `#` will search for: the keyword at or after the cursor on its
 * line; failing that, the run of punctuation at or after the cursor
 * (expandWordUnderCursor, index.js ~L4026).
 */
function findWordUnderCursor(
  offset: number,
  codeSnippet: codeSnippet
): WordUnderCursor | null {
  const { line, column } = toLineColumn(offset, codeSnippet);
  if (line < 0) return null;
  const lineText = getLineText(codeSnippet, line);
  const lineStart = codeSnippet.lineOffsetRanges[line]![0];

  for (const keywordsOnly of [true, false]) {
    let index = column;
    while (
      index < lineText.length &&
      !isWordCharacter(lineText.charAt(index)) &&
      (keywordsOnly || /\s/.test(lineText.charAt(index)))
    ) {
      index++;
    }
    if (index >= lineText.length) continue;
    const isKeyword = isWordCharacter(lineText.charAt(index));
    const belongsToWord = isKeyword ? isWordCharacter : isSymbolCharacter;
    let start = index;
    while (start > 0 && belongsToWord(lineText.charAt(start - 1))) start--;
    let end = index;
    while (end < lineText.length && belongsToWord(lineText.charAt(end))) end++;
    return {
      text: lineText.slice(start, end),
      startOffset: lineStart + start,
      isKeyword,
    };
  }
  return null;
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * `*` / `#`: jump to the next / previous whole-word, case-insensitive match of the word
 * under the cursor, wrapping around the document (search with querySrc 'wordUnderCursor',
 * index.js ~L1876). If the word occurs only once the cursor lands on its start.
 */
function resolveWordSearch(
  offset: number,
  key: '*' | '#',
  codeSnippet: codeSnippet,
  preferredX: number
): IntTuple {
  const word = findWordUnderCursor(offset, codeSnippet);
  // With no keyword left on the line the editor falls back to searching for symbols
  // like `]`, which does not match its results (e.g. `2 #` from a `]`); staying put
  // means the solver never recommends `*` / `#` from there.
  if (!word || !word.isKeyword) return [offset, preferredX];
  const escaped = escapeRegex(word.text);
  const pattern = new RegExp(`\\b${escaped}\\b`, 'gi');
  const matchStarts = [...codeSnippet.code.matchAll(pattern)].map(
    (match) => match.index ?? 0
  );
  if (matchStarts.length === 0) return [offset, preferredX];

  const wantsForward = key === '*';
  const target = wantsForward
    ? (matchStarts.find((start) => start > word.startOffset) ?? matchStarts[0]!)
    : ([...matchStarts].reverse().find((start) => start < word.startOffset) ??
      matchStarts[matchStarts.length - 1]!);
  return [target, toLineColumn(target, codeSnippet).column];
}

/**
 * Resolves where one featured motion keystroke moves the cursor. Returns
 * [newOffset, newPreferredX], or null when `key` is not a featured motion so the caller
 * (resolveKeyOffset) can fall back to its own handling. Must run before the caller's
 * switch, which would otherwise read keys like `gg` or `[{` as "motion + target character".
 */
export function resolveFeaturedMotion(
  offset: number,
  key: string,
  codeSnippet: codeSnippet,
  preferredX: number
): IntTuple | null {
  if (!MOTION_KEYS_HANDLED.has(key)) return null;
  if (!codeSnippet.lineOffsetRanges) return [offset, preferredX];
  switch (key) {
    case '+':
    case '-':
      return resolveLineFirstChar(offset, key, codeSnippet, preferredX);
    case '%':
      return resolveMatchedBracket(offset, codeSnippet, preferredX);
    case 'gg':
    case 'G':
      return resolveFileEdge(key, codeSnippet);
    case 'M':
      return resolveMiddleScreenLine(codeSnippet);
    case '*':
    case '#':
      return resolveWordSearch(offset, key, codeSnippet, preferredX);
    default:
      return resolveEnclosingBracket(offset, key, codeSnippet, preferredX);
  }
}
