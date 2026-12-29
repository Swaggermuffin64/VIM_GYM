// backend/routes/featuredLab.test.ts
import { describe, it, expect, vi } from 'vitest';
import Fastify from 'fastify';

vi.mock('../featuredKeys/featuredKeyLab.js', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('../featuredKeys/featuredKeyLab.js')
  >()),
  // Real generation is covered by featuredKeyLab.test.ts; keep route tests fast.
  generateFeaturedLabTasks: vi.fn(() => [{ id: 'task-1', type: 'navigate' }]),
}));

import { generateFeaturedLabTasks } from '../featuredKeys/featuredKeyLab.js';
import {
  registerFeaturedLabRoutes,
  shouldServeFeaturedLab,
} from './featuredLab.js';

async function buildApp() {
  const app = Fastify();
  await app.register(registerFeaturedLabRoutes);
  return app;
}

describe('featured-key lab routes', () => {
  it('lists the featured key families', async () => {
    const app = await buildApp();
    const response = await app.inject({
      url: '/api/dev/featured-lab/families',
    });
    expect(response.statusCode).toBe(200);
    const families = response.json().families as { family: string }[];
    expect(families.map((summary) => summary.family)).toContain(
      'MATCH_BRACKET'
    );
  });

  it('serves tasks for a valid family without a game session', async () => {
    const app = await buildApp();
    const response = await app.inject({
      url: '/api/dev/featured-lab/tasks?family=MATCH_BRACKET',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      tasks: [{ id: 'task-1', type: 'navigate' }],
      numTasks: 1,
      gameId: null,
    });
    expect(generateFeaturedLabTasks).toHaveBeenCalledWith('MATCH_BRACKET');
  });

  it('rejects an unknown or missing family', async () => {
    const app = await buildApp();
    const unknown = await app.inject({
      url: '/api/dev/featured-lab/tasks?family=NOPE',
    });
    expect(unknown.statusCode).toBe(400);
    const missing = await app.inject({ url: '/api/dev/featured-lab/tasks' });
    expect(missing.statusCode).toBe(400);
  });
});

describe('shouldServeFeaturedLab', () => {
  it('serves the lab everywhere except production', () => {
    expect(shouldServeFeaturedLab('production')).toBe(false);
    expect(shouldServeFeaturedLab('development')).toBe(true);
    expect(shouldServeFeaturedLab(undefined)).toBe(true);
  });
});
