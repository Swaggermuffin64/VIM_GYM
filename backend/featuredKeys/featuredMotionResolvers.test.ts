import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CODE_SNIPPIT_OBJECTS } from '../codeSnippets.js';
import type { codeSnippet } from '../types.js';
import {
  getMaxLineCountWithoutOvershoot,
  resolveFeaturedMotion,
} from './featuredMotionResolvers.js';

interface ParityCase {
  name: string;
  doc: string;
  startOffset: number;
  keys: string[];
  expectedCursor: number;
  /** Editor behaviour the solver deliberately never produces (see the cap on `+`/`-` counts). */
  solverNeverEmits?: boolean;
}

const parityCases: ParityCase[] = JSON.parse(
  readFileSync(
    new URL('./featuredMotionParityCases.json', import.meta.url),
    'utf-8'
  )
).cases;

/** Keys the parity fixture records that are not cursor motions handled by this module. */
const NON_MOTION_KEYS = new Set(['D', 'P', 'Y', 'y', ';', ',']);

const FEATURED_TOKENS = new Set([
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

/** Builds a codeSnippet (lines only) from raw code, like scripts/generateSnippets does. */
function snippetFromCode(code: string): codeSnippet {
  let lineStart = 0;
  const lineOffsetRanges = code.split('\n').map((line) => {
    const range: [number, number] = [lineStart, lineStart + line.length];
    lineStart += line.length + 1;
    return range;
  });
  return {
    code,
    wordIndices: [],
    curlyBraceIndices: [],
    parenthesisIndices: [],
    bracketIndices: [],
    lineOffsetRanges,
  };
}

/**
 * Turns recorded single keystrokes into motion tokens with repeat counts:
 * ["2","[","{"] -> { token: "[{", count: 2 }; ["g","g"] -> "gg". Returns null if any
 * key is not a featured motion.
 */
function groupKeystrokes(
  keys: string[]
): { token: string; count: number } | null {
  let count = 1;
  let rest = keys;
  if (/^[1-9]$/.test(rest[0] ?? '')) {
    count = Number(rest[0]);
    rest = rest.slice(1);
  }
  const token = rest.join('');
  return FEATURED_TOKENS.has(token) ? { token, count } : null;
}

function columnOf(offset: number, snippet: codeSnippet): number {
  const line = snippet.lineOffsetRanges.findIndex(
    ([s, e]) => offset >= s && offset <= e
  );
  return offset - snippet.lineOffsetRanges[line]![0];
}

describe('resolveFeaturedMotion parity with the real editor', () => {
  // Counted enclosing-bracket cases (e.g. 2[{) are skipped: the editor runs one findSymbol
  // with repeat=N and carries depth over, which is not N chained single-token resolves.
  // That family is non-countable (allowsCount: false); see the `{ } { X }` test below.
  const isCountedEnclosingBracket = (c: ParityCase) =>
    /^[1-9]$/.test(c.keys[0] ?? '') && /^[[\]]$/.test(c.keys[1] ?? '');
  const motionCases = parityCases.filter(
    (c) =>
      // Overshooting `3+` is excluded: the solver caps +/- counts at the lines remaining
      // (getMaxLineCountWithoutOvershoot) because chained `+` and the editor disagree there.
      !c.solverNeverEmits &&
      !c.keys.some((k) => NON_MOTION_KEYS.has(k)) &&
      !isCountedEnclosingBracket(c)
  );

  it('covers a meaningful number of recorded cases', () => {
    expect(motionCases.length).toBeGreaterThanOrEqual(15);
  });

  it.each(motionCases.map((c) => [c.name, c] as const))(
    '%s',
    (_name, parityCase) => {
      const grouped = groupKeystrokes(parityCase.keys);
      expect(
        grouped,
        `keys ${parityCase.keys.join(' ')} are not a motion token`
      ).not.toBeNull();
      const snippet = snippetFromCode(parityCase.doc);
      let offset = parityCase.startOffset;
      let preferredX = columnOf(offset, snippet);
      for (let i = 0; i < grouped!.count; i++) {
        const result = resolveFeaturedMotion(
          offset,
          grouped!.token,
          snippet,
          preferredX
        );
        expect(result).not.toBeNull();
        [offset, preferredX] = result!;
      }
      expect(offset).toBe(parityCase.expectedCursor);
      expect(preferredX).toBe(columnOf(offset, snippet));
    }
  );
});

describe('resolveFeaturedMotion', () => {
  const factorial = CODE_SNIPPIT_OBJECTS[0]!;

  it('returns null for keys that are not featured motions', () => {
    expect(resolveFeaturedMotion(0, 'w', factorial, 0)).toBeNull();
    expect(resolveFeaturedMotion(0, 'fn', factorial, 0)).toBeNull();
    expect(resolveFeaturedMotion(0, ';', factorial, 0)).toBeNull();
  });

  it('M jumps to the middle line first non-blank', () => {
    expect(resolveFeaturedMotion(69, 'M', factorial, 0)).toEqual([49, 8]);
  });

  // Symbol searches (no keyword left on the line) are not modelled, so `*` / `#` stay put.
  it('* and # stay put when only symbols are left on the line', () => {
    const brackets = snippetFromCode('a [1]\nc [1] d\ne [1]');
    expect(resolveFeaturedMotion(4, '#', brackets, 4)).toEqual([4, 4]);
    expect(resolveFeaturedMotion(4, '*', brackets, 4)).toEqual([4, 4]);
  });

  it('* from punctuation still jumps to the next keyword on the line', () => {
    const brackets = snippetFromCode('a [1]\nc [1] d\ne [1]');
    // From `[` at 2 the word is `1`; the next `1` is on line 2 at offset 9.
    expect(resolveFeaturedMotion(2, '*', brackets, 2)?.[0]).toBe(9);
  });

  // H / L equal gg / G on screen-sized snippets, so the solver does not model them.
  it('does not resolve H or L', () => {
    expect(resolveFeaturedMotion(69, 'H', factorial, 0)).toBeNull();
    expect(resolveFeaturedMotion(69, 'L', factorial, 0)).toBeNull();
  });

  // moveByLines (codemirror-vim index.js ~L2425): at the last line, `+` goes to end of line.
  it('+ on the last line moves to the last character of that line', () => {
    expect(resolveFeaturedMotion(98, '+', factorial, 0)).toEqual([98, 0]);
    const twoLines = snippetFromCode('ab\n  cd');
    expect(resolveFeaturedMotion(3, '+', twoLines, 0)).toEqual([6, 3]);
  });

  // moveByLines (index.js ~L2425): at line 0, `-` goes to column 0.
  it('- on the first line moves to column 0', () => {
    expect(resolveFeaturedMotion(5, '-', factorial, 5)).toEqual([0, 0]);
  });

  it('% does nothing when no bracket follows the cursor on the line', () => {
    expect(resolveFeaturedMotion(49, '%', factorial, 8)).toEqual([49, 8]);
  });

  it('% skips nested pairs', () => {
    const nested = snippetFromCode('a(b(c)d)e');
    expect(resolveFeaturedMotion(1, '%', nested, 1)).toEqual([7, 7]);
  });

  it('[{ does nothing with no enclosing brace', () => {
    expect(resolveFeaturedMotion(0, '[{', factorial, 0)).toEqual([0, 0]);
    expect(resolveFeaturedMotion(98, ']}', factorial, 0)).toEqual([98, 0]);
  });

  it("editor's 2[{ is not two chained [{ (why enclosing brackets take no count)", () => {
    const snippet = snippetFromCode('{ } { X }');
    // One [{ from X lands on the enclosing { at 4. Chaining a second [{ finds nothing,
    // whereas the editor's 2[{ carries depth over and jumps to the { at 0.
    expect(resolveFeaturedMotion(6, '[{', snippet, 6)).toEqual([4, 4]);
    expect(resolveFeaturedMotion(4, '[{', snippet, 4)).toEqual([4, 4]);
  });

  it('[{ skips sibling blocks that are already closed', () => {
    const siblings = snippetFromCode('{ {a} {b} c }');
    expect(resolveFeaturedMotion(11, '[{', siblings, 0)).toEqual([0, 0]);
  });

  it('* matches whole words only', () => {
    const snippet = snippetFromCode('arr arrow arr');
    expect(resolveFeaturedMotion(0, '*', snippet, 0)).toEqual([10, 10]);
    expect(resolveFeaturedMotion(10, '#', snippet, 10)).toEqual([0, 0]);
  });

  it('* on a word that occurs once lands on its own start', () => {
    const snippet = snippetFromCode('alpha beta');
    expect(resolveFeaturedMotion(7, '*', snippet, 7)).toEqual([6, 6]);
  });
});

describe('getMaxLineCountWithoutOvershoot', () => {
  const threeLines = snippetFromCode('ab\ncd\n  efg');

  it('caps + at the lines remaining below the cursor', () => {
    expect(getMaxLineCountWithoutOvershoot(0, '+', threeLines)).toBe(2);
    expect(getMaxLineCountWithoutOvershoot(3, '+', threeLines)).toBe(1);
    expect(getMaxLineCountWithoutOvershoot(6, '+', threeLines)).toBe(0);
  });

  it('caps - at the lines remaining above the cursor', () => {
    expect(getMaxLineCountWithoutOvershoot(7, '-', threeLines)).toBe(2);
    expect(getMaxLineCountWithoutOvershoot(0, '-', threeLines)).toBe(0);
  });

  it('does not limit other keys', () => {
    expect(getMaxLineCountWithoutOvershoot(0, 'G', threeLines)).toBe(Infinity);
  });

  it('never lets the solver chain + past the last line', () => {
    // From line 0 the largest allowed count is 2: it lands on line 2's first non-blank (8),
    // exactly where the editor's 2+ lands, never on the overshoot position.
    const max = getMaxLineCountWithoutOvershoot(0, '+', threeLines);
    let offset = 0;
    for (let i = 0; i < max; i++) {
      offset = resolveFeaturedMotion(offset, '+', threeLines, 0)![0];
    }
    expect(offset).toBe(8);
  });
});
