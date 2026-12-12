import { describe, it, expect } from 'vitest';
import { CODE_SNIPPIT_OBJECTS } from '../codeSnippets.js';
import {
  getFamiliesForTaskType,
  FEATURED_KEY_FAMILIES,
} from './featuredKeyFamilies.js';
import {
  getFeaturedTargetCandidates,
  tryGenerateFeaturedNavigateTask,
} from './featuredNavigateTask.js';
import { shortestVimSequenceLazy } from '../multiplayer/vimGraph.js';
import type { codeSnippet, FeaturedKeyFamily, PositionTask } from '../types.js';

/** Small seeded PRNG so tests are reproducible. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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

describe('tryGenerateFeaturedNavigateTask', () => {
  for (const family of getFamiliesForTaskType('navigate')) {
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
      if (family === 'REPEAT_FIND') expect(saved).toBe(0);
      else expect(saved).toBeGreaterThanOrEqual(1);

      const [baseWeight] = shortestVimSequenceLazy(
        snippet,
        task.startOffset!,
        task.targetOffset,
        task.startOffset! -
          (snippet.code.lastIndexOf('\n', task.startOffset! - 1) + 1)
      );
      expect(baseWeight).toBe(task.recommendedWeight! + saved);
    });
  }

  it('REPEAT_FIND tasks start before the target on the same line with a ; plan', () => {
    const task = firstTask('REPEAT_FIND', REPEAT_FIND_SNIPPET)!;
    const code = REPEAT_FIND_SNIPPET.code;
    const lineOf = (o: number) => code.slice(0, o).split('\n').length;
    expect(task.startOffset!).toBeLessThan(task.targetOffset);
    expect(lineOf(task.startOffset!)).toBe(lineOf(task.targetOffset));
    expect(task.recommendedSequence).toContain(';');
  });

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

describe('getFeaturedTargetCandidates', () => {
  it('returns no SCREEN_LINES candidates for snippets over 16 lines', () => {
    const tall = { ...BUBBLE_SORT, code: Array(17).fill('x = 1').join('\n') };
    expect(getFeaturedTargetCandidates('SCREEN_LINES', tall)).toEqual([]);
  });

  it('returns only bracket offsets for MATCH_BRACKET', () => {
    const offsets = getFeaturedTargetCandidates('MATCH_BRACKET', BUBBLE_SORT);
    expect(offsets.length).toBeGreaterThan(0);
    for (const o of offsets) expect('(){}[]').toContain(BUBBLE_SORT.code[o]);
  });
});
