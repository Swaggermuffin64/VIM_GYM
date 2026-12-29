import { describe, it, expect, vi } from 'vitest';

vi.mock('../../api/featuredLab', () => ({
  fetchFeaturedLabTasks: vi.fn(async () => [{ id: 't1', type: 'navigate' }]),
}));
// The race engine pulls in CodeMirror; the config builder does not need it.
vi.mock('../practice/PracticeEditor', () => ({ RaceSessionPage: () => null }));

import { fetchFeaturedLabTasks } from '../../api/featuredLab';
import { buildFeaturedLabConfig } from './FeaturedLabSession';

describe('buildFeaturedLabConfig', () => {
  const config = buildFeaturedLabConfig('MATCH_BRACKET');

  it('records nothing and shows the recommended sequence from the start', () => {
    expect(config.recordsKeystrokes).toBe(false);
    expect(config.showsHintByDefault).toBe(true);
  });

  it('fetches that family with no game session', async () => {
    await expect(config.fetchSession(undefined)).resolves.toEqual({
      tasks: [{ id: 't1', type: 'navigate' }],
      gameId: null,
    });
    expect(fetchFeaturedLabTasks).toHaveBeenCalledWith('MATCH_BRACKET');
  });

  it('never submits a completed run', async () => {
    await expect(
      config.submitCompletion({
        accessToken: 'token',
        durationMs: 1000,
        tasks: [],
        gameId: null,
      })
    ).resolves.toBeNull();
  });
});
