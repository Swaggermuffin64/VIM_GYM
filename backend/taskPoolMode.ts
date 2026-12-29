/**
 * How the task pool gets its tasks. `pregenerated` fills pools at startup on worker
 * threads so requests are instant (production). `on-demand` fills nothing and generates
 * each request's tasks in the main process (development and tests), so the server starts
 * at once and code edits apply without rebuilding the workers' compiled `dist/` code.
 */
export type TaskPoolMode = 'on-demand' | 'pregenerated';

/**
 * Picks the pool mode from the environment. Production is always `pregenerated`;
 * elsewhere `TASK_POOL_MODE=pregenerated` opts in (to test that path locally) and the
 * default is `on-demand`.
 */
export function resolveTaskPoolMode(env: NodeJS.ProcessEnv): TaskPoolMode {
  if (env.NODE_ENV === 'production') return 'pregenerated';
  return env.TASK_POOL_MODE === 'pregenerated' ? 'pregenerated' : 'on-demand';
}
