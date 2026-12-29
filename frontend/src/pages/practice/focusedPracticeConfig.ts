import { fetchFeaturedPracticeSession } from '../../api/featuredPractice';
import type { FocusedKeyRoute } from '../../practice/focusedKeyRoutes';
import type { RaceSessionConfig } from '../../racing/raceSessionConfig';
import { submitPracticeCompletion } from '../../racing/submitPracticeCompletion';

/**
 * Race-engine config for a focused key practice page: every task teaches the route's
 * key. It is recorded like mixed practice (keystrokes, game session, leaderboards)
 * and, as in regular play, the recommended-sequence hint starts hidden (F9 shows it).
 */
export function buildFocusedPracticeConfig(
  route: FocusedKeyRoute
): RaceSessionConfig {
  return {
    mode: 'practice',
    title: `Drill ${route.keysLabel}`,
    subtitle: `Every task is fastest with ${route.keysLabel}. ${route.shortLabel}.`,
    summaryTitle: `${route.keysLabel} Drill Summary`,
    showTaskBreakdown: true,
    fetchSession: (accessToken) =>
      fetchFeaturedPracticeSession(route.family, accessToken),
    submitCompletion: submitPracticeCompletion,
    allowNewTasks: true,
    allowSameTasksReplay: true,
  };
}
