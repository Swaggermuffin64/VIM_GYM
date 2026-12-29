import { submitPracticeSession } from '../api/leaderboard';
import type {
  RaceCompletionInfo,
  RaceSessionConfig,
} from './raceSessionConfig';

/**
 * Submits a finished practice run for stats and leaderboards, and returns the ranks
 * for the results overlay (null for a visitor or when nothing was recorded). Shared
 * by mixed practice and focused key practice, which are recorded the same way.
 */
export const submitPracticeCompletion: RaceSessionConfig['submitCompletion'] =
  async ({ accessToken, durationMs, tasks, gameId }) => {
    if (!accessToken) return null;
    const result = await submitPracticeSession({
      accessToken,
      durationMs,
      tasks,
      gameId,
    });
    const completion: RaceCompletionInfo | null =
      result.status === 'recorded'
        ? { kind: 'practice', ranks: result.ranks }
        : null;
    return completion;
  };
