/**
 * Regression snapshot for the solver with no featured families enabled.
 *
 * Regular (non-featured) tasks must keep exactly the same recommended sequences and
 * weights after the solver learns about featured key families, because efficiency stats
 * and badges are built on them. This snapshot was recorded before the solver changed.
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
