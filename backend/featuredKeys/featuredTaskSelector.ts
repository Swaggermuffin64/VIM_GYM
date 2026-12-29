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
 * Families the selector never rolls, because their generators almost never find a task
 * and each failed roll costs several solves before falling back to a regular task. Their
 * generators stay and the featured-key lab still serves them.
 *
 * - REPEAT_FIND (`;` / `,`): f/t alone usually reaches the neighbours `;` would repeat
 *   to. Re-enable once the target picker chooses spots where f/t alone cannot.
 * - PASTE_BEFORE (`P`): players found it unclear when a task wanted `P` over `p`.
 * - ENCLOSING_BRACKET (`[{` `]}` `[(` `])`): measured 0 of 150 tries once featured keys
 *   had to beat the other featured keys too; on these short snippets `%`, `G` or `M`
 *   always reaches the same bracket at least as fast. Re-enable if longer, deeper
 *   snippets are added.
 *
 * Mirrored by FAMILIES_NOT_IN_REGULAR_PLAY in frontend/src/pages/featuredLab.tsx.
 */
export const FAMILIES_EXCLUDED_FROM_SELECTION: readonly FeaturedKeyFamily[] = [
  'REPEAT_FIND',
  'ENCLOSING_BRACKET',
  'PASTE_BEFORE',
];

/** Picks one element uniformly using the injected random source. */
function pickUniformly<T>(items: T[], random: () => number): T | undefined {
  return items[Math.floor(random() * items.length)];
}

/**
 * Every featured-key family that regular play rolls: all families except
 * FAMILIES_EXCLUDED_FROM_SELECTION. Focused practice offers exactly these.
 */
export function getFamiliesInRegularPlay(): FeaturedKeyFamily[] {
  return (['navigate', 'delete', 'yank_paste'] as const)
    .flatMap((taskType) => getFamiliesForTaskType(taskType))
    .filter((family) => !FAMILIES_EXCLUDED_FROM_SELECTION.includes(family));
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
  return generateFeaturedTaskForFamily(family, snippetData, random);
}

/**
 * Builds one task teaching `family` in this snippet, or null when the family's
 * generator finds no task where the featured key is worth using. Shared by the random
 * selector above and the featured-key lab (featuredKeyLab.ts), which asks for a family
 * directly.
 */
export function generateFeaturedTaskForFamily(
  family: FeaturedKeyFamily,
  snippetData: codeSnippet,
  random: () => number
): Task | null {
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
