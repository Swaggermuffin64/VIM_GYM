import { describe, expect, it, vi } from 'vitest';
import {
  FeaturedPracticePools,
  type GenerateFeaturedBatch,
} from './featuredPracticePools.js';
import type { FeaturedKeyFamily, Task } from './types.js';

let nextId = 0;
/** Fake generator: `count` distinct tasks teaching `family`, instantly. */
const instantBatch: GenerateFeaturedBatch = async (family, count) =>
  Array.from(
    { length: count },
    () =>
      ({ id: `task-${nextId++}`, featuredKey: { family } }) as unknown as Task
  );

function makePools(
  generateBatch: GenerateFeaturedBatch = instantBatch,
  families: FeaturedKeyFamily[] = ['MATCH_BRACKET']
) {
  return new FeaturedPracticePools({ families, poolSize: 30, generateBatch });
}

describe('FeaturedPracticePools', () => {
  it('reports warming up before a family holds a full session', () => {
    expect(makePools().pick('MATCH_BRACKET')).toEqual({ status: 'warming-up' });
  });

  it('fills every family to the pool size', async () => {
    const pools = makePools(instantBatch, ['MATCH_BRACKET', 'YANK_LINE']);
    await pools.fillAll();
    expect(pools.sizeOf('MATCH_BRACKET')).toBe(30);
    expect(pools.sizeOf('YANK_LINE')).toBe(30);
  });

  it('stops filling a family whose batch comes back empty', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const pools = makePools(async () => []);
    await pools.fillAll();
    expect(pools.sizeOf('MATCH_BRACKET')).toBe(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('deals 10 distinct tasks once ready and tops up that family once', async () => {
    const generateBatch = vi.fn(instantBatch);
    const pools = makePools(generateBatch);
    await pools.fillAll();
    generateBatch.mockClear();
    const pick = pools.pick('MATCH_BRACKET');
    expect(pick.status).toBe('ready');
    if (pick.status !== 'ready') return;
    expect(new Set(pick.tasks.map((task) => task.id)).size).toBe(10);
    expect(generateBatch).toHaveBeenCalledTimes(1);
    expect(generateBatch.mock.calls[0]?.[0]).toBe('MATCH_BRACKET');
    expect(generateBatch.mock.calls[0]?.[1]).toBe(10);
  });

  it('keeps its tasks when a top-up fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let failNext = false;
    const pools = makePools(async (family, count, tries) => {
      if (failNext) throw new Error('worker crashed');
      return instantBatch(family, count, tries);
    });
    await pools.fillAll();
    failNext = true;
    pools.pick('MATCH_BRACKET');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(pools.sizeOf('MATCH_BRACKET')).toBe(30);
    error.mockRestore();
  });
});
