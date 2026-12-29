/**
 * Unit tests for vimGraph.ts — the shortest-vim-sequence engine.
 * Guards against regressions in navigation pathfinding and in the
 * delete/yank recommendation planners.
 */
import { describe, expect, it } from 'vitest';
import type { codeSnippet } from '../types.js';
import {
  shortestVimSequenceLazy,
  getRecommendedDeleteSequence,
  getRecommendedYankPasteSequence,
  getLazyNeighbors,
  buildSolverKeyData,
  replaySequenceEndState,
} from './vimGraph.js';
import parityCases from '../featuredKeys/featuredMotionParityCases.json' with { type: 'json' };
import { resolveKeyOffset } from './graphInfra.js';
import { CODE_SNIPPIT_OBJECTS } from '../codeSnippets.js';
import { findBracketTextObjectPair } from './bracketTextObject.js';

/** Minimal fixtures: lineOffsetRanges follow [lineStart, lineStart + lineLength]
 *  (same convention as graphInfra.test.ts). Word/brace indices left empty so
 *  only basic motions (h l j k 0 $ f t counts) are in play. */
function snippetTwoLines(): codeSnippet {
  return {
    code: 'ab\ncd',
    wordIndices: [],
    curlyBraceIndices: [],
    parenthesisIndices: [],
    bracketIndices: [],
    lineOffsetRanges: [
      [0, 2],
      [3, 5],
    ],
  };
}

function snippetThreeLines(): codeSnippet {
  return {
    code: 'abc\ndef\nghi',
    wordIndices: [],
    curlyBraceIndices: [],
    parenthesisIndices: [],
    bracketIndices: [],
    lineOffsetRanges: [
      [0, 3],
      [4, 7],
      [8, 11],
    ],
  };
}

/**
 * Replay a recommended key sequence against the snippet using the same
 * motion resolver the engine uses, and return the final offset.
 * Count tokens ("2", "3", …) repeat the following key that many times.
 */
function executeSequence(
  snippet: codeSnippet,
  start: number,
  sequence: string[]
): number {
  let offset = start;
  const startLine = snippet.lineOffsetRanges.findIndex(
    ([s, e]) => offset >= s && offset <= e
  );
  let preferredX =
    startLine >= 0 ? offset - snippet.lineOffsetRanges[startLine]![0] : 0;
  let pendingCount = 1;
  for (const token of sequence) {
    if (/^[1-9]\d*$/.test(token)) {
      pendingCount = parseInt(token, 10);
      continue;
    }
    for (let i = 0; i < pendingCount; i++) {
      const [nextOffset, nextPreferredX] = resolveKeyOffset(
        offset,
        token,
        snippet,
        preferredX
      );
      expect(nextOffset).toBeGreaterThanOrEqual(0);
      offset = nextOffset;
      preferredX = nextPreferredX;
    }
    pendingCount = 1;
  }
  return offset;
}

describe('shortestVimSequenceLazy — golden cases', () => {
  it('returns empty sequence when already at the target', () => {
    expect(shortestVimSequenceLazy(snippetTwoLines(), 0, 0)).toEqual([0, []]);
  });

  it('uses a single $ for moving to the end of a two-char line', () => {
    const [weight, seq] = shortestVimSequenceLazy(snippetTwoLines(), 0, 1);
    expect(weight).toBe(1);
    expect(seq).toEqual(['$']);
  });

  it('uses a single j to drop straight down a column', () => {
    const [weight, seq] = shortestVimSequenceLazy(snippetTwoLines(), 0, 3);
    expect(weight).toBe(1);
    expect(seq).toEqual(['j']);
  });

  it('prefers 0 over hh to reach start of line', () => {
    const [weight] = shortestVimSequenceLazy(snippetThreeLines(), 2, 0);
    expect(weight).toBe(1);
  });
});

