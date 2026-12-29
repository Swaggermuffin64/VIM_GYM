/**
 * Invariant tests for tasks.ts — randomized race-task generation.
 * Each generator is drawn repeatedly; the assertions are properties that
 * must hold for ANY random draw, so failures indicate real generator bugs
 * rather than unlucky randomness.
 */
import { describe, expect, it, vi, afterEach } from 'vitest';
import * as featuredDeleteTask from './featuredKeys/featuredDeleteTask.js';
import {
  generatePositionTask,
  generateDeleteTask,
  generateYankPasteTask,
  generateRaceTaskBatches,
  checkPositionTask,
} from './tasks.js';
import { mulberry32 } from './featuredKeys/testRandom.js';
import type { Task } from './types.js';

const DRAWS = 10;

/** Recompute character offset from a 1-indexed line / 0-indexed col position. */
function positionToOffset(
  code: string,
  pos: { line: number; col: number }
): number {
  const lines = code.split('\n');
  let offset = 0;
  for (let i = 0; i < pos.line - 1 && i < lines.length; i++) {
    offset += (lines[i]?.length ?? 0) + 1;
  }
  return offset + Math.min(pos.col, lines[pos.line - 1]?.length ?? 0);
}

describe('generatePositionTask', () => {
  it('produces internally consistent navigate tasks', () => {
    for (let i = 0; i < DRAWS; i++) {
      const task = generatePositionTask();
      expect(task.type).toBe('navigate');
      expect(task.id).toBeTruthy();
      expect(task.codeSnippet.length).toBeGreaterThan(0);
      // Snippet has empty lines stripped
      expect(
        task.codeSnippet.split('\n').every((line) => line.trim().length > 0)
      ).toBe(true);
      // Target is never the starting position (featured tasks may start elsewhere)
      expect(task.targetOffset).not.toBe(task.startOffset ?? 0);
      // targetPosition and targetOffset agree
      expect(positionToOffset(task.codeSnippet, task.targetPosition)).toBe(
        task.targetOffset
      );
      // Target is a real, non-whitespace character
      const targetChar = task.codeSnippet[task.targetOffset];
      expect(targetChar).toBeDefined();
      expect(targetChar).not.toBe(' ');
      expect(targetChar).not.toBe('\t');
      if (task.recommendedSequence) {
        expect(task.recommendedSequence.length).toBeGreaterThan(0);
        expect(task.recommendedWeight).toBeGreaterThan(0);
      }
    }
  });
});

describe('generateDeleteTask', () => {
  it('produces delete tasks whose precomputed fields agree with the range', () => {
    for (let i = 0; i < DRAWS; i++) {
      const task = generateDeleteTask();
      expect(task.type).toBe('delete');
      const { from, to } = task.targetRange;
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeGreaterThan(from);
      expect(to).toBeLessThanOrEqual(task.codeSnippet.length);
      expect(task.prefix).toBe(task.codeSnippet.slice(0, from));
      expect(task.suffix).toBe(task.codeSnippet.slice(to));
      expect(task.originalMiddle).toBe(task.codeSnippet.slice(from, to));
      expect(task.expectedResult).toBe(task.prefix + task.suffix);
      expect(task.strategy).toBeTruthy();
    }
  });
});

describe('generateYankPasteTask', () => {
  it('produces yank tasks whose yankedText matches the yank range', () => {
    for (let i = 0; i < DRAWS; i++) {
      const task = generateYankPasteTask();
      expect(task.type).toBe('yank_paste');
      const { from, to } = task.yankRange;
      expect(to).toBeGreaterThan(from);
      expect(task.yankedText).toBe(task.codeSnippet.slice(from, to));
      expect(task.pasteOffset).toBeGreaterThanOrEqual(0);
      expect(task.pasteOffset).toBeLessThanOrEqual(task.codeSnippet.length);
      expect(task.expectedResults.length).toBeGreaterThan(0);
      // Every acceptable result is a real edit, not the unchanged snippet
      for (const result of task.expectedResults) {
        expect(result).not.toBe(task.codeSnippet);
        expect(result.length).toBeGreaterThan(task.codeSnippet.length);
      }
    }
  });
});

describe('generateRaceTaskBatches', () => {
  it('returns the requested count of each task type', () => {
    const batches = generateRaceTaskBatches(2);
    expect(batches.positionTasks).toHaveLength(2);
    expect(batches.deleteTasks).toHaveLength(2);
    expect(batches.yankPasteTasks).toHaveLength(2);
    expect(batches.positionTasks.every((t) => t.type === 'navigate')).toBe(
      true
    );
    expect(batches.deleteTasks.every((t) => t.type === 'delete')).toBe(true);
    expect(batches.yankPasteTasks.every((t) => t.type === 'yank_paste')).toBe(
      true
    );
  });
});

describe('checkPositionTask', () => {
  it('accepts exactly the target offset', () => {
    const task = generatePositionTask();
    expect(checkPositionTask(task, task.targetOffset)).toBe(true);
    expect(checkPositionTask(task, task.targetOffset + 1)).toBe(false);
    // A generated target can legitimately sit at offset 0 (featured navigate tasks allow it).
    if (task.targetOffset !== 0) {
      expect(checkPositionTask(task, 0)).toBe(false);
    }
  });
});

