/**
 * Regression snapshot for the solver with no featured families enabled.
 *
 * Regular (non-featured) tasks must keep exactly the same recommended sequences and
 * weights after the solver learns about featured key families, because efficiency stats
 * and badges are built on them. This snapshot was recorded before the solver changed.
 *
 * Re-recorded once on purpose (2026-12-12) when bracket text objects started using the
 * editor's exact pair rules (bracketTextObject.ts): inner deletes over the fixed range
 * below, which is not a bracket pair, now return null instead of plans like `w d i {`
 * that would not delete that range in the editor. Nothing else in the snapshot changed.
 *
 * Re-recorded again (2026-12-12) when counts on line motions (j/k/+/-) started costing
 * their digits (`8j` = 2) instead of their value. Weights drop, and a few routes switch
 * to one longer visible count (e.g. `6 j w 2 j` → `8 j fa`).
 *
 * Extended (2026-12-12) with entries for the 10 Rust and Java snippets (indices 5-14).
 * The entries for the original 5 C snippets did not change.
 */
import { describe, expect, it } from 'vitest';
import { CODE_SNIPPIT_OBJECTS } from '../codeSnippets.js';
import {
  shortestVimSequenceLazy,
  getRecommendedDeleteSequence,
  getRecommendedYankPasteSequence,
} from './vimGraph.js';
import type { DeleteStrategy, YankStrategy } from '../types.js';

const NAVIGATION_TARGET_STRIDE = 7;
const DELETE_STRATEGIES: DeleteStrategy[] = [
  'WORD',
  'CURLY_BRACE',
  'INNER_CURLY_BRACE',
  'PARENTHESIS',
  'INNER_PARENTHESIS',
  'BRACKET',
  'INNER_BRACKET',
  'RANDOM',
];
const YANK_STRATEGIES: YankStrategy[] = ['WORD', 'LINE', 'BRACKET'];
const FIXED_RANGE_FROM = 4;
const FIXED_RANGE_TO = 9;
const FIXED_PASTE_OFFSET = 15;

describe('default solver output (no featured families)', () => {
  it('matches the recorded navigation, delete and yank recommendations', () => {
    const results = CODE_SNIPPIT_OBJECTS.map((snippet, snippetIndex) => {
      const navigation: Array<[number, number, string[]]> = [];
      let nonWhitespaceSeen = 0;
      for (let target = 0; target < snippet.code.length; target++) {
        if (/\s/.test(snippet.code[target] ?? ' ')) continue;
        if (nonWhitespaceSeen++ % NAVIGATION_TARGET_STRIDE !== 0) continue;
        const [weight, sequence] = shortestVimSequenceLazy(snippet, 0, target);
        navigation.push([target, weight, sequence]);
      }

      const deletes = DELETE_STRATEGIES.map((strategy) =>
        getRecommendedDeleteSequence(
          snippet,
          strategy,
          FIXED_RANGE_FROM,
          FIXED_RANGE_TO
        )
      );
      const yanks = YANK_STRATEGIES.map((strategy) =>
        getRecommendedYankPasteSequence(
          snippet,
          strategy,
          FIXED_RANGE_FROM,
          FIXED_RANGE_TO,
          FIXED_PASTE_OFFSET
        )
      );
      return { snippetIndex, navigation, deletes, yanks };
    });
    expect(results).toMatchSnapshot();
  });
});