describe('shortestVimSequenceLazy — executes-to-target property', () => {
  it('recommended sequence actually reaches the target on small fixtures', () => {
    const fixtures = [snippetTwoLines(), snippetThreeLines()];
    for (const snippet of fixtures) {
      const validOffsets = snippet.lineOffsetRanges.flatMap(([s, e]) => {
        const offsets: number[] = [];
        for (let o = s; o < e; o++) offsets.push(o);
        return offsets;
      });
      for (const target of validOffsets) {
        const [weight, seq] = shortestVimSequenceLazy(snippet, 0, target, 0);
        expect(weight).toBeGreaterThanOrEqual(0);
        expect(executeSequence(snippet, 0, seq)).toBe(target);
      }
    }
  });

  it('recommended sequence reaches the target on a real generated snippet', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[0]!;
    const lastLine =
      snippet.lineOffsetRanges[snippet.lineOffsetRanges.length - 1]!;
    const targets = [1, lastLine[0], Math.max(0, lastLine[1] - 1)];
    for (const target of targets) {
      const [weight, seq] = shortestVimSequenceLazy(snippet, 0, target, 0);
      expect(weight).toBeGreaterThanOrEqual(0);
      expect(executeSequence(snippet, 0, seq)).toBe(target);
    }
  });
});

describe('getRecommendedDeleteSequence', () => {
  it('recommends plain x for a single character under the cursor', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[0]!;
    const rec = getRecommendedDeleteSequence(snippet, 'WORD', 0, 1, 0);
    expect(rec).not.toBeNull();
    expect(rec!.recommendedSequence).toEqual(['x']);
    expect(rec!.recommendedWeight).toBe(1);
  });

  it('produces a non-empty plan for a real word range', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[0]!;
    const wordRange = snippet.wordIndices[1] ?? snippet.wordIndices[0];
    expect(wordRange).toBeDefined();
    const [from, to] = wordRange!;
    const rec = getRecommendedDeleteSequence(snippet, 'WORD', from, to, 0);
    expect(rec).not.toBeNull();
    expect(rec!.recommendedWeight).toBeGreaterThan(0);
    expect(rec!.recommendedSequence.length).toBeGreaterThan(0);
  });
});

describe('getRecommendedDeleteSequence — inner text objects', () => {
  const INNER_STRATEGIES = [
    {
      strategy: 'INNER_CURLY_BRACE',
      open: '{',
      close: '}',
      pairs: 'curlyBraceIndices',
    },
    {
      strategy: 'INNER_PARENTHESIS',
      open: '(',
      close: ')',
      pairs: 'parenthesisIndices',
    },
    {
      strategy: 'INNER_BRACKET',
      open: '[',
      close: ']',
      pairs: 'bracketIndices',
    },
  ] as const;

  /** Cursor offset right before the trailing `d i <char>` keys run. */
  function cursorBeforeTextObject(
    snippet: codeSnippet,
    start: number,
    sequence: string[]
  ): number {
    return executeSequence(snippet, start, sequence.slice(0, -3));
  }

  // Regression: nested `{}` used to recommend `j d i {`, where `j` lands on
  // column 0 of `    if (n <= 1) {` — outside the inner braces, so `di{`
  // would empty the whole function body instead of the if-block.
  it('navigates inside a nested brace pair before di{', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[0]!;
    const ifBlock = snippet.curlyBraceIndices.find(([open]) =>
      snippet.code.slice(0, open).includes('if')
    )!;
    const rec = getRecommendedDeleteSequence(
      snippet,
      'INNER_CURLY_BRACE',
      ifBlock[0] + 1,
      ifBlock[1] - 1,
      0
    );
    expect(rec).not.toBeNull();
    expect(rec!.recommendedSequence.slice(-3)).toEqual(['d', 'i', '{']);
    const cursor = cursorBeforeTextObject(snippet, 0, rec!.recommendedSequence);
    expect(findBracketTextObjectPair(snippet.code, cursor, '{', '}')).toEqual(
      ifBlock
    );
  });

  // The editor's `di{` jumps forward to the next `{` when the cursor is outside every
  // pair, so from offset 0 (before the function's `{`) bare `di{` empties the body.
  it('recommends bare di{ from before the outer brace pair', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[0]!;
    const rec = getRecommendedDeleteSequence(
      snippet,
      'INNER_CURLY_BRACE',
      22,
      98,
      0
    );
    expect(rec?.recommendedSequence).toEqual(['d', 'i', '{']);
  });

  it('every recommended inner delete selects its target pair in every snippet', () => {
    for (const snippet of CODE_SNIPPIT_OBJECTS) {
      for (const { strategy, open, close, pairs } of INNER_STRATEGIES) {
        for (const [openOffset, closeOffsetExclusive] of snippet[pairs]) {
          // Task generation skips pairs with blank inner content.
          const inner = snippet.code.slice(
            openOffset + 1,
            closeOffsetExclusive - 1
          );
          if (inner.trim().length === 0) continue;
          const rec = getRecommendedDeleteSequence(
            snippet,
            strategy,
            openOffset + 1,
            closeOffsetExclusive - 1,
            0
          );
          expect(rec).not.toBeNull();
          const cursor = cursorBeforeTextObject(
            snippet,
            0,
            rec!.recommendedSequence
          );
          expect(
            findBracketTextObjectPair(snippet.code, cursor, open, close),
            `${strategy} [${openOffset}, ${closeOffsetExclusive}) via ${rec!.recommendedSequence.join(' ')}`
          ).toEqual([openOffset, closeOffsetExclusive]);
        }
      }
    }
  });
});

