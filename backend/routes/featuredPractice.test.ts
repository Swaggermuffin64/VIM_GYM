import { describe, it, expect, vi, beforeEach } from 'vitest';
import Fastify from 'fastify';

vi.mock('../taskPool.js', () => ({ pickFeaturedPracticeTasks: vi.fn() }));
vi.mock('../practiceSession.js', () => ({
  createPracticeGameSession: vi.fn(async () => null),
}));

import { pickFeaturedPracticeTasks } from '../taskPool.js';
import { createPracticeGameSession } from '../practiceSession.js';
import { registerFeaturedPracticeRoutes } from './featuredPractice.js';

const pick = vi.mocked(pickFeaturedPracticeTasks);

async function getSession(family: string) {
  const app = Fastify();
  await app.register(registerFeaturedPracticeRoutes);
  return app.inject({ url: `/api/task/practice/featured?family=${family}` });
}

beforeEach(() => {
  pick.mockReset();
});

describe('GET /api/task/practice/featured', () => {
  it('rejects an unknown family with 400', async () => {
    const response = await getSession('UNKNOWN');
    expect(response.statusCode).toBe(400);
    expect(pick).not.toHaveBeenCalled();
  });

  it('rejects a lab-only family with 400', async () => {
    const response = await getSession('ENCLOSING_BRACKET');
    expect(response.statusCode).toBe(400);
    expect(pick).not.toHaveBeenCalled();
  });

  it('answers 200 warmingUp while the pool fills', async () => {
    pick.mockReturnValue({ status: 'warming-up' });
    const response = await getSession('MATCH_BRACKET');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ warmingUp: true });
  });

  it('serves the tasks with a null gameId for an anonymous visitor', async () => {
    const tasks = [{ id: 'task-1', type: 'navigate' }] as never[];
    pick.mockReturnValue({ status: 'ready', tasks });
    const response = await getSession('MATCH_BRACKET');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ tasks, gameId: null });
    expect(vi.mocked(createPracticeGameSession)).toHaveBeenCalled();
  });

  it('answers 503 when on-demand generation produced nothing', async () => {
    pick.mockReturnValue({ status: 'ready', tasks: [] });
    const response = await getSession('MATCH_BRACKET');
    expect(response.statusCode).toBe(503);
  });
});
