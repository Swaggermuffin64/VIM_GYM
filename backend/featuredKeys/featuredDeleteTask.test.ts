import { describe, expect, it } from 'vitest';
import { CODE_SNIPPIT_OBJECTS } from '../codeSnippets.js';
import { getRecommendedDeleteSequence } from '../multiplayer/vimGraph.js';
import parityCases from './featuredMotionParityCases.json' with { type: 'json' };
import { buildDeleteTask } from '../taskBuilders.js';
import { tryGenerateDeleteToEndOfLineTask } from './featuredDeleteTask.js';
import type { codeSnippet, DeleteTask } from '../types.js';
import { mulberry32 } from './testRandom.js';

const FACTORIAL = CODE_SNIPPIT_OBJECTS[0] as codeSnippet;

/** Two-line snippet whose last line has a long tail after a non-blank character. */
const LAST_LINE_SNIPPET: codeSnippet = {
  code: 'a\nfoo bar',
  wordIndices: [
    [0, 1],
    [2, 5],
    [6, 9],
  ],
  curlyBraceIndices: [],
  parenthesisIndices: [],
  bracketIndices: [],
  lineOffsetRanges: [
    [0, 1],
    [2, 9],
  ],
};

function firstTask(snippet: codeSnippet): DeleteTask | null {
  for (let seed = 1; seed <= 20; seed++) {
    const task = tryGenerateDeleteToEndOfLineTask(snippet, mulberry32(seed));
    if (task) return task;
  }
  return null;
}

describe('getRecommendedDeleteSequence TO_END_OF_LINE', () => {
  it('uses D when DELETE_TO_EOL is on (weight 4 for "return 1;")', () => {
    const rec = getRecommendedDeleteSequence(
      FACTORIAL,
      'TO_END_OF_LINE',
      49,
      58,
      0,
      { featuredFamilies: ['DELETE_TO_EOL'] }
    );
    expect(rec?.recommendedSequence.at(-1)).toBe('D');
    expect(rec?.recommendedWeight).toBe(4);
  });

  it('falls back to the d$ plan without the family (weight 5)', () => {
    const rec = getRecommendedDeleteSequence(
      FACTORIAL,
      'TO_END_OF_LINE',
      49,
      58
    );
    expect(rec?.recommendedSequence).not.toContain('D');
    expect(rec?.recommendedSequence.slice(-2)).toEqual(['d', '$']);
    expect(rec?.recommendedWeight).toBe(5);
  });

  it('measures D savings against the d$ baseline', () => {
    const task = tryGenerateDeleteToEndOfLineTask(FACTORIAL, mulberry32(1));
    expect(task).not.toBeNull();
    const baseline = getRecommendedDeleteSequence(
      FACTORIAL,
      'TO_END_OF_LINE',
      task!.targetRange.from,
      task!.targetRange.to
    );
    expect(baseline!.recommendedWeight - task!.recommendedWeight!).toBe(
      task!.featuredKey!.keystrokesSaved
    );
    expect(task!.featuredKey!.keystrokesSaved).toBeGreaterThanOrEqual(1);
  });
});

describe('tryGenerateDeleteToEndOfLineTask', () => {
  it('generates strictly cheaper D tasks for 20 seeds', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const task = tryGenerateDeleteToEndOfLineTask(
        FACTORIAL,
        mulberry32(seed)
      );
      if (!task) continue;
      expect(task.strategy).toBe('TO_END_OF_LINE');
      expect(task.recommendedSequence?.at(-1)).toBe('D');
      expect(task.featuredKey?.family).toBe('DELETE_TO_EOL');
      expect(task.featuredKey?.keystrokesSaved).toBeGreaterThanOrEqual(1);
    }
    expect(firstTask(FACTORIAL)).not.toBeNull();
  });

  it('targets the rest of the line without the newline', () => {
    const task = firstTask(FACTORIAL) as DeleteTask;
    const code = FACTORIAL.code;
    expect(task.originalMiddle).not.toContain('\n');
    const lineEnd = code.indexOf('\n', task.targetRange.from);
    expect(task.targetRange.to).toBe(lineEnd === -1 ? code.length : lineEnd);
  });

  it('on the last line removes the tail and no newline', () => {
    const task = firstTask(LAST_LINE_SNIPPET) as DeleteTask;
    expect(task).not.toBeNull();
    expect(task.targetRange.to).toBe(LAST_LINE_SNIPPET.code.length);
    expect(task.expectedResult).toBe(
      LAST_LINE_SNIPPET.code.slice(0, task.targetRange.from)
    );
    const deletedTail = LAST_LINE_SNIPPET.code.slice(task.targetRange.from);
    expect(task.expectedResult.startsWith('a\n')).toBe(true);
    expect(task.expectedResult.endsWith(deletedTail)).toBe(false);
    const resultLines = task.expectedResult.split('\n');
    expect(resultLines).toHaveLength(2);
    expect(resultLines[1]).toBe(
      LAST_LINE_SNIPPET.code.slice(2, task.targetRange.from)
    );
  });

  it('returns null when no line has two characters to delete', () => {
    const tinyLines: codeSnippet = {
      ...LAST_LINE_SNIPPET,
      code: 'a\nb',
      wordIndices: [
        [0, 1],
        [2, 3],
      ],
      lineOffsetRanges: [
        [0, 1],
        [2, 3],
      ],
    };
    expect(
      tryGenerateDeleteToEndOfLineTask(tinyLines, mulberry32(1))
    ).toBeNull();
  });
});

describe('D matches the real editor (parity fixture)', () => {
  const dCases = parityCases.cases.filter((c) => c.keys.join('') === 'D');

  it('has the mid-line and last-line cases', () => {
    expect(dCases.map((c) => c.name)).toEqual([
      'D mid-line deletes to end of line',
      'D on last line',
    ]);
  });

  for (const parityCase of dCases) {
    it(`expectedResult equals the editor doc: ${parityCase.name}`, () => {
      const lineEndOrEnd = parityCase.doc.indexOf('\n', parityCase.startOffset);
      const lineEnd =
        lineEndOrEnd === -1 ? parityCase.doc.length : lineEndOrEnd;
      const task = buildDeleteTask(
        parityCase.doc,
        parityCase.startOffset,
        lineEnd,
        'TO_END_OF_LINE',
        null,
        parityCase.startOffset
      );
      expect(task.expectedResult).toBe(parityCase.expectedDoc);
    });
  }
});