describe('getRecommendedDeleteSequence — around text objects', () => {
  const OUTER_STRATEGIES = [
    {
      strategy: 'CURLY_BRACE',
      open: '{',
      close: '}',
      pairs: 'curlyBraceIndices',
    },
    {
      strategy: 'PARENTHESIS',
      open: '(',
      close: ')',
      pairs: 'parenthesisIndices',
    },
    { strategy: 'BRACKET', open: '[', close: ']', pairs: 'bracketIndices' },
  ] as const;

  // Regression: deleting `(int n)` from offset 0 recommended `f( d %` (4 keys) even
  // though `da(` jumps forward to that pair on its own (3 keys).
  it('recommends da( over f( d% when da( reaches the pair from the cursor', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[0]!;
    const [open, closeExclusive] = snippet.parenthesisIndices[0]!;
    const rec = getRecommendedDeleteSequence(
      snippet,
      'PARENTHESIS',
      open,
      closeExclusive,
      0
    );
    expect(rec?.recommendedSequence).toEqual(['d', 'a', '(']);
    expect(rec?.recommendedWeight).toBe(3);
  });

  // Regression (reported from a real task): after `4j` the cursor already sat inside the
  // parentheses, yet the plan detoured to the `(` for `d%`.
  it('uses da( from inside the pair instead of navigating to a bracket', () => {
    const code = 'x\nx\nx\nx\nfoo(abc);';
    const snippet: codeSnippet = {
      code,
      wordIndices: [],
      curlyBraceIndices: [],
      parenthesisIndices: [[11, 16]],
      bracketIndices: [],
      lineOffsetRanges: [
        [0, 1],
        [2, 3],
        [4, 5],
        [6, 7],
        [8, 17],
      ],
    };
    // Start on the `b` inside the parentheses, where `4j` left the player.
    const rec = getRecommendedDeleteSequence(
      snippet,
      'PARENTHESIS',
      11,
      16,
      13
    );
    expect(rec?.recommendedSequence).toEqual(['d', 'a', '(']);
  });

  it('every recommended around delete removes exactly its pair in every snippet', () => {
    for (const snippet of CODE_SNIPPIT_OBJECTS) {
      for (const { strategy, open, close, pairs } of OUTER_STRATEGIES) {
        for (const [openOffset, closeOffsetExclusive] of snippet[pairs]) {
          const rec = getRecommendedDeleteSequence(
            snippet,
            strategy,
            openOffset,
            closeOffsetExclusive,
            0
          );
          expect(rec).not.toBeNull();
          const sequence = rec!.recommendedSequence;
          const label = `${strategy} [${openOffset}, ${closeOffsetExclusive}) via ${sequence.join(' ')}`;
          if (sequence.at(-1) === '%') {
            const cursor = executeSequence(snippet, 0, sequence.slice(0, -2));
            expect([openOffset, closeOffsetExclusive - 1], label).toContain(
              cursor
            );
          } else {
            expect(sequence.slice(-3), label).toEqual(['d', 'a', open]);
            const cursor = executeSequence(snippet, 0, sequence.slice(0, -3));
            expect(
              findBracketTextObjectPair(snippet.code, cursor, open, close),
              label
            ).toEqual([openOffset, closeOffsetExclusive]);
          }
        }
      }
    }
  });
});

