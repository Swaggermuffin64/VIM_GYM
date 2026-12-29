import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  fetchFeaturedPracticeSession,
  WarmingUpError,
} from './featuredPractice';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('fetchFeaturedPracticeSession', () => {
  it('returns the tasks and game id for the family', async () => {
    const tasks = [{ id: 't1', type: 'navigate' }];
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ tasks, gameId: 7 }),
    });
    await expect(
      fetchFeaturedPracticeSession('MATCH_BRACKET', 'tok')
    ).resolves.toEqual({
      tasks,
      gameId: 7,
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(
      /\/api\/task\/practice\/featured\?family=MATCH_BRACKET$/
    );
    expect(init.headers).toEqual({ Authorization: 'Bearer tok' });
  });

  it('throws WarmingUpError while the key pool is filling', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ warmingUp: true }),
    });
    await expect(
      fetchFeaturedPracticeSession('MATCH_BRACKET')
    ).rejects.toBeInstanceOf(WarmingUpError);
  });

  it('throws on a server error', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503 });
    await expect(fetchFeaturedPracticeSession('MATCH_BRACKET')).rejects.toThrow(
      '503'
    );
  });
});
