import type { PracticeStrategyFocus, Task } from '../types/task';
import type { RaceSessionData } from '../racing/raceSessionConfig';

/**
 * Client for strategy focus practice sessions (backend routes/strategyPractice.ts):
 * sessions of regular delete or yank tasks that all use one kind of edit, e.g.
 * delete around brackets.
 */

const API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';

/**
 * Fetches one practice session for `focus`. A signed-in player gets a game id so the
 * run counts toward their stats. Throws on a server error.
 */
export async function fetchStrategyPracticeSession(
  focus: PracticeStrategyFocus,
  accessToken?: string
): Promise<RaceSessionData> {
  const headers: HeadersInit = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};
  const response = await fetch(
    `${API_BASE}/api/task/practice/strategy?focus=${encodeURIComponent(focus)}`,
    { headers }
  );
  if (!response.ok) {
    throw new Error(`Server responded with ${response.status}`);
  }
  const data = (await response.json()) as {
    tasks: Task[];
    gameId?: number | null;
  };
  return { tasks: data.tasks, gameId: data.gameId ?? null };
}