describe('getRecommendedYankPasteSequence — bracket text objects', () => {
  it('recommends ya( from the start when it reaches the pair, then pastes', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[0]!;
    const [open, closeExclusive] = snippet.parenthesisIndices[0]!;
    const lastLineStart = snippet.lineOffsetRanges.at(-1)![0];
    const rec = getRecommendedYankPasteSequence(
      snippet,
      'BRACKET',
      open,
      closeExclusive,
      lastLineStart,
      0
    );
    expect(rec?.recommendedSequence.slice(0, 3)).toEqual(['y', 'a', '(']);
    expect(rec?.recommendedSequence.at(-1)).toBe('p');
  });

  it('every ya( plan yanks its pair and pastes at the target in every snippet', () => {
    let textObjectPlans = 0;
    for (const snippet of CODE_SNIPPIT_OBJECTS) {
      const lastLineStart = snippet.lineOffsetRanges.at(-1)![0];
      const pairs = [
        ...snippet.parenthesisIndices,
        ...snippet.bracketIndices,
        ...snippet.curlyBraceIndices,
      ];
      for (const [openOffset, closeOffsetExclusive] of pairs) {
        const rec = getRecommendedYankPasteSequence(
          snippet,
          'BRACKET',
          openOffset,
          closeOffsetExclusive,
          lastLineStart,
          0
        );
        expect(rec).not.toBeNull();
        const sequence = rec!.recommendedSequence;
        const yankIndex = sequence.findIndex(
          (key, i) => key === 'y' && sequence[i + 1] === 'a'
        );
        if (yankIndex < 0) continue;
        textObjectPlans++;
        const open = snippet.code[openOffset]!;
        const close = { '(': ')', '[': ']', '{': '}' }[open]!;
        const label = `[${openOffset}, ${closeOffsetExclusive}) via ${sequence.join(' ')}`;
        expect(sequence[yankIndex + 2], label).toBe(open);
        const anchor = executeSequence(
          snippet,
          0,
          sequence.slice(0, yankIndex)
        );
        expect(
          findBracketTextObjectPair(snippet.code, anchor, open, close),
          label
        ).toEqual([openOffset, closeOffsetExclusive]);
        // The editor leaves the cursor on the anchor after `ya(`.
        const pasteCursor = executeSequence(
          snippet,
          anchor,
          sequence.slice(yankIndex + 3, -1)
        );
        expect(pasteCursor, label).toBe(lastLineStart);
      }
    }
    expect(textObjectPlans).toBeGreaterThan(0);
  });
});

