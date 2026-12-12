import { describe, expect, it } from 'vitest';
import { buildDeleteTask } from './taskBuilders.js';

describe('buildDeleteTask', () => {
  it('splits the snippet around the deleted range', () => {
    const task = buildDeleteTask('ab cd', 1, 4, 'RANDOM', null);
    expect(task.prefix).toBe('a');
    expect(task.suffix).toBe('d');
    expect(task.originalMiddle).toBe('b c');
    expect(task.expectedResult).toBe('ad');
    expect(task.targetRange).toEqual({ from: 1, to: 4 });
    expect(task.strategy).toBe('RANDOM');
    expect(task.type).toBe('delete');
  });

  it('omits recommendation fields when there is no recommendation', () => {
    const task = buildDeleteTask('ab cd', 1, 4, 'RANDOM', null);
    expect(task).not.toHaveProperty('recommendedSequence');
    expect(task).not.toHaveProperty('recommendedWeight');
  });

  it('copies the recommendation onto the task', () => {
    const task = buildDeleteTask('ab cd', 1, 4, 'WORD', {
      recommendedSequence: ['l', 'd', '2', 'e'],
      recommendedWeight: 4,
    });
    expect(task.recommendedSequence).toEqual(['l', 'd', '2', 'e']);
    expect(task.recommendedWeight).toBe(4);
  });
});
