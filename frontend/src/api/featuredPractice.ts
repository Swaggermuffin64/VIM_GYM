import type { FeaturedKeyFamily, Task } from '../types/task';
import {
  UserFacingLoadError,
  type RaceSessionData,
} from '../racing/raceSessionConfig';

/**
 * Client for focused key practice sessions (backend routes/featuredPractice.ts):
 * sessions of tasks that all teach one featured key.
 */

const API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';

/** Shown while a key's task pool is still filling right after a deploy. */
export class WarmingUpError extends UserFacingLoadError {
  constructor() {
    super("This key's tasks are still warming up. Try again in a moment.");
    this.name = 'WarmingUpError';
  }
}

/**
 * Fetches one focused practice session for `family`. A signed-in player gets a game
 * id so the run is recorded. Throws WarmingUpError while that key's pool is filling,
 * and a plain Error on a server error.
 */
export async function fetchFeaturedPracticeSession(
  family: FeaturedKeyFamily,
  accessToken?: string
): Promise<RaceSessionData> {
  const headers: HeadersInit = accessToken
    ? { Authorization: `Bearer ${accessToken}` }
    : {};
  const response = await fetch(
    `${API_BASE}/api/task/practice/featured?family=${encodeURIComponent(family)}`,
    { headers }
  );
  if (!response.ok) {
    throw new Error(`Server responded with ${response.status}`);
  }
  const data = (await response.json()) as
    | { warmingUp: true }
    | { tasks: Task[]; gameId?: number | null };
  if ('warmingUp' in data) throw new WarmingUpError();
  return { tasks: data.tasks, gameId: data.gameId ?? null };
}
