import { describe, expect, it, vi } from 'vitest';

// Workers answer mixed-pool jobs at once but never finish featured jobs, so the
// family pools stay empty while the mixed pool is ready.
vi.mock('piscina', () => ({
  Piscina: class {
    run(_args: unknown, options: { name: string }) {
      if (options.name === 'generateFeaturedTasks')
        return new Promise(() => {});
      const count = typeof _args === 'number' ? _args : 0;
      const type =
        options.name === 'generatePositionTasks'
          ? 'navigate'
          : options.name === 'generateDeleteTasks'
            ? 'delete'
            : 'yank_paste';
      return Promise.resolve(
        Array.from({ length: count }, (_, i) => ({ id: `${type}-${i}`, type }))
      );
    }
  },
}));

vi.stubEnv('TASK_POOL_MODE', 'pregenerated');
vi.stubEnv('TASK_CACHE_NAVIGATE_COUNT', '4');
vi.stubEnv('TASK_CACHE_DELETE_COUNT', '4');
vi.stubEnv('TASK_CACHE_YANK_PASTE_COUNT', '2');
const {
  waitForTaskCache,
  pickTasksFromCache,
  pickFeaturedPracticeTasks,
  TASK_POOL_MODE,
} = await import('./taskPool.js');

describe('task pool in pregenerated mode', () => {
  it('runs in pregenerated mode', () => {
    expect(TASK_POOL_MODE).toBe('pregenerated');
  });

  it('is ready for mixed sessions before the family pools fill', async () => {
    await waitForTaskCache();
    expect(pickTasksFromCache()).toHaveLength(10);
    expect(pickFeaturedPracticeTasks('MATCH_BRACKET')).toEqual({
      status: 'warming-up',
    });
  });
});
