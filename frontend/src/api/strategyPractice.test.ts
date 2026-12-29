import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchStrategyPracticeSession } from './strategyPractice';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('fetchStrategyPracticeSession', () => {
  it('returns the tasks and game id for the focus', async () => {
    const tasks = [{ id: 't1', type: 'delete' }];
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ tasks, gameId: 9 }),
    });
    await expect(
      fetchStrategyPracticeSession('YANK_BRACKETS', 'tok')
    ).resolves.toEqual({ tasks, gameId: 9 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(
      /\/api\/task\/practice\/strategy\?focus=YANK_BRACKETS$/
    );
    expect(init.headers).toEqual({ Authorization: 'Bearer tok' });
  });

  it('throws on a server error', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503 });
    await expect(fetchStrategyPracticeSession('YANK_BRACKETS')).rejects.toThrow(
      '503'
    );
  });
});
