import type { Task } from '../types/task';
import type { LeaderboardRanks } from '../types/multiplayer';

/** Tasks + stats-session id for one run. */
export interface RaceSessionData {
  tasks: Task[];
  gameId: number | null;
}

/** What the mode-specific completion submission produced, for the results overlay. */
export type RaceCompletionInfo =
  | { kind: 'practice'; ranks: LeaderboardRanks | null }
  | {
      kind: 'daily';
      rank: number;
      totalRacers: number;
      bestMs: number;
      attemptsRemaining: number;
    };

/**
 * Mode adapter for the shared race-session page (pages/practice.tsx).
 * Practice and Race of the Day differ only in where tasks come from, where
 * the finished time goes, and what the ready/results chrome says — this
 * config captures exactly those differences so the 2,000-line engine is
 * written once.
 */
export interface RaceSessionConfig {
  /** Keystroke-source + play_mode tag sent to the backend. */
  mode: 'practice' | 'daily';
  /**
   * Content shown in the gameplay sidebar under the Keys Pressed box (practice focus
   * pages: the explainer of the focused keys).
   */
  renderGameplayNotes?(): React.ReactNode;
  /**
   * Content shown on the Ready screen between the Focus picker and Config (practice
   * focus pages: the explainer, kept on the menu so search engines index it on the
   * rendered page).
   */
  renderMenuNotes?(): React.ReactNode;
  /** Ready-screen heading, and the line under it (none on the practice menu). */
  title: string;
  subtitle?: string;
  /** Results-screen heading (e.g. "Practice Summary", "Race Summary"). */
  summaryTitle: string;
  /**
   * Show the per-task breakdown (solutions, discrepancies, replay sandboxes)
   * and the aggregate stats row on the results screen. False for daily, whose
   * end screen is just the attempt times and the mode's completion extras.
   */
  showTaskBreakdown: boolean;
  /** Fetch tasks + gameId for a new run (practice prefetches on mount). */
  fetchSession(accessToken: string | undefined): Promise<RaceSessionData>;
  /** Submit the finished run; result feeds renderCompletionExtras. */
  submitCompletion(params: {
    accessToken: string | undefined;
    durationMs: number;
    tasks: Task[];
    gameId: number | null;
  }): Promise<RaceCompletionInfo | null>;
  /** Show the "New Tasks" restart button (false for daily — attempts are rationed). */
  allowNewTasks: boolean;
  /** Show the "Same Tasks" replay button (false for daily). */
  allowSameTasksReplay: boolean;
  /**
   * Send each task's keystrokes to the backend for stats (default true). False for
   * the dev-only featured-key lab, whose runs must not count anywhere.
   */
  recordsKeystrokes?: boolean;
  /**
   * Start every task with the recommended-sequence hint (normally toggled with F9)
   * already showing (default false). True for the featured-key lab.
   */
  showsHintByDefault?: boolean;
  /**
   * The practice menu's Focus picker. When set, the Ready screen shows it in place of
   * the "What to expect" card, with the settings as a compact row under the Ready
   * button. Mixed and focused key practice set it; daily and the lab do not.
   */
  renderFocusPicker?(): React.ReactNode;
  /**
   * Extra results-overlay content (daily: attempt times + share + back to
   * leaderboard). Receives the run's total time so modes can list it alongside
   * times they already knew about, and whether submitCompletion is still in
   * flight so the mode can show a loading state instead of empty space that
   * fills in (and resizes the results card) when the response lands.
   */
  renderCompletionExtras?(
    info: RaceCompletionInfo | null,
    finalTimeMs: number,
    isAwaitingCompletionInfo: boolean
  ): React.ReactNode;
}

/**
 * A session-load failure whose message is written for players (e.g. "still warming
 * up, try again"). The Ready screen shows its message; any other error shows the
 * generic "Failed to load tasks".
 */
export class UserFacingLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserFacingLoadError';
  }
}
