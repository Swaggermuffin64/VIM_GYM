import { describe, it, expect, vi } from 'vitest';
import type { FastifyRequest } from 'fastify';

vi.mock('./auth/httpAuth.js', () => ({
  tryResolveSupabaseUser: vi.fn(async () => ({ id: 'user-1' })),
}));
vi.mock('./db/stats.js', () => ({
  upsertTasksOnFirstUse: vi.fn(async () => {}),
  createGameSession: vi.fn(async () => 42),
}));

import { createGameSession } from './db/stats.js';
import { createPracticeGameSession } from './practiceSession.js';
import type { Task } from './types.js';

const request = {} as FastifyRequest;

describe('createPracticeGameSession', () => {
  it('creates a practice game for a signed-in player', async () => {
    const tasks = [{ id: 'a', contentHash: 'h1' }] as unknown as Task[];
    await expect(createPracticeGameSession(request, tasks)).resolves.toBe(42);
    expect(vi.mocked(createGameSession)).toHaveBeenCalledWith(
      expect.objectContaining({
        playMode: 'practice',
        taskHashes: ['h1'],
        userIds: ['user-1'],
      })
    );
  });

  it('creates nothing when a task has no content hash', async () => {
    const tasks = [{ id: 'a' }] as unknown as Task[];
    await expect(createPracticeGameSession(request, tasks)).resolves.toBeNull();
  });
});
