import { describe, expect, it } from 'vitest';
import {
  PRACTICE_STRATEGY_FOCUSES,
  generateStrategyFocusTasks,
  isPracticeStrategyFocus,
  type PracticeStrategyFocus,
} from './practiceStrategyFocus.js';

const FOCUSES = Object.keys(
  PRACTICE_STRATEGY_FOCUSES
) as PracticeStrategyFocus[];

describe('practice strategy focuses', () => {
  it('offers bracket delete and yank drills and a find-on-line drill', () => {
    expect([...FOCUSES].sort()).toEqual([
      'DELETE_AROUND_BRACKETS',
      'DELETE_INSIDE_BRACKETS',
      'FIND_ON_LINE',
      'YANK_BRACKETS',
    ]);
  });

  const BRACKET_FOCUSES = FOCUSES.filter((focus) => focus !== 'FIND_ON_LINE');

  it.each(BRACKET_FOCUSES)(
    '%s serves a full session of its own strategies',
    (focus) => {
      const definition = PRACTICE_STRATEGY_FOCUSES[focus];
      if (definition.taskType === 'navigate')
        throw new Error('not a bracket focus');
      const { taskType, strategies } = definition;
      const tasks = generateStrategyFocusTasks(focus, 10);
      expect(tasks).toHaveLength(10);
      for (const task of tasks) {
        expect(task.type).toBe(taskType);
        expect(strategies).toContain((task as { strategy: string }).strategy);
      }
    }
  );

  it('FIND_ON_LINE serves a full session of navigate tasks won by f F t T', () => {
    const tasks = generateStrategyFocusTasks('FIND_ON_LINE', 10);
    expect(tasks).toHaveLength(10);
    for (const task of tasks) {
      expect(task.type).toBe('navigate');
      expect(
        task.recommendedSequence?.some((key) => /^[fFtT].$/.test(key))
      ).toBe(true);
    }
  });

  it('recognises only its own focus names', () => {
    expect(isPracticeStrategyFocus('DELETE_AROUND_BRACKETS')).toBe(true);
    expect(isPracticeStrategyFocus('MATCH_BRACKET')).toBe(false);
    expect(isPracticeStrategyFocus('__proto__')).toBe(false);
    expect(isPracticeStrategyFocus(['YANK_BRACKETS'])).toBe(false);
  });
});
