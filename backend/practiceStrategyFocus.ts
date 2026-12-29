import type { DeleteStrategy, Task, YankStrategy } from './types.js';
import { generateFindOnLineTask } from './findOnLineTask.js';
import { generateDeleteTask, generateYankPasteTask } from './tasks.js';

/**
 * Practice strategy focuses: practice sessions that drill one kind of regular task
 * (e.g. "delete around brackets", or finding on the line with f F t T), as opposed to featured-key focuses
 * (featuredPracticePools.ts), which drill one niche key. Served by
 * GET /api/task/practice/strategy and shown as Focus options on the practice menu.
 *
 * These tasks generate in milliseconds, so sessions are made per request (on a worker
 * in production) rather than kept in pre-generated pools.
 */
export type PracticeStrategyFocus =
  | 'DELETE_AROUND_BRACKETS'
  | 'DELETE_INSIDE_BRACKETS'
  | 'YANK_BRACKETS'
  | 'FIND_ON_LINE';

/**
 * Which task type and generator strategies each focus serves. Navigate focuses have
 * their own generator (findOnLineTask.ts) rather than a list of strategies.
 */
export type StrategyFocusDefinition =
  | { taskType: 'delete'; strategies: readonly DeleteStrategy[] }
  | { taskType: 'yank_paste'; strategies: readonly YankStrategy[] }
  | { taskType: 'navigate' };

export const PRACTICE_STRATEGY_FOCUSES: Record<
  PracticeStrategyFocus,
  StrategyFocusDefinition
> = {
  // da( da{ da[
  DELETE_AROUND_BRACKETS: {
    taskType: 'delete',
    strategies: ['PARENTHESIS', 'CURLY_BRACE', 'BRACKET'],
  },
  // di( di{ di[
  DELETE_INSIDE_BRACKETS: {
    taskType: 'delete',
    strategies: ['INNER_PARENTHESIS', 'INNER_CURLY_BRACE', 'INNER_BRACKET'],
  },
  // y% (or ya( ya{ ya[), then paste
  YANK_BRACKETS: { taskType: 'yank_paste', strategies: ['BRACKET'] },
  // f F t T: the target is on the cursor's line and a find is the fastest way there
  FIND_ON_LINE: { taskType: 'navigate' },
};

/** True for the name of a practice strategy focus (prototype keys excluded). */
export function isPracticeStrategyFocus(
  value: unknown
): value is PracticeStrategyFocus {
  return (
    typeof value === 'string' &&
    Object.keys(PRACTICE_STRATEGY_FOCUSES).includes(value)
  );
}

/** Generation tries per wanted task; most snippets qualify, so this is ample. */
const TRIES_PER_TASK = 6;

/**
 * Generates one task for a focus, or null when the chosen snippet has nothing to
 * drill (no bracket pair of the wanted kind, or no spot where a find wins). Find tasks
 * alternate direction by `index`, so a session has both f/t and F/T targets.
 */
function generateOneFocusTask(
  definition: StrategyFocusDefinition,
  index: number
): Task | null {
  try {
    switch (definition.taskType) {
      case 'delete':
        return generateDeleteTask(Math.random, {
          strategies: definition.strategies,
        });
      case 'yank_paste':
        return generateYankPasteTask(Math.random, {
          strategies: definition.strategies,
        });
      case 'navigate':
        return generateFindOnLineTask(
          Math.random,
          index % 2 === 0 ? 'forward' : 'backward'
        );
    }
  } catch {
    return null;
  }
}

/**
 * Generates up to `count` tasks for `focus`, each on a randomly chosen snippet. A
 * snippet with nothing to drill is skipped, and the batch stops after `count * 6`
 * tries, so it can (rarely) come back short.
 */
export function generateStrategyFocusTasks(
  focus: PracticeStrategyFocus,
  count: number
): Task[] {
  const definition = PRACTICE_STRATEGY_FOCUSES[focus];
  const tasks: Task[] = [];
  for (
    let tries = 0;
    tries < count * TRIES_PER_TASK && tasks.length < count;
    tries++
  ) {
    const task = generateOneFocusTask(definition, tasks.length);
    if (task) tasks.push(task);
  }
  return tasks;
}
