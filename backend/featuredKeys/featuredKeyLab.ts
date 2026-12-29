import type { FeaturedKeyFamily, Task, TaskType } from '../types.js';
import { FEATURED_KEY_FAMILIES } from './featuredKeyFamilies.js';
import { generateFeaturedTaskBatch } from './featuredTaskBatch.js';

/**
 * Featured-key lab: a dev-only practice mode that serves tasks for one chosen
 * featured-key family, so each family's tasks and recommended sequences can be tried by
 * hand. Regular play never calls this; it gets featured tasks at random through
 * maybeGenerateFeaturedTask.
 */

/** Tasks per lab session, matching a practice session's length. */
export const FEATURED_LAB_TASK_COUNT = 10;

/** One family as listed in the lab's family picker. */
export interface FeaturedLabFamilySummary {
  family: FeaturedKeyFamily;
  taskType: TaskType;
  hintKeys: string[];
  hintText: string;
}

/** Every featured-key family with the details the lab's picker shows, in catalog order. */
export function listFeaturedLabFamilies(): FeaturedLabFamilySummary[] {
  return Object.values(FEATURED_KEY_FAMILIES).map((definition) => ({
    family: definition.family,
    taskType: definition.taskType,
    hintKeys: definition.hintKeys,
    hintText: definition.hintText,
  }));
}

/** True when `value` names a featured-key family (validates the lab's query string). */
export function isFeaturedKeyFamily(
  value: unknown
): value is FeaturedKeyFamily {
  return (
    typeof value === 'string' && Object.hasOwn(FEATURED_KEY_FAMILIES, value)
  );
}

/**
 * Generates up to `count` tasks that all teach `family`, each on a randomly chosen
 * snippet. Returns fewer when the family rarely finds a worthwhile task (see
 * generateFeaturedTaskBatch). Includes families the random selector skips, such as
 * REPEAT_FIND, so they can still be inspected.
 */
export function generateFeaturedLabTasks(
  family: FeaturedKeyFamily,
  count: number = FEATURED_LAB_TASK_COUNT,
  random: () => number = Math.random
): Task[] {
  return generateFeaturedTaskBatch(family, count, { random });
}
