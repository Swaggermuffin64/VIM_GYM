import { describe, it, expect, vi } from 'vitest';

vi.mock('../../api/featuredPractice', () => ({
  fetchFeaturedPracticeSession: vi.fn(async () => ({ tasks: [], gameId: 3 })),
}));
vi.mock('../../api/strategyPractice', () => ({
  fetchStrategyPracticeSession: vi.fn(async () => ({ tasks: [], gameId: 4 })),
}));

import { fetchFeaturedPracticeSession } from '../../api/featuredPractice';
import { fetchStrategyPracticeSession } from '../../api/strategyPractice';
import { buildFocusedPracticeConfig } from './focusedPracticeConfig';
import { PRACTICE_FOCUS_ROUTES } from '../../practice/practiceFocusRoutes';

const percentRoute = PRACTICE_FOCUS_ROUTES.find(
  (route) => route.path === '/practice/vim-percent-match-bracket'
)!;

describe('buildFocusedPracticeConfig', () => {
  it('is recorded practice with the hint hidden, as in regular play', () => {
    const config = buildFocusedPracticeConfig(percentRoute);
    expect(config.mode).toBe('practice');
    expect(config.recordsKeystrokes).not.toBe(false);
    expect(config.showsHintByDefault).toBeFalsy();
  });

  it('is the one practice menu, with the key named in the results', () => {
    const config = buildFocusedPracticeConfig(percentRoute);
    expect(config.title).toBe('Practice');
    expect(config.summaryTitle).toContain('%');
  });

  it('fetches sessions for its own family', async () => {
    await buildFocusedPracticeConfig(percentRoute).fetchSession('tok');
    expect(vi.mocked(fetchFeaturedPracticeSession)).toHaveBeenCalledWith(
      'MATCH_BRACKET',
      'tok'
    );
  });
});

describe('buildFocusedPracticeConfig for a strategy focus', () => {
  it('fetches delete-around-brackets sessions from the strategy endpoint', async () => {
    const route = PRACTICE_FOCUS_ROUTES.find(
      (candidate) =>
        candidate.kind === 'strategy' &&
        candidate.strategyFocus === 'DELETE_AROUND_BRACKETS'
    )!;
    await buildFocusedPracticeConfig(route).fetchSession('tok');
    expect(vi.mocked(fetchStrategyPracticeSession)).toHaveBeenCalledWith(
      'DELETE_AROUND_BRACKETS',
      'tok'
    );
  });
});
