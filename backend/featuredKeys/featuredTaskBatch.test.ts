import { afterEach, describe, expect, it, vi } from 'vitest';
import * as featuredTaskSelector from './featuredTaskSelector.js';
import { generateFeaturedTaskBatch } from './featuredTaskBatch.js';
import { getFamiliesInRegularPlay } from './featuredTaskSelector.js';
import { mulberry32 } from './testRandom.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('generateFeaturedTaskBatch', () => {
  it('returns at most count tasks, all teaching the requested family', () => {
    const tasks = generateFeaturedTaskBatch('DELETE_TO_EOL', 5, {
      random: mulberry32(1),
    });
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.length).toBeLessThanOrEqual(5);
    for (const task of tasks) {
      expect(task.featuredKey?.family).toBe('DELETE_TO_EOL');
    }
  });

  it('stops after count * triesPerTask tries when nothing generates', () => {
    const generate = vi
      .spyOn(featuredTaskSelector, 'generateFeaturedTaskForFamily')
      .mockReturnValue(null);
    const tasks = generateFeaturedTaskBatch('MATCH_BRACKET', 4, {
      random: () => 0,
      triesPerTask: 3,
    });
    expect(tasks).toEqual([]);
    expect(generate).toHaveBeenCalledTimes(12);
  });
});

describe('getFamiliesInRegularPlay', () => {
  it('lists the seven families regular play rolls', () => {
    expect([...getFamiliesInRegularPlay()].sort()).toEqual(
      [
        'DELETE_TO_EOL',
        'FILE_EDGES',
        'LINE_FIRST_CHAR',
        'MATCH_BRACKET',
        'SCREEN_LINES',
        'WORD_SEARCH',
        'YANK_LINE',
      ].sort()
    );
  });
});
