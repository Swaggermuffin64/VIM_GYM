import { describe, expect, it } from 'vitest';

import { CODE_SNIPPIT_OBJECTS } from './codeSnippets.js';
import { generateFindOnLineTask, MIN_FIND_DISTANCE } from './findOnLineTask.js';
import { mulberry32 } from './featuredKeys/testRandom.js';
import {
  replaySequenceEndState,
  shortestVimSequenceLazy,
} from './multiplayer/vimGraph.js';
import type { PositionTask } from './types.js';

const FIND_KEY = /^[fFtT].$/;

function lineOf(code: string, offset: number): number {
  return code.slice(0, offset).split('\n').length - 1;
}

function snippetFor(task: PositionTask) {
  const snippet = CODE_SNIPPIT_OBJECTS.find((s) => s.code === task.codeSnippet);
  if (!snippet) throw new Error('task is not on a known snippet');
  return snippet;
}

function columnOf(code: string, offset: number): number {
  return offset - (code.lastIndexOf('\n', offset - 1) + 1);
}

describe('find-on-line navigate tasks', () => {
  const random = mulberry32(7);
  const tasks = Array.from({ length: 20 }, (_, index) =>
    generateFindOnLineTask(random, index % 2 === 0 ? 'forward' : 'backward')
  ).filter((task): task is PositionTask => task !== null);

  it('finds a task for nearly every try', () => {
    expect(tasks.length).toBeGreaterThanOrEqual(18);
  });

  it('puts the target on the start line, a few columns away', () => {
    for (const task of tasks) {
      const code = task.codeSnippet;
      expect(lineOf(code, task.targetOffset)).toBe(
        lineOf(code, task.startOffset!)
      );
      expect(
        Math.abs(task.targetOffset - task.startOffset!)
      ).toBeGreaterThanOrEqual(MIN_FIND_DISTANCE);
    }
  });

  it('recommends a find that reaches the target', () => {
    for (const task of tasks) {
      expect(task.recommendedSequence!.some((key) => FIND_KEY.test(key))).toBe(
        true
      );
      const snippet = snippetFor(task);
      const landing = replaySequenceEndState(
        snippet,
        task.startOffset!,
        columnOf(task.codeSnippet, task.startOffset!),
        task.recommendedSequence!
      );
      expect(landing.offset).toBe(task.targetOffset);
    }
  });

  it('only serves tasks where the find saves keystrokes', () => {
    for (const task of tasks) {
      const [weightWithoutFinds] = shortestVimSequenceLazy(
        snippetFor(task),
        task.startOffset!,
        task.targetOffset,
        columnOf(task.codeSnippet, task.startOffset!),
        { withoutFindKeys: true }
      );
      expect(weightWithoutFinds).toBeGreaterThan(task.recommendedWeight!);
    }
  });

  it('teaches the backward finds F and T as well as f and t', () => {
    const findKeys = tasks.flatMap((task) =>
      task.recommendedSequence!.filter((key) => FIND_KEY.test(key))
    );
    expect(findKeys.some((key) => /^[ft]/.test(key))).toBe(true);
    expect(findKeys.some((key) => /^[FT]/.test(key))).toBe(true);
  });

  it('moves left of the start for a backward task', () => {
    const task = generateFindOnLineTask(mulberry32(3), 'backward')!;
    expect(task.targetOffset).toBeLessThan(task.startOffset!);
  });
});
