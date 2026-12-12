import { describe, it, expect } from 'vitest';
import { CODE_SNIPPIT_OBJECTS } from '../codeSnippets.js';
import {
  FEATURED_TASK_PROBABILITY,
  MAX_FEATURED_GENERATION_ATTEMPTS,
  maybeGenerateFeaturedTask,
} from './featuredTaskSelector.js';
import type { codeSnippet } from '../types.js';

const BUBBLE_SORT = CODE_SNIPPIT_OBJECTS[3] as codeSnippet;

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

describe('featured task configuration', () => {
  it('uses the agreed probability and attempt budget', () => {
    expect(FEATURED_TASK_PROBABILITY).toBe(0.25);
    expect(MAX_FEATURED_GENERATION_ATTEMPTS).toBe(5);
  });
});

describe('maybeGenerateFeaturedTask', () => {
  it('returns null for every task type when the roll is at or above the probability', () => {
    for (const taskType of ['navigate', 'delete', 'yank_paste'] as const) {
      expect(
        maybeGenerateFeaturedTask(taskType, BUBBLE_SORT, () => 0.99)
      ).toBeNull();
      expect(
        maybeGenerateFeaturedTask(
          taskType,
          BUBBLE_SORT,
          () => FEATURED_TASK_PROBABILITY
        )
      ).toBeNull();
    }
  });

  it('produces a featured task of the right type when the roll succeeds', () => {
    for (const taskType of ['navigate', 'delete', 'yank_paste'] as const) {
      let found = null;
      for (let seed = 1; seed <= 30 && !found; seed++) {
        const random = mulberry32(seed);
        let first = true;
        found = maybeGenerateFeaturedTask(taskType, BUBBLE_SORT, () => {
          if (first) {
            first = false;
            return 0; // force the probability roll to succeed
          }
          return random();
        });
      }
      expect(found, taskType).not.toBeNull();
      expect(found?.type).toBe(taskType);
      expect(found?.featuredKey).toBeDefined();
    }
  });
});
