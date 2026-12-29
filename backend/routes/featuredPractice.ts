/**
 * Focused key practice: a session of tasks that all teach one featured key, served to
 * the public /practice/<key> pages.
 *
 * GET /api/task/practice/featured?family=MATCH_BRACKET
 * - 400 when the family is unknown or not in regular play (lab-only families).
 * - 200 `{ warmingUp: true }` while that family's pool is still filling after a deploy
 *   (a 200, not a 503, so nothing on Fly reads it as an unhealthy instance).
 * - 503 when on-demand generation produced no tasks (a server fault).
 * - 200 `{ tasks, numTasks, gameId }` otherwise, like /api/task/practice.
 */
import type { FastifyInstance } from 'fastify';
import { isFeaturedKeyFamily } from '../featuredKeys/featuredKeyLab.js';
import { getFamiliesInRegularPlay } from '../featuredKeys/featuredTaskSelector.js';
import { createPracticeGameSession } from '../practiceSession.js';
import { pickFeaturedPracticeTasks } from '../taskPool.js';

export async function registerFeaturedPracticeRoutes(fastify: FastifyInstance) {
  const familiesInRegularPlay = getFamiliesInRegularPlay();

  fastify.get<{ Querystring: { family?: string } }>(
    '/api/task/practice/featured',
    async (request, reply) => {
      const { family } = request.query;
      if (
        !isFeaturedKeyFamily(family) ||
        !familiesInRegularPlay.includes(family)
      ) {
        return reply
          .code(400)
          .send({ error: `No focused practice for family: ${family}` });
      }
      const pick = pickFeaturedPracticeTasks(family);
      if (pick.status === 'warming-up') return { warmingUp: true };
      if (pick.tasks.length === 0) {
        return reply
          .code(503)
          .send({ error: `No ${family} tasks could be generated` });
      }
      const gameId = await createPracticeGameSession(request, pick.tasks);
      return { tasks: pick.tasks, numTasks: pick.tasks.length, gameId };
    }
  );
}
