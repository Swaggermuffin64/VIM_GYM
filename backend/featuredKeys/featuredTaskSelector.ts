import type {
  codeSnippet,
  FeaturedKeyFamily,
  Task,
  TaskType,
} from '../types.js';
import { getFamiliesForTaskType } from './featuredKeyFamilies.js';
import {
  getFeaturedTargetCandidates,
  tryGenerateFeaturedNavigateTask,
} from './featuredNavigateTask.js';
import { tryGenerateDeleteToEndOfLineTask } from './featuredDeleteTask.js';
import {
  tryGeneratePasteBeforeTask,
  tryGenerateYankLineTask,
} from './featuredYankPasteTask.js';
import { FEATURED_TASK_PROBABILITY } from './featuredTaskConfig.js';

export {
  FEATURED_TASK_PROBABILITY,
  MAX_FEATURED_GENERATION_ATTEMPTS,
} from './featuredTaskConfig.js';

/**
 * Families the selector never rolls. REPEAT_FIND (`;` / `,`) targets almost never
 * generate (~1/30 attempts succeed) because f/t alone usually reaches the neighbours it
 * would repeat to, so rolling it silently cut the featured rate. Its generator and tests
 * stay; re-enable by removing it here once the target picker chooses spots where f/t
 * alone cannot reach neighbouring matches.
 */
const FAMILIES_EXCLUDED_FROM_SELECTION: readonly FeaturedKeyFamily[] = [
  'REPEAT_FIND',
];

/** Picks one element uniformly using the injected random source. */
function pickUniformly<T>(items: T[], random: () => number): T | undefined {
  return items[Math.floor(random() * items.length)];
}

/**
 * Decides whether a task should teach a featured key and, if so, builds it.
 *
 * Rolls `random()` against FEATURED_TASK_PROBABILITY; on a miss returns null. On a hit it
 * picks a family uniformly (navigate only considers families that have candidate targets
 * in this snippet) and calls that family's generator. Returns null when the generator
 * cannot find a worthwhile task, so tasks.ts falls back to a regular task.
 */
export function maybeGenerateFeaturedTask(
  taskType: TaskType,
  snippetData: codeSnippet,
  random: () => number
): Task | null {
  if (random() >= FEATURED_TASK_PROBABILITY) return null;

  let families = getFamiliesForTaskType(taskType).filter(
    (family) => !FAMILIES_EXCLUDED_FROM_SELECTION.includes(family)
  );
  if (taskType === 'navigate') {
    families = families.filter(
      (family) => getFeaturedTargetCandidates(family, snippetData).length > 0
    );
  }
  const family = pickUniformly(families, random);
  if (!family) return null;

  switch (family) {
    case 'DELETE_TO_EOL':
      return tryGenerateDeleteToEndOfLineTask(snippetData, random);
    case 'YANK_LINE':
      return tryGenerateYankLineTask(snippetData, random);
    case 'PASTE_BEFORE':
      return tryGeneratePasteBeforeTask(snippetData, random);
    default:
      return tryGenerateFeaturedNavigateTask(family, snippetData, random);
  }
}
