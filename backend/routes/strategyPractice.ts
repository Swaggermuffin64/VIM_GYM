/**
 * Strategy focus practice: a session of regular delete or yank tasks that all use one
 * kind of edit (e.g. delete around brackets), served to the public /practice/<focus>
 * pages. See practiceStrategyFocus.ts.
 *
 * GET /api/task/practice/strategy?focus=DELETE_AROUND_BRACKETS
 * - 400 when the focus is unknown.
 * - 503 when no tasks could be generated (a server fault).
 * - 200 `{ tasks, numTasks, gameId }` otherwise, like /api/task/practice.
 */
import type { FastifyInstance } from 'fastify';
import { isPracticeStrategyFocus } from '../practiceStrategyFocus.js';
import { createPracticeGameSession } from '../practiceSession.js';
import { pickStrategyFocusTasks } from '../taskPool.js';

export async function registerStrategyPracticeRoutes(fastify: FastifyInstance) {
  fastify.get<{ Querystring: { focus?: string } }>(
    '/api/task/practice/strategy',
    async (request, reply) => {
      const { focus } = request.query;
      if (!isPracticeStrategyFocus(focus)) {
        return reply.code(400).send({ error: 'Unknown practice focus' });
      }
      const tasks = await pickStrategyFocusTasks(focus);
      if (tasks.length === 0) {
        return reply
          .code(503)
          .send({ error: `No ${focus} tasks could be generated` });
      }
      const gameId = await createPracticeGameSession(request, tasks);
      return { tasks, numTasks: tasks.length, gameId };
    }
  );
}
