import { describe, expect, it, vi } from 'vitest';
import {
  FeaturedPracticePools,
  type GenerateFeaturedBatch,
} from './featuredPracticePools.js';
import type { FeaturedKeyFamily, Task } from './types.js';

let nextId = 0;
/** `count` distinct fake tasks teaching `family`. */
function fakeTasks(family: FeaturedKeyFamily, count: number): Task[] {
  return Array.from(
    { length: count },
    () =>
      ({ id: `task-${nextId++}`, featuredKey: { family } }) as unknown as Task
  );
}

/** Fake generator: `count` distinct tasks, instantly. */
const instantBatch: GenerateFeaturedBatch = async (family, count) =>
  fakeTasks(family, count);

function makePools(
  generateBatch: GenerateFeaturedBatch = instantBatch,
  families: FeaturedKeyFamily[] = ['MATCH_BRACKET']
) {
  return new FeaturedPracticePools({
    families,
    poolSize: 30,
    generateBatch,
    retryDelayMs: 0,
  });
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

  it('runs one generation job at a time across all families', async () => {
    let running = 0;
    let mostAtOnce = 0;
    const pools = makePools(
      async (family, count) => {
        running++;
        mostAtOnce = Math.max(mostAtOnce, running);
        await new Promise((resolve) => setTimeout(resolve, 1));
        running--;
        return fakeTasks(family, count);
      },
      ['MATCH_BRACKET', 'YANK_LINE', 'FILE_EDGES']
    );
    await pools.fillAll();
    expect(mostAtOnce).toBe(1);
  });

  it('deals 10 distinct tasks once ready, then replaces them and keeps its size', async () => {
    const generateBatch = vi.fn(instantBatch);
    const pools = makePools(generateBatch);
    await pools.fillAll();
    generateBatch.mockClear();
    const pick = pools.pick('MATCH_BRACKET');
    expect(pick.status).toBe('ready');
    if (pick.status !== 'ready') return;
    expect(new Set(pick.tasks.map((task) => task.id)).size).toBe(10);
    await pools.whenIdle();
    expect(generateBatch).toHaveBeenCalledWith(
      'MATCH_BRACKET',
      10,
      expect.any(Number)
    );
    expect(pools.sizeOf('MATCH_BRACKET')).toBe(30);
  });

  // Regression (final review): overlapping top-ups grew a deck of 100 to 500.
  it('never grows past the pool size under a burst of picks', async () => {
    const pools = makePools(async (family, count) => {
      await new Promise((resolve) => setTimeout(resolve, 2));
      return fakeTasks(family, count);
    });
    await pools.fillAll();
    for (let i = 0; i < 50; i++) pools.pick('MATCH_BRACKET');
    await pools.whenIdle();
    expect(pools.sizeOf('MATCH_BRACKET')).toBe(30);
  });

  // Regression (final review): short batches shrank a deck until it served warming-up.
  it('still reaches the pool size when batches come back short', async () => {
    const pools = makePools(async (family, count) =>
      fakeTasks(family, Math.max(1, count - 3))
    );
    await pools.fillAll();
    for (let i = 0; i < 10; i++) {
      pools.pick('MATCH_BRACKET');
      await pools.whenIdle();
    }
    expect(pools.sizeOf('MATCH_BRACKET')).toBe(30);
  });

  // Regression (final review): one thrown fill job stopped a family for good.
  it('retries a family whose generation job throws', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let calls = 0;
    const pools = makePools(async (family, count) => {
      calls++;
      if (calls === 2) throw new Error('Task queue is at limit');
      return fakeTasks(family, count);
    });
    await pools.fillAll();
    expect(pools.sizeOf('MATCH_BRACKET')).toBe(30);
    error.mockRestore();
  });

  it('gives up after repeated empty batches, and the next pick tries again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let broken = true;
    const pools = makePools(async (family, count) =>
      broken ? [] : fakeTasks(family, count)
    );
    await pools.fillAll();
    expect(pools.sizeOf('MATCH_BRACKET')).toBe(0);
    expect(warn).toHaveBeenCalled();
    broken = false;
    expect(pools.pick('MATCH_BRACKET')).toEqual({ status: 'warming-up' });
    await pools.whenIdle();
    expect(pools.sizeOf('MATCH_BRACKET')).toBe(30);
    warn.mockRestore();
  });
});
