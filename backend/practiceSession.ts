import type { FastifyRequest } from 'fastify';
import { tryResolveSupabaseUser } from './auth/httpAuth.js';
import { createGameSession, upsertTasksOnFirstUse } from './db/stats.js';
import type { Task } from './types.js';

/**
 * Records a practice run's tasks as a `practice` game session for a signed-in player,
 * so the finished run can be submitted for stats. Returns the game id, or null for an
 * anonymous visitor or when a task lacks its content hash. Shared by mixed practice
 * (/api/task/practice) and focused key practice (/api/task/practice/featured).
 */
export async function createPracticeGameSession(
  request: FastifyRequest,
  tasks: Task[]
): Promise<number | null> {
  const user = await tryResolveSupabaseUser(request);
  if (!user) return null;
  const taskHashes = tasks
    .map((task) => task.contentHash)
    .filter((hash): hash is string => typeof hash === 'string');
  if (taskHashes.length !== tasks.length) return null;
  await upsertTasksOnFirstUse(tasks);
  return createGameSession({
    playMode: 'practice',
    taskHashes,
    startedAt: new Date(),
    userIds: [user.id],
  });
}
