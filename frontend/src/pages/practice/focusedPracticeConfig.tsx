import { fetchFeaturedPracticeSession } from '../../api/featuredPractice';
import { fetchStrategyPracticeSession } from '../../api/strategyPractice';
import type { PracticeFocusRoute } from '../../practice/practiceFocusRoutes';
import type { RaceSessionConfig } from '../../racing/raceSessionConfig';
import { submitPracticeCompletion } from '../../racing/submitPracticeCompletion';
import { PracticeFocusExplainer } from './PracticeFocusExplainer';
import { PracticeFocusPicker } from './PracticeFocusPicker';
import { PRACTICE_TITLE } from './practiceMenuCopy';

/**
 * Race-engine config for a practice focus page: every task drills the route's key or
 * kind of edit (featured keys come from pre-generated pools, strategy focuses such as
 * delete around brackets are generated per request). It is the same practice menu as /practice with this key selected in the Focus
 * picker. Runs are recorded like mixed practice (keystrokes, game session, stats) and,
 * as in regular play, the recommended-sequence hint starts hidden (F9 shows it).
 */
export function buildFocusedPracticeConfig(
  route: PracticeFocusRoute
): RaceSessionConfig {
  return {
    mode: 'practice',
    title: PRACTICE_TITLE,
    summaryTitle: `${route.keysLabel} Drill Summary`,
    showTaskBreakdown: true,
    fetchSession: (accessToken) =>
      route.kind === 'featured-key'
        ? fetchFeaturedPracticeSession(route.family, accessToken)
        : fetchStrategyPracticeSession(route.strategyFocus, accessToken),
    submitCompletion: submitPracticeCompletion,
    allowNewTasks: true,
    allowSameTasksReplay: true,
    renderGameplayNotes: () => (
      <PracticeFocusExplainer route={route} placement="sidebar" />
    ),
    renderMenuNotes: () => (
      <PracticeFocusExplainer route={route} placement="menu" />
    ),
    renderFocusPicker: () => <PracticeFocusPicker selectedPath={route.path} />,
  };
}
