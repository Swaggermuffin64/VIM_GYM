import type { FeaturedKeyFamily, Task, TaskType } from '../types/task';

/**
 * Client for the dev-only featured-key lab routes (backend/routes/featuredLab.ts).
 * The backend serves them only outside production.
 */

const API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001';

/** One family as the lab's picker lists it. Mirrors backend FeaturedLabFamilySummary. */
export interface FeaturedLabFamily {
  family: FeaturedKeyFamily;
  taskType: TaskType;
  hintKeys: string[];
  hintText: string;
}

/** Every featured-key family, in the backend's catalog order. */
export async function fetchFeaturedLabFamilies(): Promise<FeaturedLabFamily[]> {
  const response = await fetch(`${API_BASE}/api/dev/featured-lab/families`);
  if (!response.ok) {
    throw new Error(`Server responded with ${response.status}`);
  }
  const data = (await response.json()) as { families: FeaturedLabFamily[] };
  return data.families;
}

/**
 * A fresh session of tasks that all teach `family`. Throws when the backend could not
 * generate any, so the race page shows its load error instead of an empty run.
 */
export async function fetchFeaturedLabTasks(
  family: FeaturedKeyFamily
): Promise<Task[]> {
  const response = await fetch(
    `${API_BASE}/api/dev/featured-lab/tasks?family=${encodeURIComponent(family)}`
  );
  if (!response.ok) {
    throw new Error(`Server responded with ${response.status}`);
  }
  const data = (await response.json()) as { tasks: Task[] };
  if (data.tasks.length === 0) {
    throw new Error(`No ${family} tasks could be generated. Try again.`);
  }
  return data.tasks;
}