describe('getRecommendedYankPasteSequence', () => {
  it('produces a plan ending in p for a WORD yank', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[0]!;
    const wordRange = snippet.wordIndices[0];
    expect(wordRange).toBeDefined();
    const [from, to] = wordRange!;
    const lastLine =
      snippet.lineOffsetRanges[snippet.lineOffsetRanges.length - 1]!;
    const rec = getRecommendedYankPasteSequence(
      snippet,
      'WORD',
      from,
      to,
      lastLine[0],
      0
    );
    expect(rec).not.toBeNull();
    expect(rec!.recommendedSequence[rec!.recommendedSequence.length - 1]).toBe(
      'p'
    );
    expect(rec!.recommendedWeight).toBeGreaterThan(0);
  });

  it('recommends yl (not ye) for a single-character WORD yank', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[0]!;
    const lastLine =
      snippet.lineOffsetRanges[snippet.lineOffsetRanges.length - 1]!;
    const yankFrom = 0;
    const rec = getRecommendedYankPasteSequence(
      snippet,
      'WORD',
      yankFrom,
      yankFrom + 1,
      lastLine[0],
      0
    );
    expect(rec).not.toBeNull();
    expect(rec!.recommendedSequence).not.toContain('e');
    expect(rec!.recommendedSequence.slice(0, 2)).toEqual(['y', 'l']);
  });
});

describe('shortestVimSequenceLazy with featured key families', () => {
  const factorialSnippet = CODE_SNIPPIT_OBJECTS[0]!;

  it('+ shortens the line-down path', () => {
    expect(shortestVimSequenceLazy(factorialSnippet, 0, 69)).toEqual([
      3,
      ['w', '4', 'j'],
    ]);
    expect(
      shortestVimSequenceLazy(factorialSnippet, 0, 69, undefined, {
        featuredFamilies: ['LINE_FIRST_CHAR'],
      })
    ).toEqual([2, ['4', '+']]);
  });

  it('never counts + or - past the first or last line', () => {
    const snippet: codeSnippet = {
      code: 'ab\ncd\n  efg',
      wordIndices: [],
      curlyBraceIndices: [],
      parenthesisIndices: [],
      bracketIndices: [],
      lineOffsetRanges: [
        [0, 2],
        [3, 5],
        [6, 11],
      ],
    };
    const options = { featuredFamilies: ['LINE_FIRST_CHAR' as const] };
    // Last character of the last line; 3+ would overshoot from line 0.
    const [, down] = shortestVimSequenceLazy(
      snippet,
      0,
      10,
      undefined,
      options
    );
    // First character of the first line; 3- would overshoot from line 2.
    const [, up] = shortestVimSequenceLazy(snippet, 10, 0, undefined, options);
    for (const token of [...down, ...up]) {
      const count = /^(\d+)[+-]$/.exec(token)?.[1];
      if (count) expect(Number(count)).toBeLessThanOrEqual(2);
    }
  });

  it('G reaches the last line in one key', () => {
    expect(
      shortestVimSequenceLazy(factorialSnippet, 0, 98, undefined, {
        featuredFamilies: ['FILE_EDGES'],
      })
    ).toEqual([1, ['G']]);
  });

  it('% jumps to the partner bracket', () => {
    expect(
      shortestVimSequenceLazy(factorialSnippet, 0, 19, undefined, {
        featuredFamilies: ['MATCH_BRACKET'],
      })
    ).toEqual([1, ['%']]);
  });

  it('[{ climbs to the enclosing block', () => {
    const withoutFamily = shortestVimSequenceLazy(factorialSnippet, 69, 21, 4);
    const [weight, sequence] = shortestVimSequenceLazy(
      factorialSnippet,
      69,
      21,
      4,
      { featuredFamilies: ['ENCLOSING_BRACKET'] }
    );
    expect(weight).toBe(2);
    expect(sequence).toEqual(['[{']);
    expect(weight).toBeLessThan(withoutFamily[0]);
  });

  it('* jumps to the next match', () => {
    expect(
      shortestVimSequenceLazy(factorialSnippet, 0, 14, undefined, {
        featuredFamilies: ['WORD_SEARCH'],
      })
    ).toEqual([1, ['*']]);
  });

  it('cache does not leak between family sets', () => {
    const featured = shortestVimSequenceLazy(
      factorialSnippet,
      0,
      98,
      undefined,
      {
        featuredFamilies: ['FILE_EDGES'],
      }
    );
    expect(featured[0]).toBe(1);
    expect(shortestVimSequenceLazy(factorialSnippet, 0, 98)[0]).toBe(2);
  });

  it('never gives a count to keys whose family disallows counts', () => {
    // From inside the if-block of bubble_sort, an uncapped `2[{` would climb two
    // levels to the for-j brace (weight 3). The editor's count does not repeat
    // `[{`, so the solver must use `$ 3k` (also weight 3) instead.
    const bubbleSortSnippet = CODE_SNIPPIT_OBJECTS[3]!;
    const startInsideIfBlock = bubbleSortSnippet.lineOffsetRanges[5]![0] + 16;
    const forJBraceOffset = 119;
    expect(
      shortestVimSequenceLazy(
        bubbleSortSnippet,
        startInsideIfBlock,
        forJBraceOffset,
        undefined,
        { featuredFamilies: ['ENCLOSING_BRACKET'] }
      )
    ).toEqual([3, ['$', '3', 'k']]);
  });
});

