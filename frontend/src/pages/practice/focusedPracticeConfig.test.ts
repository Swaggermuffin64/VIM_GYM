import { describe, it, expect, vi } from 'vitest';

vi.mock('../../api/featuredPractice', () => ({
  fetchFeaturedPracticeSession: vi.fn(async () => ({ tasks: [], gameId: 3 })),
}));

import { fetchFeaturedPracticeSession } from '../../api/featuredPractice';
import { buildFocusedPracticeConfig } from './focusedPracticeConfig';
import { FOCUSED_KEY_ROUTES } from '../../practice/focusedKeyRoutes';

const percentRoute = FOCUSED_KEY_ROUTES.find(
  (route) => route.family === 'MATCH_BRACKET'
)!;

describe('buildFocusedPracticeConfig', () => {
  it('is recorded practice with the hint hidden, as in regular play', () => {
    const config = buildFocusedPracticeConfig(percentRoute);
    expect(config.mode).toBe('practice');
    expect(config.recordsKeystrokes).not.toBe(false);
    expect(config.showsHintByDefault).toBeFalsy();
  });

  it('names the key in the title', () => {
    expect(buildFocusedPracticeConfig(percentRoute).title).toContain('%');
  });

  it('fetches sessions for its own family', async () => {
    await buildFocusedPracticeConfig(percentRoute).fetchSession('tok');
    expect(vi.mocked(fetchFeaturedPracticeSession)).toHaveBeenCalledWith(
      'MATCH_BRACKET',
      'tok'
    );
  });
});
