import { describe, expect, it } from 'vitest';
import { CODE_SNIPPIT_OBJECTS } from '../codeSnippets.js';
import {
  tryGeneratePasteBeforeTask,
  tryGenerateYankLineTask,
} from './featuredYankPasteTask.js';
import type { codeSnippet, YankPasteTask } from '../types.js';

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

const FACTORIAL = CODE_SNIPPIT_OBJECTS[0] as codeSnippet;
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

function tasksOverSeeds(
  generate: (snippet: codeSnippet, random: () => number) => YankPasteTask | null
): YankPasteTask[] {
  return SEEDS.map((seed) => generate(FACTORIAL, mulberry32(seed))).filter(
    (task): task is YankPasteTask => task !== null
  );
}

describe('tryGenerateYankLineTask', () => {
  const tasks = tasksOverSeeds(tryGenerateYankLineTask);

  it('produces tasks for most seeds, each saving at least one keystroke', () => {
    expect(tasks.length).toBe(SEEDS.length);
    for (const task of tasks) {
      expect(task.featuredKey?.family).toBe('YANK_LINE');
      expect(task.featuredKey!.keystrokesSaved).toBeGreaterThanOrEqual(1);
    }
  });

  it('builds a linewise LINE task whose plan uses Y and accepts p and P results', () => {
    for (const task of tasks) {
      expect(task.strategy).toBe('LINE');
      expect(task.linewise).toBe(true);
      expect(task.pasteMode).toBeUndefined();
      expect(task.recommendedSequence).toContain('Y');
      expect(task.expectedResults).toHaveLength(4);
    }
  });
});

describe('tryGeneratePasteBeforeTask', () => {
  const tasks = tasksOverSeeds(tryGeneratePasteBeforeTask);

  it('produces tasks, each saving at least one keystroke', () => {
    expect(tasks.length).toBeGreaterThan(0);
    for (const task of tasks) {
      expect(task.featuredKey?.family).toBe('PASTE_BEFORE');
      expect(task.featuredKey!.keystrokesSaved).toBeGreaterThanOrEqual(1);
      expect(task.pasteMode).toBe('before');
      expect(task.recommendedSequence?.at(-1)).toBe('P');
    }
  });

  it('accepts exactly one result, with the copy matching the paste kind', () => {
    for (const task of tasks) {
      expect(task.expectedResults).toHaveLength(1);
      expect(task.description).toBe(
        task.linewise
          ? 'Yank the highlighted line and paste it on a new line above the marked line'
          : 'Yank the highlighted text and paste it right before the marker'
      );
    }
  });

  it('linewise paste on line 0 accepts only the yanked line followed by a newline', () => {
    const firstLineTasks = tasks.filter(
      (task) => task.linewise && task.pasteOffset === 0
    );
    for (const task of firstLineTasks) {
      expect(task.expectedResults[0]!.startsWith(task.yankedText + '\n')).toBe(
        true
      );
    }
  });

  it('covers both word and line yanks across seeds', () => {
    expect(tasks.some((task) => task.linewise)).toBe(true);
    expect(tasks.some((task) => !task.linewise)).toBe(true);
  });

  it('returns null for a snippet with nothing to paste before', () => {
    const single: codeSnippet = {
      code: 'a',
      wordIndices: [[0, 1]],
      curlyBraceIndices: [],
      parenthesisIndices: [],
      bracketIndices: [],
      lineOffsetRanges: [[0, 1]],
    };
    expect(tryGeneratePasteBeforeTask(single, mulberry32(1))).toBeNull();
    expect(tryGenerateYankLineTask(single, mulberry32(1))).toBeNull();
  });
});