describe('count costs', () => {
  /** Weight of the neighbor reached by `count` × `key` from offset 0. */
  function countedNeighborWeight(
    snippet: codeSnippet,
    key: string,
    count: number
  ): number | undefined {
    const neighbors = getLazyNeighbors(
      { offset: 0, preferredX: 0 },
      snippet,
      buildSolverKeyData([])
    );
    const sequence = count === 1 ? [key] : [String(count), key];
    return neighbors.find(
      (neighbor) => neighbor.keySequence.join(' ') === sequence.join(' ')
    )?.weight;
  }

  // Relative line numbers show j/k counts, so `12j` costs what is typed.
  it('prices j / k counts by their digits', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[2]!;
    expect(countedNeighborWeight(snippet, 'j', 8)).toBe(2);
    expect(countedNeighborWeight(snippet, 'j', 12)).toBe(3);
  });

  // Nothing on screen shows word counts, so `5w` costs as much as `wwwww` and the
  // solver never recommends a count a player could not see, like `32w`.
  it('prices word counts by their value', () => {
    const snippet = CODE_SNIPPIT_OBJECTS[2]!;
    expect(countedNeighborWeight(snippet, 'w', 5)).toBe(5);
    expect(countedNeighborWeight(snippet, 'w', 1)).toBe(1);
  });

  // Regression (reported from the featured-key lab): with `%` on, the solver chose
  // `3 j % b % 2 k` (7 keys) because `8j` used to cost 8. `8 j F [` is 4 keys.
  it('prefers a visible line count over a % detour', () => {
    const binarySearch = CODE_SNIPPIT_OBJECTS[2]!;
    const startOnTarget = 46; // the `g` of `target` on line 0
    const bracketOnLine8 = 253; // `[` in `if (arr[mid] < target)`
    const [weight, sequence] = shortestVimSequenceLazy(
      binarySearch,
      startOnTarget,
      bracketOnLine8,
      undefined,
      { featuredFamilies: ['MATCH_BRACKET'] }
    );
    expect([weight, sequence]).toEqual([4, ['8', 'j', 'F[']]);
  });
});

/** Single-line snippet with five `n` characters 8 apart and no word/brace indices. */
function snippetWithFiveSpacedNs(): codeSnippet {
  const code = 'n.......n.......n.......n.......n.......x';
  return {
    code,
    wordIndices: [],
    curlyBraceIndices: [],
    parenthesisIndices: [],
    bracketIndices: [],
    lineOffsetRanges: [[0, code.length]],
  };
}

