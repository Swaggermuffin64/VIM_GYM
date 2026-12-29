/**
 * Dev-only routes for the featured-key lab (frontend /featured-lab), where each
 * featured-key family's tasks can be tried by hand with their recommended sequences.
 *
 * - GET /api/dev/featured-lab/families — every family with its keys and hint.
 * - GET /api/dev/featured-lab/tasks?family=MATCH_BRACKET — a session of that family's
 *   tasks. Nothing is recorded: no game session, no stats.
 *
 * index.ts registers these only outside production (fly.toml sets NODE_ENV=production).
 */
import type { FastifyInstance } from 'fastify';
import {
  generateFeaturedLabTasks,
  isFeaturedKeyFamily,
  listFeaturedLabFamilies,
} from '../featuredKeys/featuredKeyLab.js';

/** True when the featured-key lab routes should be served (any non-production env). */
export function shouldServeFeaturedLab(nodeEnv: string | undefined): boolean {
  return nodeEnv !== 'production';
}

export async function registerFeaturedLabRoutes(fastify: FastifyInstance) {
  fastify.get('/api/dev/featured-lab/families', async () => ({
    families: listFeaturedLabFamilies(),
  }));

  fastify.get<{ Querystring: { family?: string } }>(
    '/api/dev/featured-lab/tasks',
    async (request, reply) => {
      const { family } = request.query;
      if (!isFeaturedKeyFamily(family)) {
        return reply
          .code(400)
          .send({ error: `Unknown featured key family: ${family}` });
      }
      const tasks = generateFeaturedLabTasks(family);
      return { tasks, numTasks: tasks.length, gameId: null };
    }
  );
}
