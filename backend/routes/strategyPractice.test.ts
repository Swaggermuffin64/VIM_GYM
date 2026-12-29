import { describe, it, expect, vi, beforeEach } from 'vitest';
import Fastify from 'fastify';
import type { Task } from '../types.js';

vi.mock('../taskPool.js', () => ({ pickStrategyFocusTasks: vi.fn() }));
vi.mock('../practiceSession.js', () => ({
  createPracticeGameSession: vi.fn(async () => 42),
}));

import { pickStrategyFocusTasks } from '../taskPool.js';
import { registerStrategyPracticeRoutes } from './strategyPractice.js';

const pick = vi.mocked(pickStrategyFocusTasks);

async function getSession(focus: string) {
  const app = Fastify();
  await app.register(registerStrategyPracticeRoutes);
  return app.inject({ url: `/api/task/practice/strategy?focus=${focus}` });
}

beforeEach(() => pick.mockReset());

describe('GET /api/task/practice/strategy', () => {
  it('rejects an unknown focus with 400 and a fixed message', async () => {
    const response = await getSession('NOPE');
    expect(response.statusCode).toBe(400);
    expect(response.body).not.toContain('NOPE');
    expect(pick).not.toHaveBeenCalled();
  });

  it('serves the session with a game id', async () => {
    const tasks = [{ id: 't1' }] as unknown as Task[];
    pick.mockResolvedValue(tasks);
    const response = await getSession('YANK_BRACKETS');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ tasks, numTasks: 1, gameId: 42 });
    expect(pick).toHaveBeenCalledWith('YANK_BRACKETS');
  });

  it('answers 503 when no tasks could be generated', async () => {
    pick.mockResolvedValue([]);
    const response = await getSession('DELETE_INSIDE_BRACKETS');
    expect(response.statusCode).toBe(503);
  });
});