describe('REPEAT_FIND re-expresses counted finds as ; repeats', () => {
  const snippet = snippetWithFiveSpacedNs();
  /** The cursor starts on the first n, so this is the 3rd n after the cursor. */
  const thirdNOffset = 24;

  it('reaches the 3rd n with fn;; at the same weight as 3fn (a tie by design)', () => {
    const withoutRepeatFind = shortestVimSequenceLazy(snippet, 0, thirdNOffset);
    const withRepeatFind = shortestVimSequenceLazy(
      snippet,
      0,
      thirdNOffset,
      undefined,
      { featuredFamilies: ['REPEAT_FIND'] }
    );
    expect(withoutRepeatFind).toEqual([4, ['3', 'fn']]);
    expect(withRepeatFind).toEqual([4, ['fn', ';', ';']]);
  });

  it('never emits ; after a t motion', () => {
    const neighbors = getLazyNeighbors(
      { offset: 0, preferredX: 0 },
      snippet,
      buildSolverKeyData(['REPEAT_FIND'])
    );
    const tEdges = neighbors.filter((neighbor) =>
      neighbor.keySequence.some((token) => token.startsWith('t'))
    );
    expect(tEdges.length).toBeGreaterThan(0);
    expect(tEdges.some((edge) => edge.keySequence.includes(';'))).toBe(false);
  });

  it('does not change the 2nd-find edge shape for default solves', () => {
    expect(shortestVimSequenceLazy(snippet, 0, 8)).toEqual([2, ['fn']]);
  });

  it('edge [fn, ;] lands where the real editor lands for fn;;', () => {
    const bubbleSortSnippet = CODE_SNIPPIT_OBJECTS[3]!;
    const parityCase = parityCases.cases.find(
      (candidate) => candidate.name === 'fn;; repeats find twice'
    );
    expect(parityCase).toBeDefined();
    if (!parityCase) return;
    expect(parityCase.doc).toBe(bubbleSortSnippet.code);
    const neighbors = getLazyNeighbors(
      { offset: parityCase.startOffset, preferredX: parityCase.startOffset },
      bubbleSortSnippet,
      buildSolverKeyData(['REPEAT_FIND'])
    );
    const repeatedFindEdge = neighbors.find(
      (neighbor) => neighbor.keySequence.join(' ') === 'fn ; ;'
    );
    expect(repeatedFindEdge?.to.offset).toBe(parityCase.expectedCursor);
    expect(repeatedFindEdge?.weight).toBe(4);
  });
});

describe('featured families reach delete and yank planners', () => {
  const factorialSnippet = CODE_SNIPPIT_OBJECTS[0]!;

  it('yank-line plan navigates to the paste offset with G when FILE_EDGES is on', () => {
    const plain = getRecommendedYankPasteSequence(
      factorialSnippet,
      'LINE',
      4,
      9,
      98
    );
    const featured = getRecommendedYankPasteSequence(
      factorialSnippet,
      'LINE',
      4,
      9,
      98,
      0,
      { featuredFamilies: ['FILE_EDGES'] }
    );
    expect(featured!.recommendedSequence).toContain('G');
    expect(featured!.recommendedWeight).toBeLessThan(plain!.recommendedWeight);
    expect(plain!.recommendedSequence).not.toContain('G');
  });
});

describe('replaySequenceEndState with ; repeats', () => {
  const snippet = snippetWithFiveSpacedNs();

  it('fn ; ; ends where 3fn ends', () => {
    const repeated = replaySequenceEndState(snippet, 0, 0, ['fn', ';', ';']);
    const counted = replaySequenceEndState(snippet, 0, 0, ['3', 'fn']);
    expect(repeated.offset).toBe(24);
    expect(repeated.offset).toBe(counted.offset);
  });

  it('; after Fn keeps going backward', () => {
    // from the last n (32): Fn -> 24, ; -> 16
    expect(replaySequenceEndState(snippet, 32, 32, ['Fn', ';']).offset).toBe(
      16
    );
  });

  it('; after an intervening non-find motion still replays the last find', () => {
    // fn -> 8, l -> 9, ; -> next n after 9 is 16
    expect(replaySequenceEndState(snippet, 0, 0, ['fn', 'l', ';']).offset).toBe(
      16
    );
  });
});