describe('featured-key mixing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('never makes a featured task when the roll is 0.99', () => {
    for (let i = 0; i < 5; i++) {
      const task = generatePositionTask(() => 0.99);
      expect(task.featuredKey).toBeUndefined();
    }
    expect(generateDeleteTask(() => 0.99).featuredKey).toBeUndefined();
    expect(generateYankPasteTask(() => 0.99).featuredKey).toBeUndefined();
  });

  it('makes valid featured navigate tasks when the roll succeeds', () => {
    const random = mulberry32(7);
    const tasks = Array.from({ length: 200 }, () =>
      generatePositionTask(random)
    );
    const featured = tasks.filter((task) => task.featuredKey);
    expect(featured.length).toBeGreaterThan(0);
    for (const task of featured) {
      expect(task.startOffset).toBeDefined();
      expect(task.startOffset).not.toBe(task.targetOffset);
      expect(task.recommendedSequence).toBeDefined();
      expect(task.targetOffset).toBeGreaterThanOrEqual(0);
      expect(task.targetOffset).toBeLessThan(task.codeSnippet.length);
    }
  });

  it('falls back to a regular delete task when the featured generator gives up', () => {
    const spy = vi
      .spyOn(featuredDeleteTask, 'tryGenerateDeleteToEndOfLineTask')
      .mockReturnValue(null);
    const task = generateDeleteTask(() => 0);
    expect(spy).toHaveBeenCalled();
    expect(task.type).toBe('delete');
    expect(task.featuredKey).toBeUndefined();
    expect(task.targetRange.from).toBeLessThan(task.targetRange.to);
  });

  it('keeps the featured share near the configured probability', () => {
    const random = mulberry32(2024);
    const total = 200;
    const tasks = Array.from({ length: total }, () =>
      generatePositionTask(random)
    );
    // Half the rolls try a featured key; about two thirds of navigate attempts find a
    // task where the key wins, so roughly a third of navigate tasks are featured.
    const share = tasks.filter((t) => t.featuredKey).length / total;
    expect(share).toBeGreaterThan(0.2);
    expect(share).toBeLessThan(0.5);
  });
});

describe('regular line-yank tasks', () => {
  // Regression: regular tasks used no featured keys, so every line yank recommended
  // `yy` even though `Y` does the same in one key.
  it('recommend Y instead of yy', () => {
    const random = mulberry32(11);
    const lineYanks: Task[] = [];
    for (let i = 0; i < 200 && lineYanks.length < 5; i++) {
      const task = generateYankPasteTask(random);
      if (
        task.type === 'yank_paste' &&
        task.strategy === 'LINE' &&
        !task.featuredKey
      ) {
        lineYanks.push(task);
      }
    }
    expect(lineYanks.length).toBeGreaterThan(0);
    for (const task of lineYanks) {
      expect(task.recommendedSequence).toContain('Y');
      expect(task.recommendedSequence).not.toContain('y');
    }
  });
});

describe('task start positions', () => {
  // Every task type starts on a random non-blank character (taskStartOffset.ts), not
  // always at offset 0, and the recommendation is solved from that start.
  const SAMPLE_SIZE = 30;

  function expectRandomNonBlankStarts(tasks: Task[]): void {
    for (const task of tasks) {
      expect(task.startOffset).toBeTypeOf('number');
      expect(task.codeSnippet[task.startOffset!]).toMatch(/\S/);
    }
    const distinctStarts = new Set(tasks.map((task) => task.startOffset));
    expect(distinctStarts.size).toBeGreaterThan(1);
  }

  it('gives navigate tasks a random start that is not the target', () => {
    const tasks = Array.from({ length: SAMPLE_SIZE }, () =>
      generatePositionTask()
    );
    expectRandomNonBlankStarts(tasks);
    for (const task of tasks) {
      if (task.type === 'navigate') {
        expect(task.startOffset).not.toBe(task.targetOffset);
      }
    }
  });

  it('gives delete tasks a random start', () => {
    expectRandomNonBlankStarts(
      Array.from({ length: SAMPLE_SIZE }, () => generateDeleteTask())
    );
  });

  it('gives yank/paste tasks a random start', () => {
    expectRandomNonBlankStarts(
      Array.from({ length: SAMPLE_SIZE }, () => generateYankPasteTask())
    );
  });
});

// Strategy focus (practice "Delete around brackets" etc.): the generator must only use
// the strategies it is given, and never swap in a featured-key task.
describe('generating with a restricted set of strategies', () => {
  /** Tries `attempts` generations, skipping snippets that offer none of the strategies. */
  function generateMany<T>(generate: () => T, attempts = 40): T[] {
    const tasks: T[] = [];
    for (let i = 0; i < attempts; i++) {
      try {
        tasks.push(generate());
      } catch {
        // This snippet has no pair of the wanted kind; the caller picks another.
      }
    }
    return tasks;
  }

  it('deletes only with the given strategies', () => {
    const around = ['PARENTHESIS', 'CURLY_BRACE', 'BRACKET'] as const;
    const tasks = generateMany(() =>
      generateDeleteTask(Math.random, { strategies: around })
    );
    expect(tasks.length).toBeGreaterThan(10);
    for (const task of tasks) {
      expect(around).toContain(task.strategy);
      expect(task.featuredKey).toBeUndefined();
    }
  });

  it('yanks only with the given strategies', () => {
    const tasks = generateMany(() =>
      generateYankPasteTask(Math.random, { strategies: ['BRACKET'] })
    );
    expect(tasks.length).toBeGreaterThan(10);
    for (const task of tasks) {
      expect(task.strategy).toBe('BRACKET');
      expect(task.featuredKey).toBeUndefined();
    }
  });
});
