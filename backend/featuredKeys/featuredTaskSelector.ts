import type { codeSnippet, Task, TaskType } from '../types.js';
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

  let families = getFamiliesForTaskType(taskType);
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
