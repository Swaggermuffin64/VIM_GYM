import { describe, it, expect } from 'vitest';
import { CODE_SNIPPIT_OBJECTS } from '../codeSnippets.js';
import {
  getFamiliesForTaskType,
  FEATURED_KEY_FAMILIES,
} from './featuredKeyFamilies.js';
import {
  getFeaturedTargetCandidates,
  tryGenerateFeaturedNavigateTask,
  planFeaturedNavigation,
} from './featuredNavigateTask.js';
import { shortestVimSequenceLazy } from '../multiplayer/vimGraph.js';
import type { codeSnippet, FeaturedKeyFamily, PositionTask } from '../types.js';
import { mulberry32 } from './testRandom.js';
import { FAMILIES_EXCLUDED_FROM_SELECTION } from './featuredTaskSelector.js';

const BUBBLE_SORT = CODE_SNIPPIT_OBJECTS[3] as codeSnippet;
/** Bubble sort has no pair where `f{c};;` is optimal, so REPEAT_FIND is tested on snippet 2. */
const REPEAT_FIND_SNIPPET = CODE_SNIPPIT_OBJECTS[2] as codeSnippet;

function snippetFor(family: FeaturedKeyFamily): codeSnippet {
  return family === 'REPEAT_FIND' ? REPEAT_FIND_SNIPPET : BUBBLE_SORT;
}

function firstTask(
  family: FeaturedKeyFamily,
  snippet: codeSnippet
): PositionTask | null {
  for (let seed = 1; seed <= 20; seed++) {
    const task = tryGenerateFeaturedNavigateTask(
      family,
      snippet,
      mulberry32(seed)
    );
    if (task) return task;
  }
  return null;
}

/** Families regular play rolls; the excluded ones rarely or never generate a task. */
const FAMILIES_IN_REGULAR_PLAY = getFamiliesForTaskType('navigate').filter(
  (family) => !FAMILIES_EXCLUDED_FROM_SELECTION.includes(family)
);

describe('tryGenerateFeaturedNavigateTask', () => {
  for (const family of FAMILIES_IN_REGULAR_PLAY) {
    it(`yields a task for ${family} on a snippet that suits it`, () => {
      const snippet = snippetFor(family);
      const task = firstTask(family, snippet);
      expect(task).not.toBeNull();
      if (!task) return;
      const familyKeys =
        family === 'REPEAT_FIND'
          ? [';', ',']
          : FEATURED_KEY_FAMILIES[family].solverMotionKeys;
      expect(
        task.recommendedSequence!.some((t) => familyKeys.includes(t))
      ).toBe(true);
      expect(task.featuredKey?.family).toBe(family);
      expect(task.startOffset).not.toBe(task.targetOffset);
      const saved = task.featuredKey!.keystrokesSaved;
      expect(saved).toBeGreaterThanOrEqual(1);

      // Savings are measured against the base keys plus every other featured
      // navigation key, so the featured key beats them all.
      const [bestWithoutFamily] = shortestVimSequenceLazy(
        snippet,
        task.startOffset!,
        task.targetOffset,
        task.startOffset! -
          (snippet.code.lastIndexOf('\n', task.startOffset! - 1) + 1),
        {
          featuredFamilies: getFamiliesForTaskType('navigate').filter(
            (other) => other !== family
          ),
        }
      );
      expect(bestWithoutFamily).toBe(task.recommendedWeight! + saved);
    });
  }

  it('returns null when the snippet has nothing for the family', () => {
    const noBrackets = {
      code: 'let a = 1\nlet b = 2',
      wordIndices: [],
      curlyBraceIndices: [],
      parenthesisIndices: [],
      bracketIndices: [],
      lineOffsetRanges: [
        [0, 9],
        [10, 19],
      ],
    } as codeSnippet;
    expect(() =>
      tryGenerateFeaturedNavigateTask(
        'MATCH_BRACKET',
        noBrackets,
        mulberry32(1)
      )
    ).not.toThrow();
    expect(
      tryGenerateFeaturedNavigateTask(
        'MATCH_BRACKET',
        noBrackets,
        mulberry32(1)
      )
    ).toBeNull();
  });
});

describe('planFeaturedNavigation', () => {
  // Regression (reported from the featured-key lab): reverse_list served a `]}` task to
  // its final `}`, which `G` reaches in one key. A featured key must beat the other
  // featured navigation keys too, not just the base keys.
  it('rejects a family when another featured key is faster', () => {
    const reverseList = CODE_SNIPPIT_OBJECTS[4]!;
    const startOnLine1 = 51; // first non-blank of `struct Node *prev = NULL;`
    const finalBrace = reverseList.code.length - 1;
    expect(
      planFeaturedNavigation(
        'ENCLOSING_BRACKET',
        reverseList,
        startOnLine1,
        finalBrace
      )
    ).toBeNull();
    expect(
      planFeaturedNavigation(
        'FILE_EDGES',
        reverseList,
        startOnLine1,
        finalBrace
      )?.featured.sequence
    ).toEqual(['G']);
  });
});

describe('getFeaturedTargetCandidates', () => {
  it('returns no SCREEN_LINES candidates for snippets over 16 lines', () => {
    const tall = { ...BUBBLE_SORT, code: Array(17).fill('x = 1').join('\n') };
    expect(getFeaturedTargetCandidates('SCREEN_LINES', tall)).toEqual([]);
  });

  it('targets only the middle line for SCREEN_LINES, where M lands', () => {
    const fiveLines = {
      ...BUBBLE_SORT,
      code: 'a = 1\nb = 2\n  mid\nd = 4\ne = 5',
    };
    // Lines start at 0, 6, 12, 18, 24; the middle line is `  mid` (offsets 14-16).
    expect(getFeaturedTargetCandidates('SCREEN_LINES', fiveLines)).toEqual([
      14, 15, 16,
    ]);
  });

  it('returns only bracket offsets for MATCH_BRACKET', () => {
    const offsets = getFeaturedTargetCandidates('MATCH_BRACKET', BUBBLE_SORT);
    expect(offsets.length).toBeGreaterThan(0);
    for (const o of offsets) expect('(){}[]').toContain(BUBBLE_SORT.code[o]);
  });
});