describe('Y and P in the yank/paste planner', () => {
  const factorialSnippet = CODE_SNIPPIT_OBJECTS[0]!;
  const [lineTwoFrom, lineTwoTo] = factorialSnippet.lineOffsetRanges[1]!;
  const lineFourStart = factorialSnippet.lineOffsetRanges[3]![0];

  it('YANK_LINE swaps yy for Y and saves exactly one keystroke', () => {
    const plain = getRecommendedYankPasteSequence(
      factorialSnippet,
      'LINE',
      lineTwoFrom,
      lineTwoTo,
      lineFourStart
    );
    const withY = getRecommendedYankPasteSequence(
      factorialSnippet,
      'LINE',
      lineTwoFrom,
      lineTwoTo,
      lineFourStart,
      0,
      { featuredFamilies: ['YANK_LINE'] }
    );
    expect(withY!.recommendedSequence).toContain('Y');
    expect(withY!.recommendedSequence.join('')).not.toContain('yy');
    expect(withY!.recommendedWeight).toBe(plain!.recommendedWeight - 1);
  });

  it('pasteMode before at offset 0 needs P, and has no plan without PASTE_BEFORE', () => {
    const [wordFrom, wordTo] = factorialSnippet.wordIndices[1]!;
    const withP = getRecommendedYankPasteSequence(
      factorialSnippet,
      'WORD',
      wordFrom,
      wordTo,
      0,
      0,
      { pasteMode: 'before', featuredFamilies: ['PASTE_BEFORE'] }
    );
    expect(withP!.recommendedSequence.at(-1)).toBe('P');
    expect(
      getRecommendedYankPasteSequence(
        factorialSnippet,
        'WORD',
        wordFrom,
        wordTo,
        0,
        0,
        { pasteMode: 'before' }
      )
    ).toBeNull();
  });

  it('pasteMode before on the first line uses P for a linewise yank', () => {
    const rec = getRecommendedYankPasteSequence(
      factorialSnippet,
      'LINE',
      lineTwoFrom,
      lineTwoTo,
      0,
      0,
      { pasteMode: 'before', featuredFamilies: ['PASTE_BEFORE'] }
    );
    expect(rec!.recommendedSequence.at(-1)).toBe('P');
  });
});

describe('shortestVimSequenceLazy — without find keys', () => {
  // One line, `x` at offset 7: `fx` reaches it in 2 keys.
  const oneLine: codeSnippet = {
    code: 'abcdefgxij',
    wordIndices: [],
    curlyBraceIndices: [],
    parenthesisIndices: [],
    bracketIndices: [],
    lineOffsetRanges: [[0, 10]],
  };

  it('uses a find when finds are allowed', () => {
    expect(shortestVimSequenceLazy(oneLine, 0, 7)).toEqual([2, ['fx']]);
  });

  it('never presses f, F, t or T when finds are left out', () => {
    const [weight, sequence] = shortestVimSequenceLazy(oneLine, 0, 7, 0, {
      withoutFindKeys: true,
    });
    expect(sequence.some((key) => /^[fFtT]./.test(key))).toBe(false);
    expect(weight).toBe(3); // $ then 2h
    expect(executeSequence(oneLine, 0, sequence)).toBe(7);
  });
});

describe('getRecommendedYankPasteSequence — line paste', () => {
  // Regression: a yanked line pastes below the cursor's line whatever its column, but
  // the plan used to steer to the marked first character too (`2k Y 0 4k p`).
  const threeLines: codeSnippet = {
    code: 'aaaa\nbbbb\ncccc',
    wordIndices: [],
    curlyBraceIndices: [],
    parenthesisIndices: [],
    bracketIndices: [],
    lineOffsetRanges: [
      [0, 4],
      [5, 9],
      [10, 14],
    ],
  };

  it('pastes from any column of the line, with no 0 to reach its start', () => {
    // Cursor at column 2 of the middle line; yank it and paste below the first line.
    const plan = getRecommendedYankPasteSequence(
      threeLines,
      'LINE',
      5,
      9,
      0,
      7
    );
    expect(plan?.recommendedSequence).toEqual(['y', 'y', 'k', 'p']);
    expect(plan?.recommendedWeight).toBe(4);
  });
});
