import { describe, expect, it, vi } from 'vitest';

// Piscina must never start in on-demand mode (dist/ may not even exist in dev).
const piscinaConstructed = vi.fn();
vi.mock('piscina', () => ({
  Piscina: class {
    constructor() {
      piscinaConstructed();
    }
  },
}));

const { pickTasksFromCache, waitForTaskCache, TASK_POOL_MODE } =
  await import('./taskPool.js');

describe('task pool in on-demand mode (the default outside production)', () => {
  it('runs in on-demand mode under vitest', () => {
    expect(TASK_POOL_MODE).toBe('on-demand');
  });

  it('is ready immediately', async () => {
    await expect(waitForTaskCache()).resolves.toBeUndefined();
  });

  it('generates a full mixed session on request, with content hashes', () => {
    const tasks = pickTasksFromCache();
    expect(tasks).toHaveLength(10);
    const countOf = (type: string) =>
      tasks.filter((t) => t.type === type).length;
    expect([
      countOf('navigate'),
      countOf('delete'),
      countOf('yank_paste'),
    ]).toEqual([4, 4, 2]);
    for (const task of tasks)
      expect(task.contentHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('never constructs the worker pool', () => {
    expect(piscinaConstructed).not.toHaveBeenCalled();
  });
});

describe('focused practice in on-demand mode', () => {
  it('generates a session that teaches the requested family', async () => {
    const { pickFeaturedPracticeTasks } = await import('./taskPool.js');
    const pick = pickFeaturedPracticeTasks('DELETE_TO_EOL');
    expect(pick.status).toBe('ready');
    if (pick.status !== 'ready') return;
    expect(pick.tasks.length).toBeGreaterThan(0);
    for (const task of pick.tasks) {
      expect(task.featuredKey?.family).toBe('DELETE_TO_EOL');
      expect(task.contentHash).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});

describe('strategy focus practice in on-demand mode', () => {
  it('generates a hashed session of the focus without workers', async () => {
    const { pickStrategyFocusTasks } = await import('./taskPool.js');
    const tasks = await pickStrategyFocusTasks('DELETE_AROUND_BRACKETS');
    expect(tasks).toHaveLength(10);
    for (const task of tasks) {
      expect(task.type).toBe('delete');
      expect(task.contentHash).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(piscinaConstructed).not.toHaveBeenCalled();
  });
});
